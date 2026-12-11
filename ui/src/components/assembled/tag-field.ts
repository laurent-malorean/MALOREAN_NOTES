// Le champ d'étiquettes : les étiquettes d'un contenu en pastilles, chacune à sa couleur avec « × »
// pour la retirer, et un champ « Ajouter une étiquette » avec un « + ». À la prise du curseur et à la
// saisie, le champ propose la liste de celles qui existent déjà (sans celles du contenu, filtrée par ce
// qui est tapé, avec leur nombre de notes) : un clic, ou les flèches et Entrée, en choisit une ; une
// étiquette inconnue se crée toujours (« Créer “mot” »). Le même pour une note, un cahier de recherche,
// une carte mentale, un canvas, une fiche du CRM et la fenêtre d'une action : l'appelant dit seulement
// les étiquettes, celles qui existent et le geste. Dans la barre d'étiquettes des colonnes, le champ est compact
// (fiche 0138) : les pastilles, puis « + étiquette », qui devient le petit champ au clic ; le reste est le même.
import { t } from "../../i18n";
import {
  noteCount,
  type TagChoice,
  tagChoices,
  tagColor,
  type TagSuggestion,
  withoutTag,
  withTag,
} from "../../state/tag-field";
import { actionButton, textButton } from "../base/button";
import { h } from "../base/element";
import "./tag-field.css";
import { composingKey } from "../base/composition";

/** Le nom du bouton « × » d'une étiquette. */
export const removeLabel = (tag: string): string => t("etiquettes-retirer", { nom: tag });

export interface TagFieldOptions {
  /** Les étiquettes du contenu, dans leur ordre. */
  readonly tags: readonly string[];
  /** Les étiquettes qui existent déjà, proposées à la prise du curseur et à la saisie (celles du contenu sont écartées). */
  readonly suggestions: readonly TagSuggestion[];
  /** Le geste : voici la liste des étiquettes après le clic sur « × » ou l'ajout ; l'appelant l'enregistre. */
  readonly change: (tags: string[]) => void;
  /** Le texte tapé et pas encore validé, gardé quand l'appelant redessine le champ. */
  readonly draft?: { get(): string; set(text: string): void };
  /** Les données (`data-…`) du champ de saisie, par lesquelles l'appelant lui rend le curseur après un dessin. */
  readonly data?: Readonly<Record<string, string>>;
  /** Une ligne : les pastilles et « + étiquette » qui, au clic, devient le champ ; sans « + » séparé. */
  readonly compact?: boolean;
}

let fields = 0;

/** La pastille d'une étiquette : son nom, et « × » qui la retire. */
function chip(tag: string, tags: readonly string[], change: (tags: string[]) => void) {
  const element = h("span", "tag-chip", tag);
  element.dataset.tag = tag;
  element.style.setProperty("--label-color", `var(--palette-${tagColor(tag)})`);
  const remove = actionButton("tag-remove", "×", removeLabel(tag));
  remove.addEventListener("click", () => change(withoutTag(tags, tag)));
  element.append(remove);
  return element;
}

/** Le décalage entre le champ de saisie et sa liste, en points. */
const OFFSET = 4;
/** La largeur de la liste au moins, en points : un nom d'étiquette et son nombre de notes y tiennent. */
const LIST_MIN_WIDTH = 240;

/** La liste des étiquettes proposées sous le champ de saisie. */
class Suggestions {
  private list: HTMLElement | null = null;
  private choices: TagChoice[] = [];
  private active = -1;

  constructor(
    private readonly input: HTMLInputElement,
    private readonly id: string,
    private readonly options: TagFieldOptions,
    private readonly choose: (name: string) => void,
  ) {}

  get isOpen(): boolean {
    return this.list !== null;
  }

