// L'en-tête YAML d'une note (`type`, `tags`, `mois`, `jour`…) : l'éditeur le replie sur une seule ligne « Propriétés »
// (fiche 0131 ; pour un événement d'un agenda 12, spécification § 4.2). Un clic la déplie ; l'en-tête se modifie alors
// comme du texte. Le fichier ne change jamais : seul l'affichage est replié. Un cahier de recherche a son badge à la place.
import {
  type AnnotationType,
  EditorSelection,
  EditorState,
  type Extension,
  StateEffect,
  StateField,
  Text,
} from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { t } from "../i18n";
import { frontMatterEnd } from "./front-matter";
import { isResearchNotebook } from "./research-notebook";

/** Déplier (vrai) ou replier (faux) l'en-tête. */
const unfold = StateEffect.define<boolean>();

/** La ligne « Propriétés » : un bouton, avant l'en-tête déplié ou à sa place s'il est replié. */
class PropertiesLine extends WidgetType {
  constructor(private readonly open: boolean) {
    super();
  }

  override eq(other: PropertiesLine): boolean {
    return other.open === this.open;
  }

  override toDOM(view: EditorView): HTMLElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "properties-line";
    button.textContent = `${this.open ? "▾" : "▸"} ${t("editeur-proprietes")}`;
    button.setAttribute("aria-expanded", String(this.open));
    button.addEventListener("click", () => view.dispatch({ effects: unfold.of(!this.open) }));
    // L'espace autour du bouton est dans le bloc (rembourrage, jamais de marge) : l'éditeur ne compte pas les marges d'un bloc, les clics seraient décalés.
    const block = document.createElement("div");
    block.className = "properties-block";
    block.append(button);
    return block;
  }

  /** Le bouton garde ses clics et son focus : l'éditeur n'y touche pas. */
  override ignoreEvent(): boolean {
    return true;
  }
}

interface Properties {
  readonly open: boolean;
  /** Où finit l'en-tête de la note ; 0 pour une note sans en-tête (ou un cahier de recherche). */
  readonly end: number;
  readonly decorations: DecorationSet;
}

/** Où finit l'en-tête que l'éditeur replie ; 0 si la note n'en a pas, s'il finit la note (on n'y écrirait qu'à sa suite, sur sa dernière ligne), ou si c'est un cahier de recherche (son badge le remplace). */
function foldedEnd(doc: Text): number {
  const end = frontMatterEnd(doc);
  return end >= doc.length || isResearchNotebook(doc) ? 0 : end;
}

/** Où commence le texte visible d'une note qu'on ouvre : après l'en-tête replié, sinon au début. */
export function visibleStart(content: string): number {
  const end = foldedEnd(Text.of(content.split("\n")));
  return end === 0 ? 0 : end + 1;
}

function properties(state: EditorState, open: boolean): Properties {
  const end = foldedEnd(state.doc);
  if (end === 0) {
    return { open, end: 0, decorations: Decoration.none };
  }
  const line = open
    ? Decoration.widget({ widget: new PropertiesLine(true), block: true, side: -1 }).range(0)
    : Decoration.replace({ widget: new PropertiesLine(false), block: true }).range(0, end);
  return { open, end, decorations: Decoration.set([line]) };
}

/**
 * Replie l'en-tête de la note sur la ligne « Propriétés » ; une note sans en-tête, et un cahier de recherche, ne sont pas touchés.
 * Replié, l'en-tête est protégé : aucune frappe, aucun collage, aucun remplacement ne l'atteint (le curseur y est invisible) ; seules
 * passent les transactions marquées `allowed` (version relue sur le disque, quand la bande réécrit une clé).
 */
export function noteProperties(allowed: AnnotationType<boolean>): Extension {
  const field = StateField.define<Properties>({
    create: (state) => properties(state, false),
    update: (value, transaction) => {
      let open = value.open;
      for (const effect of transaction.effects) if (effect.is(unfold)) open = effect.value;
      if (!transaction.docChanged && open === value.open) return value;
      return properties(transaction.state, open);
    },
    provide: (f) => [
      EditorView.decorations.from(f, (value) => value.decorations),
      EditorView.atomicRanges.of((view) => view.state.field(f).decorations),
    ],
  });
  return [
    field,
    EditorState.transactionFilter.of((transaction) => {
      const { open, end } = transaction.state.field(field);
      if (open || end === 0) return transaction;
      // Un curseur n'est jamais dans l'en-tête replié (une frappe y serait refusée) : il passe au début du texte visible.
      const { ranges } = transaction.newSelection;
      if (!ranges.some((range) => range.empty && range.head <= end)) return transaction;
      const moved = ranges.map((range) =>
        range.empty && range.head <= end ? EditorSelection.cursor(end + 1) : range,
      );
      return [
        transaction,
        {
          selection: EditorSelection.create(moved, transaction.newSelection.mainIndex),
          sequential: true,
        },
      ];
    }),
    EditorState.changeFilter.of((transaction) => {
      const { open, end } = transaction.startState.field(field);
      if (open || end === 0 || transaction.annotation(allowed) === true) return true;
      // Une transaction qui commence dans l'en-tête, ou à son bord, est refusée en entier.
      let touches = false;
      transaction.changes.iterChangedRanges((from) => void (touches ||= from <= end));
      return !touches;
    }),
  ];
}
