// Les gestes d'écriture des annotations, simulés pour les parcours : annoter, modifier, supprimer. Une version
// simplifiée des règles de Rust (domaine, `annotations/writing.rs` et `editing.rs`), jouée sur les mêmes cas que Rust
// (`ui/test-support/annotations-cases.json`, cas `writes` ; test `ui/src/state/annotation-gestures-cases.test.ts`)
// pour ne jamais s'en écarter. Comme Rust, rien n'est écrit : le faux rend les changements que l'éditeur applique.
// Simplifié : la cible d'« Annoter » est celle du faux (`fakeAnnotationTarget`, qui ne rejoue pas tous les refus) ; une
// définition orpheline qui finit la note ne colle pas la définition neuve ; modifier ou supprimer dans un contenu qui ne
// s'annote pas n'est pas refusé ; l'identifiant neuf est le premier `a-0001`, `a-0002`… qu'aucun renvoi du texte ne porte, pas un tirage.
//
// Les positions sont en unités UTF-16, comme celles de l'éditeur.
import type { AnnotationOutcomeItem, AnnotationRefusalItem } from "../src/bridge/annotations";
import { definitionZones } from "../src/state/annotation-marks";
import {
  fakeAnnotationReadCommands,
  fakeAnnotationsItem,
  fakeAnnotationTarget,
} from "./fake-annotations";

const HIGHLIGHT = "==";
/** Ce qui ouvre un commentaire HTML : un texte d'annotation ne le contient jamais. */
const COMMENT_OPENING = "<!--";
/** Le nombre de chiffres en base 36 d'un identifiant, après `a-`. */
const ID_DIGITS = 4;
const BASE = 36;

const refused = (reason: AnnotationRefusalItem): AnnotationOutcomeItem => ({
  kind: "refused",
  reason,
});

/**
 * Le texte d'annotation écrit, comme `AnnotationText::new` puis `written` : lignes rognées à droite, bords retirés,
 * jamais vide, ni `<!--`, ni clôture de code après la première ligne ; chaque ligne suivante indentée de 4 espaces
 * (une ligne vide reste vide).
 */
function remarkOf(remark: string): string | AnnotationRefusalItem {
  const text = remark
    .split(/\r\n|\r|\n/)
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
  if (text === "") return "emptyText";
  if (text.includes(COMMENT_OPENING)) return "commentOpening";
  const [first = "", ...rest] = text.split("\n");
  if (rest.some((line) => /^\s*(```|~~~)/.test(line))) return "codeFence";
  return [first, ...rest.map((line) => (line === "" ? "" : `    ${line}`))].join("\n");
}

const isRefusal = (text: string): text is AnnotationRefusalItem =>
  text === "emptyText" || text === "commentOpening" || text === "codeFence";

/** La fin (sans sa fin de ligne) de la dernière ligne non vide ; le début du texte s'il n'en a pas. */
function lastLineEnd(content: string): number {
  let end = 0;
  let start = 0;
  for (const piece of content.split(/(?<=\n)/)) {
    const line = piece.replace(/[\r\n]+$/, "");
    if (line.trim() !== "") end = start + line.length;
    start += piece.length;
  }
  return end;
}

const insertion = (at: number, insert: string) => ({ from: at, to: at, insert });

/** Annoter de `from` à `to` avec `remark`, sous l'identifiant `id`, comme `annotate` de Rust. */
export function fakeAnnotate(
  content: string,
  from: number,
  to: number,
  remark: string,
  id: string,
): AnnotationOutcomeItem {
  const text = remarkOf(remark);
  if (isRefusal(text)) return refused(text);
  const target = fakeAnnotationTarget(content, from, to);
  if (target.kind === "refused") return refused(target.reason);
  if (target.kind === "annotated") return { kind: "existing", id: target.id };
  const end = lastLineEnd(content);
  const glued = fakeAnnotationsItem(content).annotations.some(
    (found) => found.definition.to === end,
  );
  const lineEnd = content.slice(end).includes("\n") ? "" : "\n";
  return {
    kind: "changed",
    id,
    changes: [
      insertion(target.from, HIGHLIGHT),
      insertion(target.to, `${HIGHLIGHT}[^${id}]`),
      insertion(end, `${glued ? "\n" : "\n\n"}[^${id}]: ${text}${lineEnd}`),
    ],
  };
}

const annotationOf = (content: string, id: string) =>
  fakeAnnotationsItem(content).annotations.find((found) => found.id === id);

/** Changer le texte de l'annotation `id`, comme `change_text` de Rust : la définition réécrite, lignes suivantes indentées. */
export function fakeChangeAnnotation(
  content: string,
  id: string,
  remark: string,
): AnnotationOutcomeItem {
  const text = remarkOf(remark);
  if (isRefusal(text)) return refused(text);
  const found = annotationOf(content, id);
  if (found === undefined) return refused("unknownAnnotation");
  const { from, to } = found.definition;
  return { kind: "changed", id, changes: [{ from, to, insert: `[^${id}]: ${text}` }] };
}

/** Supprimer l'annotation `id`, comme `remove` de Rust : ses marques et sa définition partent, le passage reste. */
export function fakeRemoveAnnotation(content: string, id: string): AnnotationOutcomeItem {
  const all = fakeAnnotationsItem(content).annotations;
  const found = all.find((annotation) => annotation.id === id);
  if (found === undefined) return refused("unknownAnnotation");
  // Comme Rust : la zone et la séparation qui se touchent ne font qu'un changement.
  const merged: { from: number; to: number }[] = [];
  for (const { from, to } of definitionZones([found], all).sort((a, b) => a.from - b.from)) {
    const last = merged[merged.length - 1];
    if (last && from <= last.to) last.to = Math.max(last.to, to);
    else merged.push({ from, to });
  }
  merged.push(found.passage.opening, found.passage.closing);
  merged.sort((a, b) => a.from - b.from);
  return { kind: "changed", id, changes: merged.map(({ from, to }) => ({ from, to, insert: "" })) };
}

/** Le premier identifiant `a-0001`, `a-0002`… qu'aucun renvoi de `content` ne porte. */
function freshId(content: string): string {
  for (let number = 1; ; number++) {
    const id = `a-${number.toString(BASE).padStart(ID_DIGITS, "0")}`;
    if (!content.includes(`[^${id}]`)) return id;
  }
}

/** Les commandes d'écriture des annotations du faux Rust, avec les arguments que l'écran leur donne. */
export function fakeAnnotationGestureCommands() {
  return {
    annotate_selection: ({ text = "", from = 0, to = 0, remark = "" }) =>
      fakeAnnotate(String(text), Number(from), Number(to), String(remark), freshId(String(text))),
    change_annotation: ({ text = "", id = "", remark = "" }) =>
      fakeChangeAnnotation(String(text), String(id), String(remark)),
    remove_annotation: ({ text = "", id = "" }) => fakeRemoveAnnotation(String(text), String(id)),
  };
}

/** Toutes les commandes des annotations du faux Rust : lire, cible d'« Annoter », annoter, modifier, supprimer. */
export function fakeAnnotationCommands() {
  return { ...fakeAnnotationReadCommands(), ...fakeAnnotationGestureCommands() };
}
