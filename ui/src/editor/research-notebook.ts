// Cahier de recherche dans l'éditeur (fiche 0041) : en lecture seule, avec en bas la zone de saisie.
// Seul Rust y ajoute des entrées ; l'éditeur montre sa nouvelle version.
import {
  type AnnotationType,
  EditorState,
  type Extension,
  type Range,
  StateEffect,
  StateField,
  type Text,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  type Panel,
  showPanel,
  ViewPlugin,
  WidgetType,
} from "@codemirror/view";
import type { EntryItem } from "../bridge";
import { t } from "../i18n";
import { formatEntryNumber } from "../state/research-notebook";
import { frontMatterEnd } from "./front-matter";
import type { EntryDictation } from "./voice/entry-dictation";

/** Le nom du type de contenu des cahiers de recherche, tel que l'écrit leur en-tête. */
const NOTEBOOK_TYPE = "cahier-de-recherche";
/** Les lignes visibles de la zone de saisie ; au-delà, elle défile. */
const ENTRY_ROWS = 8;
/** La première clé `type:` au premier niveau de l'en-tête, sa valeur jusqu'au commentaire. */
const TYPE_LINE = /^type[ \t]*:([^#\n]*)/m;

/**
 * La note est un cahier de recherche : la première clé `type:` de son en-tête le déclare,
 * guillemets permis, comme Rust le lit.
 */
export function isResearchNotebook(doc: Text): boolean {
  const value = TYPE_LINE.exec(doc.sliceString(0, frontMatterEnd(doc)))?.[1];
  return value !== undefined && value.trim().replace(/^["']|["']$/g, "") === NOTEBOOK_TYPE;
}

/** Le jour sous lequel une entrée ajoutée à `date` est rangée, en toutes lettres : « Lundi 23 novembre ». */
export function entryDayLabel(date: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("fr-FR", options).format(date);
  const weekday = part({ weekday: "long" });
  const day = date.getDate() === 1 ? "1er" : String(date.getDate());
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day} ${part({ month: "long" })}`;
}

/** Ajoute l'entrée au cahier ; dit si elle l'a été (sinon le texte saisi est gardé). */
export type AddEntry = (text: string) => Promise<boolean>;

/** La zone de saisie en bas de la page d'un cahier : le message, le texte, le bouton « Ajouter l'entrée ». */
function entryArea(addEntry: AddEntry, today: () => Date, dictation?: EntryDictation): Panel {
  const dom = document.createElement("div");
  dom.className = "notebook-entry";
  const message = document.createElement("p");
  message.className = "notebook-entry-message";
  const showDay = () => {
    message.textContent = t("cahier-de-recherche-entree-message", { jour: entryDayLabel(today()) });
  };
  showDay();
  const text = document.createElement("textarea");
  text.className = "notebook-entry-text";
  text.rows = ENTRY_ROWS;
  text.setAttribute("aria-label", t("cahier-de-recherche-entree-nom"));
  text.addEventListener("focus", showDay);
  // La saisie vocale écrit dans ce champ tant que le cahier le montre.
  dictation?.bind(text);
  const footer = document.createElement("div");
  footer.className = "notebook-entry-footer";
  const readOnly = document.createElement("span");
  readOnly.textContent = t("cahier-de-recherche-lecture-seule");
  const add = document.createElement("button");
  add.type = "button";
  add.className = "primary";
  add.textContent = t("cahier-de-recherche-ajouter");
  add.addEventListener("click", () => {
    add.disabled = true;
    void addEntry(text.value)
      .then((added) => {
        if (added) {
          text.value = "";
          dictation?.cleared();
        }
      })
      .finally(() => (add.disabled = false));
  });
  footer.append(readOnly, add);
  dom.append(message, text, footer);
  return { dom, top: false, destroy: () => dictation?.unbind() };
}

/** Copie la référence de l'entrée de ce numéro d'entrée (sa position dans le cahier, à partir de 1). */
export type CopyReference = (number: number) => void;

/** Le numéro d'entrée, dans la marge gauche : un bouton qui copie la référence de l'entrée. */
class EntryNumber extends WidgetType {
  constructor(
    private readonly number: number,
    private readonly copy: CopyReference,
  ) {
    super();
  }

  override eq(other: EntryNumber): boolean {
    return other.number === this.number;
  }

  override toDOM(): HTMLElement {
    const text = formatEntryNumber(this.number);
    const label = t("cahier-de-recherche-copier-reference", { numero: text });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "entry-number";
    button.textContent = text;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", () => this.copy(this.number));
    return button;
  }

  /** Le bouton garde ses clics et son focus : l'éditeur n'y touche pas. */
  override ignoreEvent(): boolean {
    return true;
  }
}

const ENTRY_LINE = Decoration.line({ class: "entry-bar" });
const ENTRY_FIRST_LINE = Decoration.line({ class: "entry-bar entry-bar-first" });

/** Ce que l'éditeur lit d'une entrée que Rust reconnaît : son numéro d'entrée, sa première ligne (à partir de 0) et son texte. */
export type NotebookEntry = Pick<EntryItem, "number" | "line" | "text">;

/**
 * Les entrées que Rust reconnaît dans le texte d'un cahier, de la plus ancienne à la plus récente.
 * L'éditeur ne recompte jamais lui-même : le numéro d'entrée montré est celui que rendent les
 * outils des IA (doc/format/cahier-de-recherche.md, 4.3).
 */
export type EntriesOf = (text: string) => Promise<readonly NotebookEntry[]>;

/** Une entrée du cahier : son numéro d'entrée, où elle commence et finit dans le texte. */
interface EntrySpan {
  readonly number: number;
  readonly from: number;
  readonly to: number;
}

/**
 * L'entrée dans le texte : de son début de ligne à la fin de sa dernière ligne. Chaque ligne du
 * texte rendu par Rust est une ligne du cahier, ses lignes vides intérieures comprises.
 */
function spanOf(doc: Text, entry: NotebookEntry): EntrySpan | null {
  const first = entry.line + 1;
  if (first > doc.lines) return null;
  const last = Math.min(first + entry.text.split("\n").length - 1, doc.lines);
  return { number: entry.number, from: doc.line(first).from, to: doc.line(last).to };
}

/** Les entrées dont Rust vient de donner la liste, pour le texte qu'elles décrivent. */
const setEntries = StateEffect.define<readonly EntrySpan[]>();

/**
 * Les entrées de la version du texte montrée : celles que Rust a rendues pour elle. Un texte qui
 * change les efface (elles décrivaient l'ancien) jusqu'à la réponse suivante.
 */
const entrySpans = StateField.define<readonly EntrySpan[]>({
  create: () => [],
  update(spans, transaction) {
    for (const effect of transaction.effects) if (effect.is(setEntries)) return effect.value;
    return transaction.docChanged ? [] : spans;
  },
});

/** Demande à Rust les entrées du texte montré, à chaque fois qu'il change ; une réponse pour un texte périmé est ignorée. */
function entryLoader(entriesOf: EntriesOf): Extension {
  return ViewPlugin.fromClass(
    class {
      private alive = true;

      constructor(view: EditorView) {
        this.load(view);
      }

      update(update: { view: EditorView; docChanged: boolean }) {
        if (update.docChanged) this.load(update.view);
      }

      destroy() {
        this.alive = false;
      }

      private load(view: EditorView) {
        const { doc } = view.state;
        if (!isResearchNotebook(doc)) return;
        void entriesOf(doc.toString()).then((entries) => {
          if (!this.alive || view.state.doc !== doc) return;
          const spans = entries.flatMap((entry) => spanOf(doc, entry) ?? []);
          view.dispatch({ effects: setEntries.of(spans) });
        });
      }
    },
  );
}

/**
 * Les barres d'entrée : toutes les lignes d'une entrée portent la barre, la première en plus la
 * marque `entry-bar-first`. Avec `copy`, la première ligne porte aussi le numéro d'entrée de
 * l'entrée, tel que Rust le donne.
 */
function entryBars(state: EditorState, copy: CopyReference | undefined): DecorationSet {
  const { doc } = state;
  const ranges: Range<Decoration>[] = [];
  for (const span of state.field(entrySpans)) {
    const first = doc.lineAt(span.from).number;
    if (copy)
      ranges.push(
        Decoration.widget({ widget: new EntryNumber(span.number, copy), side: -1 }).range(
          span.from,
        ),
      );
    for (let n = first; n <= doc.lineAt(span.to).number; n++) {
      ranges.push((n === first ? ENTRY_FIRST_LINE : ENTRY_LINE).range(doc.line(n).from));
    }
  }
  return Decoration.set(ranges, true);
}

/** L'entrée à mettre en évidence (le début de son texte), ou plus aucune. */
const flashEntry = StateEffect.define<EntrySpan | null>();

const ENTRY_FLASH_LINE = Decoration.line({ class: "entry-flash" });

/**
 * L'entrée mise en évidence : toutes ses lignes portent `entry-flash`, dont l'animation (couleur et
 * durée du thème) l'éteint ; l'éditeur la retire à la fin de l'animation.
 */
const entryFlash = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(flash, transaction) {
    const effects = transaction.effects.filter((effect) => effect.is(flashEntry));
    if (effects.length === 0) return flash.map(transaction.changes);
    const span = effects[effects.length - 1]?.value as EntrySpan | null;
    if (span === null) return Decoration.none;
    const { doc } = transaction.state;
    const lines: Range<Decoration>[] = [];
    for (let n = doc.lineAt(span.from).number; n <= doc.lineAt(span.to).number; n++) {
      lines.push(ENTRY_FLASH_LINE.range(doc.line(n).from));
    }
    return Decoration.set(lines);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/**
 * Montre l'entrée de ce numéro d'entrée : le curseur à son début, l'entrée en haut de l'écran et
 * mise en évidence. Faux, sans rien changer, si le cahier n'a pas cette entrée (numéro 0, au-delà
 * de la dernière, ou note qui n'est pas un cahier) ou si son texte a changé pendant la réponse de Rust.
 */
export async function revealEntryIn(
  view: EditorView,
  number: number,
  entriesOf: EntriesOf | undefined,
): Promise<boolean> {
  const { doc } = view.state;
  if (entriesOf === undefined || !isResearchNotebook(doc)) return false;
  const entries = await entriesOf(doc.toString());
  const found = entries.find((entry) => entry.number === number);
  const span = found && spanOf(doc, found);
  if (!span || view.state.doc !== doc) return false;
  view.dispatch({
    selection: { anchor: span.from },
    effects: [EditorView.scrollIntoView(span.from, { y: "start" }), flashEntry.of(span)],
  });
  return true;
}

/** Ce que l'éditeur reçoit de l'application pour un cahier de recherche ; chaque élément est facultatif. */
export interface NotebookOptions {
  readonly addEntry?: AddEntry;
  readonly copyReference?: CopyReference;
  readonly entriesOf?: EntriesOf;
}

/**
 * Un cahier de recherche se lit sans se modifier : aucune frappe, aucun collage, aucune mise en
 * forme ; seules passent les transactions marquées `allowed` (version relue sur le disque, frappe
 * d'une autre colonne). Avec `addEntry`, la zone de saisie s'affiche en bas ; avec `copyReference`, chaque
 * entrée montre son numéro d'entrée dans la marge ; avec `entriesOf`, les entrées (barres, numéros) sont celles que Rust reconnaît ; avec `dictation`, la saisie vocale écrit dans la zone de saisie (fiche 0111). Une note ordinaire n'est pas touchée.
 */
export function researchNotebook(
  allowed: AnnotationType<boolean>,
  today: () => Date,
  options: NotebookOptions,
  dictation?: EntryDictation,
): Extension {
  const { addEntry, copyReference: copy, entriesOf } = options;
  const notebook = (state: EditorState) => isResearchNotebook(state.doc);
  const bar = addEntry && (() => entryArea(addEntry, today, dictation));
  return [
    EditorState.readOnly.compute(["doc"], notebook),
    EditorState.changeFilter.of(
      (transaction) =>
        transaction.annotation(allowed) === true || !notebook(transaction.startState),
    ),
    entrySpans,
    entriesOf ? entryLoader(entriesOf) : [],
    StateField.define<DecorationSet>({
      create: (state) => entryBars(state, copy),
      update: (_, transaction) => entryBars(transaction.state, copy),
      provide: (field) => EditorView.decorations.from(field),
    }),
    entryFlash,
    EditorView.domEventHandlers({
      animationend: (event, view) => {
        if (!(event.target instanceof Element) || !event.target.classList.contains("entry-flash"))
          return false;
        view.dispatch({ effects: flashEntry.of(null) });
        return false;
      },
    }),
    // La marge gauche du cahier est élargie pour que les numéros ne recouvrent jamais le texte.
    EditorView.contentAttributes.compute(["doc"], (state): Record<string, string> =>
      copy && notebook(state) ? { class: "cm-numbered-entries" } : {},
    ),
    bar ? showPanel.compute(["doc"], (state) => (notebook(state) ? bar : null)) : [],
  ];
}
