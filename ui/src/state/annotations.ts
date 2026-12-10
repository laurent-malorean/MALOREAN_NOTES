// Ce que le panneau des annotations décide sans toucher à l'écran : la citation d'un passage, la place d'une annotation
// en attente, les flèches entre les cartes, le focus après une suppression, l'issue d'une saisie, l'annonce vocale d'un
// changement et le texte de chaque refus. Aucune règle de lecture ni d'écriture d'annotation ici : l'ordre des cartes et
// leur texte sont ceux que Rust a lus ; l'écran ne fait qu'afficher et rendre la main.
import type { AnnotationRefusalItem } from "../bridge/annotations";
import { t } from "../i18n";
import { graphemes } from "../i18n/graphemes";

/** La liste d'une note vue par le panneau : une carte par annotation, dans l'ordre de leurs passages. */
export interface PanelAnnotation {
  /** L'identifiant de l'annotation (`a-7k2q`). */
  readonly id: string;
  /** Le texte du passage annoté, en entier (la citation en est coupée). */
  readonly passage: string;
  /** Le texte de l'annotation, vide pour une définition écrite à la main sans texte. */
  readonly text: string;
  /** Où le passage commence dans le texte de la note : sert à placer l'annotation en attente. */
  readonly from: number;
}

/** L'annotation en attente : un passage choisi dont le texte n'est pas encore écrit. */
export interface PanelPending {
  readonly passage: string;
  readonly from: number;
}

/** La nature d'un changement de la liste, telle que l'éditeur la dit (`annotation-watch.ts`). */
export interface PanelChange {
  readonly id: string;
  readonly kind: "added" | "saved" | "removed" | "removedWithPassage";
}

/** Le nombre de caractères perçus (graphèmes) d'une citation avant « … » ; la feuille de style coupe ensuite à la largeur. */
export const QUOTE_MAX_GRAPHEMES = 100;

/** La citation d'un passage : ses 100 premiers caractères perçus, suivis de « … » s'il est plus long. */
export function quote(passage: string): string {
  const kept = graphemes(passage);
  return kept.length <= QUOTE_MAX_GRAPHEMES
    ? passage
    : `${kept.slice(0, QUOTE_MAX_GRAPHEMES).join("")}…`;
}

/** Où se met l'annotation en attente dans la liste : devant la première carte dont le passage commence plus loin. */
export function pendingIndex(cards: readonly { readonly from: number }[], from: number): number {
  const after = cards.findIndex((card) => card.from > from);
  return after === -1 ? cards.length : after;
}

/**
 * La carte que visent les flèches depuis la carte `current` (Début et Fin : la première et la dernière) ; `null` pour
 * une autre touche ou sans carte. On ne sort jamais de la liste.
 */
export function cardAfterKey(count: number, current: number, key: string): number | null {
  if (count === 0) return null;
  if (key === "ArrowDown") return Math.min(current + 1, count - 1);
  if (key === "ArrowUp") return Math.max(current - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** La carte qui prend le focus quand `removed` est supprimée au clavier : la suivante, sinon la précédente, sinon aucune. */
export function focusAfterRemoval(ids: readonly string[], removed: string): string | null {
  const at = ids.indexOf(removed);
  if (at === -1) return null;
  return ids[at + 1] ?? ids[at - 1] ?? null;
}

/** Ce que devient une zone de texte quand on la quitte (Entrée, Échap ou clic ailleurs). */
export type EditOutcome = "save" | "abandon" | "revert" | "unchanged";

/**
 * Ce qui compte d'un texte tapé pour savoir s'il a changé : sans les espaces de fin de ligne ni les bords, retours à la
 * ligne unifiés. Rust seul décide de ce qui s'écrit (`AnnotationText`) ; ceci ne sert qu'à ne rien demander pour rien.
 */
function meaningful(text: string): string {
  return text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

/** Vrai si le texte tapé diffère de celui de départ (`""` pour une annotation en attente) : l'annuler demande confirmation. */
export function typedChange(initial: string, typed: string): boolean {
  return meaningful(typed) !== meaningful(initial);
}

/**
 * L'issue d'une saisie. `previous` est le texte de l'annotation, `null` pour une annotation en attente. En attente :
 * un texte vide ou d'espaces abandonne. Existante : un texte vide rend l'ancien texte, le même texte ne change rien (rien
 * n'est écrit), un autre s'enregistre. Rust décide du reste (lignes, bords rognés).
 */
export function editOutcome(previous: string | null, typed: string): EditOutcome {
  const text = meaningful(typed);
  if (previous === null) return text === "" ? "abandon" : "save";
  if (text === "") return "revert";
  return text === meaningful(previous) ? "unchanged" : "save";
}

const ANNOUNCEMENTS: Readonly<Record<PanelChange["kind"], () => string>> = {
  added: () => t("annotations-annonce-ajoutee"),
  saved: () => t("annotations-annonce-enregistree"),
  removed: () => t("annotations-annonce-supprimee"),
  removedWithPassage: () => t("annotations-annonce-retiree"),
};

/** La phrase qu'un lecteur d'écran dit pour ces changements (une par nature, dans l'ordre) ; `null` sans changement. */
export function announcement(changes: readonly PanelChange[]): string | null {
  const kinds = [...new Set(changes.map((change) => change.kind))];
  return kinds.length === 0 ? null : kinds.map((kind) => ANNOUNCEMENTS[kind]()).join(". ");
}

const FORMAT = () => t("annotations-refus-balisage");
const PLACE = () => t("annotations-refus-emplacement");

const REFUSALS: Readonly<Record<AnnotationRefusalItem, () => string>> = {
  notAnnotable: () => t("annotations-refus-contenu"),
  position: () => t("annotations-refus-position"),
  noSelection: () => t("annotations-refus-aucune-selection"),
  notInOneBlock: () => t("annotations-refus-plusieurs-blocs"),
  code: () => t("annotations-refus-code"),
  overlap: () => t("annotations-refus-chevauchement"),
  marks: FORMAT,
  cutMarkup: FORMAT,
  header: PLACE,
  noteTitle: PLACE,
  table: PLACE,
  noteLink: PLACE,
  webAddress: PLACE,
  comment: PLACE,
  unreadEnd: () => t("annotations-refus-fin-de-note"),
  emptyText: () => t("annotations-refus-texte-vide"),
  commentOpening: () => t("annotations-refus-commentaire"),
  codeFence: () => t("annotations-refus-cloture"),
  unknownAnnotation: () => t("annotations-refus-inconnue"),
};

/** Le texte d'une raison de refus : le domaine ne rédige aucune phrase, l'écran les tire du catalogue. */
export function refusalText(reason: AnnotationRefusalItem): string {
  return REFUSALS[reason]();
}