  /** Ouvre la liste, ou la met à jour si elle l'est ; elle reste fermée s'il n'y a rien à proposer. */
  show(): void {
    this.choices = tagChoices(this.options.suggestions, this.options.tags, this.input.value);
    this.active = -1;
    if (this.choices.length === 0) return this.close();
    if (this.list === null) {
      this.list = h("ul", "tag-suggestions");
      this.list.id = this.id;
      this.list.setAttribute("role", "listbox");
      this.list.setAttribute("aria-label", t("etiquettes-proposees"));
      this.input.parentElement?.append(this.list);
      document.addEventListener("scroll", this.scrolled, true);
      this.input.setAttribute("aria-expanded", "true");
    }
    this.draw();
    this.place();
  }

  close(): void {
    this.list?.remove();
    this.list = null;
    this.active = -1;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
    document.removeEventListener("scroll", this.scrolled, true);
  }

  /** Les flèches : la ligne suivante (la première après la dernière), ou la précédente. */
  move(step: 1 | -1): void {
    const count = this.choices.length;
    this.active =
      this.active < 0 ? (step === 1 ? 0 : count - 1) : (this.active + step + count) % count;
    this.draw();
  }

  /** Le nom de la ligne atteinte aux flèches ; `null` si aucune. */
  get chosen(): string | null {
    return this.choices[this.active]?.name ?? null;
  }

  private readonly scrolled = (event: Event): void => {
    if (!this.list?.contains(event.target as Node)) this.close();
  };

  private draw(): void {
    const list = this.list as HTMLElement;
    list.replaceChildren(...this.choices.map((choice, index) => this.row(choice, index)));
    const active = list.children[this.active];
    if (active === undefined) this.input.removeAttribute("aria-activedescendant");
    else {
      this.input.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    }
  }

