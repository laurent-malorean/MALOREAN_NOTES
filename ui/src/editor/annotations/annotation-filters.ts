// Les frappes autour des annotations (`doc/specs/annotations.md`, « Frappe autour et dans un passage ») : un texte tapé
// n'atterrit jamais dans une marque masquée. Il est déplacé dans la même transaction, au bord visible le plus proche :
// avant le `==` d'ouverture, après le renvoi, avant la définition (la dernière ligne de l'écran). Les zones viennent de
// la lecture de Rust, suivies par le champ d'état : aucune règle de lecture ici.
import {
  type AnnotationType,
  ChangeSet,
  EditorSelection,
  EditorState,
  type Extension,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state";
import type { AnnotationItem } from "../../bridge/annotations";
import { definitionHidden } from "./annotation-decorations";
import { readAnnotationsIn } from "./annotation-field";

/** Une zone où rien ne s'écrit : une insertion de `from` à `to` (bords compris) va à `target`, l'un de ses bords. */
interface ForbiddenZone {
  readonly from: number;
  readonly to: number;
  readonly target: number;
}

/** Les zones de ces annotations : ouverture (vers son début), fermeture avec renvoi (vers sa fin), définition masquée. */
function forbiddenZones(
  state: EditorState,
  annotations: readonly AnnotationItem[],
): ForbiddenZone[] {
  return annotations.flatMap(({ passage: { opening, closing }, definition }) => {
    const hidden = definitionHidden(state.doc, definition);
    // Une définition au tout début du texte n'a pas de ligne avant elle : on écrit après sa ligne.
    const target = definition.from === 0 ? hidden.to : hidden.from;
    return [
      { ...opening, target: opening.from },
      { ...closing, target: closing.to },
      { ...hidden, target },
    ];
  });
}

/** Où va une insertion tapée à `position` : hors de toute zone, la première zone franchie pouvant mener à une autre. */
function allowedPosition(zones: readonly ForbiddenZone[], position: number): number {
  let at = position;
  for (let step = 0; step < zones.length; step++) {
    const zone = zones.find(({ from, to, target }) => from <= at && at <= to && at !== target);
    if (zone === undefined) break;
    at = zone.target;
  }
  return at;
}

/** Une frappe de l'utilisateur dans cet éditeur : ni texte venu d'ailleurs (autre colonne, disque), ni annuler, ni rétablir. */
export function isTyping(
  transaction: Transaction,
  fromElsewhere: AnnotationType<boolean>,
): boolean {
  return (
    transaction.docChanged &&
    transaction.annotation(fromElsewhere) !== true &&
    !transaction.isUserEvent("undo") &&
    !transaction.isUserEvent("redo")
  );
}

/** La correction qui déplace chaque insertion tombée dans une zone ; rien si aucune n'y tombe. */
function moves(transaction: Transaction): TransactionSpec | null {
  const read = readAnnotationsIn(transaction.startState);
  if (read === null) return null;
  const zones = forbiddenZones(transaction.startState, read.annotations);
  const corrections: { from: number; to?: number; insert?: string }[] = [];
  /** Pour chaque insertion déplacée : sa fin après la frappe, et sa nouvelle place. */
  const moved: { end: number; target: number }[] = [];
  transaction.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    if (fromA !== toA) return;
    const target = allowedPosition(zones, fromA);
    if (target === fromA) return;
    const targetB = transaction.changes.mapPos(target, target < fromA ? -1 : 1);
    corrections.push({ from: fromB, to: toB }, { from: targetB, insert: inserted.toString() });
    moved.push({ end: toB, target: targetB });
  });
  if (moved.length === 0) return null;
  const changes = ChangeSet.of(corrections, transaction.newDoc.length);
  const { ranges, mainIndex } = transaction.newSelection;
  // Le curseur qui suivait une insertion déplacée la suit à sa nouvelle place.
  const selection = EditorSelection.create(
    ranges.map((range) => {
      const followed = range.empty && moved.find(({ end }) => end === range.head);
      return followed
        ? EditorSelection.cursor(changes.mapPos(followed.target, 1))
        : range.map(changes);
    }),
    mainIndex,
  );
  return { changes, selection, sequential: true };
}

/** Le filtre qui garde les insertions hors des marques, pour les frappes de l'utilisateur seulement. */
export function typingPositions(fromElsewhere: AnnotationType<boolean>): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    if (!isTyping(transaction, fromElsewhere)) return transaction;
    const correction = moves(transaction);
    return correction ? [transaction, correction] : transaction;
  });
}