  private row(choice: TagChoice, index: number): HTMLElement {
    const create = choice.kind === "create";
    const text = create ? t("etiquettes-creer", { nom: choice.name }) : choice.name;
    const row = h("li", create ? "tag-suggestion create" : "tag-suggestion");
    row.id = `${this.id}-${String(index)}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", String(index === this.active));
    const count = choice.count === undefined ? null : noteCount(choice.count);
    row.setAttribute("aria-label", count === null ? text : `${text}, ${count}`);
    if (!create) {
      const dot = h("span", "tag-suggestion-dot");
      dot.style.setProperty("--label-color", `var(--palette-${tagColor(choice.name)})`);
      row.append(dot);
    }
    row.append(h("span", "tag-suggestion-name", text));
    if (count !== null) row.append(h("span", "tag-suggestion-count", count));
    // Le curseur reste dans le champ : ce qui y est tapé n'est ni validé ni perdu en route.
    row.addEventListener("mousedown", (event) => event.preventDefault());
    row.addEventListener("click", () => this.choose(choice.name));
    return row;
  }

  /** Sous le champ, ou au-dessus s'il n'y a pas la place ; jamais hors de la fenêtre. */
  private place(): void {
    const list = this.list as HTMLElement;
    const field = this.input.getBoundingClientRect();
    const width = Math.max(field.width, LIST_MIN_WIDTH);
    list.style.width = `${String(width)}px`;
    const height = list.getBoundingClientRect().height;
    const below = field.bottom + OFFSET;
    const top = below + height > window.innerHeight ? field.top - OFFSET - height : below;
    list.style.top = `${String(Math.max(OFFSET, top))}px`;
    list.style.left = `${String(Math.max(OFFSET, Math.min(field.left, window.innerWidth - width - OFFSET)))}px`;
  }
}

/** Le champ de saisie d'un champ d'étiquettes : son rôle, ses réglages, le texte gardé et les données de l'appelant. */
function tagInput(id: string, options: TagFieldOptions): HTMLInputElement {
  const input = h("input", "tag-input");
  input.setAttribute("aria-label", t("etiquettes-ajouter"));
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", id);
  input.placeholder = t("etiquettes-ajouter");
  input.spellcheck = false;
  input.autocomplete = "off";
  input.value = options.draft?.get() ?? "";
  Object.assign(input.dataset, options.data);
  return input;
}

/** Le champ d'étiquettes d'un contenu. */
export function tagField(options: TagFieldOptions): HTMLElement {
  const { tags, change, draft, data, compact = false } = options;
  const id = `tag-field-suggestions-${String(++fields)}`;
  const root = h("div", compact ? "tag-field tag-field-compact" : "tag-field");
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", t("commun-etiquettes"));
  root.append(...tags.map((tag) => chip(tag, tags, change)));
  const input = tagInput(id, options);
  // Compact : « + étiquette » tient la place du champ tant qu'on ne tape pas.
  const opener = compact ? newTagButton(data) : null;
  const collapse = () => {
    if (opener === null || !input.isConnected) return;
    // Le curseur qui était dans le champ passe à « + étiquette » : on peut en ajouter une autre au clavier.
    const typing = document.activeElement === input;
    input.replaceWith(opener);
    if (typing) opener.focus();
  };
  const add = (text: string) => {
    input.value = "";
    draft?.set("");
    suggestions.close();
    const next = withTag(tags, text);
    if (next.length !== tags.length) change(next);
    collapse();
  };
  const suggestions = new Suggestions(input, id, options, add);
  input.addEventListener("focus", () => suggestions.show());
  input.addEventListener("click", () => suggestions.show());
  input.addEventListener("blur", () => {
    suggestions.close();
    if (input.value.trim() === "") collapse();
  });
  input.addEventListener("input", () => {
    draft?.set(input.value);
    suggestions.show();
  });
  const cancel = () => {
    input.value = "";
    draft?.set("");
    collapse();
  };
  input.addEventListener("keydown", (event) =>
    keyed(event, input, suggestions, add, opener === null ? undefined : cancel),
  );
  if (opener !== null) {
    opener.addEventListener("click", () => {
      opener.replaceWith(input);
      input.focus();
    });
    // Un texte tapé et gardé par l'appelant rouvre le champ avec lui, sans prendre le curseur.
    root.append(input.value === "" ? opener : input);
    return root;
  }
  const validate = actionButton("tag-add", "+", t("etiquettes-valider"));
  validate.title = t("etiquettes-valider");
  validate.addEventListener("click", () =>
    input.value.trim() === "" ? input.focus() : add(input.value),
  );
  root.append(input, validate);
  return root;
}

/** « + étiquette » : la pastille en pointillés qui ouvre le champ. */
function newTagButton(data: Readonly<Record<string, string>> | undefined): HTMLButtonElement {
  const button = textButton(t("etiquettes-nouvelle"), { className: "tag-new" });
  Object.assign(button.dataset, data);
  return button;
}

/** Les touches du champ : Entrée ajoute (la ligne atteinte, sinon le texte tapé), les flèches parcourent la liste, Échap et Tab la ferment ; Échap sans liste ouverte annule la saisie du champ compact (`cancel`). */
function keyed(
  event: KeyboardEvent,
  input: HTMLInputElement,
  suggestions: Suggestions,
  add: (text: string) => void,
  cancel?: () => void,
): void {
  if (composingKey(event)) return;
  if (event.key === "Enter") {
    event.preventDefault();
    add(suggestions.chosen ?? input.value);
  } else if (event.key === "Escape") escaped(event, suggestions, cancel);
  else if (event.key === "Tab") suggestions.close();
  else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!suggestions.isOpen) suggestions.show();
    else suggestions.move(event.key === "ArrowDown" ? 1 : -1);
  }
}

/** Échap ferme d'abord la liste ouverte ; sans liste, le champ compact annule la saisie. */
function escaped(event: KeyboardEvent, suggestions: Suggestions, cancel?: () => void): void {
  if (suggestions.isOpen) {
    event.stopPropagation();
    suggestions.close();
  } else if (cancel !== undefined) {
    event.stopPropagation();
    cancel();
  }
}
