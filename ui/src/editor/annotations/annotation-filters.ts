// Les frappes autour des annotations (`doc/specs/annotations.md`, « Frappe autour et dans un passage ») : un texte tapé
// n'atterrit jamais dans une marque masquée. Il est déplacé dans la même transaction, au bord visible le plus proche :
// avant le `==` d'ouverture, après le renvoi, avant la définition (la dernière ligne de l'écran). Une suppression ne
// coupe jamais une marque : soit l'annotation garde ses marques entières, soit son passage est vidé et elle part
// entière (marques et définition) dans la même transaction. Les zones viennent de la lecture de Rust, suivies par le
// champ d'état : aucune règle de lecture ici.
import {
  type AnnotationType,
  ChangeSet,
  EditorSelection,
  EditorState,
  type Extension,
  type Text,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state";
import type { AnnotationItem, TextSpanItem } from "../../bridge/annotations";
import { definitionHidden } from "./annotation-decorations";
import { goneSeparations } from "../../state/annotation-marks";
import { annotationChange } from "./annotation-change";
import { emptied, followedAnnotation, readAnnotationsIn } from "./annotation-field";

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

/**
 * Une frappe de l'utilisateur dans cet éditeur : ni texte venu d'ailleurs (autre colonne, disque), ni annuler, ni
 * rétablir, ni changement d'annotation écrit par l'éditeur.
 */
export function isTyping(
  transaction: Transaction,
  fromElsewhere: AnnotationType<boolean>,
): boolean {
  return transaction.docChanged && ownTyping(transaction, fromElsewhere);
}

/** Un texte tapé que le filtre des suppressions a dû écarter (il commençait contre une marque gardée) : à replacer. */
interface Insertion {
  readonly at: number;
  readonly text: string;
  /** La fin de la marque gardée qu'il touchait : le curseur de la frappe s'y trouve après le filtre. */
  readonly after: number;
}

/**
 * La correction qui déplace chaque insertion tombée dans une zone, et replace hors des zones celles que le filtre des
 * suppressions a écartées ; rien s'il n'y en a aucune.
 */
function moves(transaction: Transaction, lost: readonly Insertion[]): TransactionSpec | null {
  const read = readAnnotationsIn(transaction.startState);
  if (read === null) return null;
  const zones = forbiddenZones(transaction.startState, read.annotations);
  const { changes: typed } = transaction;
  const corrections: { from: number; to?: number; insert?: string }[] = [];
  /** Pour chaque insertion replacée : où le curseur l'attendait après la frappe, et sa nouvelle place. */
  const moved: { end: number; target: number }[] = [];
  const place = (at: number, text: string, end: number) => {
    const target = allowedPosition(zones, at);
    const targetB = typed.mapPos(target, target < at ? -1 : 1);
    corrections.push({ from: targetB, insert: text });
    moved.push({ end, target: targetB });
  };
  typed.iterChanges((fromA, toA, fromB, toB, inserted) => {
    if (fromA !== toA || allowedPosition(zones, fromA) === fromA) return;
    corrections.push({ from: fromB, to: toB });
    place(fromA, inserted.toString(), toB);
  });
  for (const { at, text, after } of lost) place(at, text, typed.mapPos(after, -1));
  if (moved.length === 0) return null;
  const changes = ChangeSet.of(corrections, transaction.newDoc.length);
  const { ranges, mainIndex } = transaction.newSelection;
  // Le curseur qui suivait une insertion replacée la suit à sa nouvelle place.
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

/**
 * Les parties des marques gardées que la frappe efface : une annotation dont le passage reste garde ses marques et sa
 * définition entières (la suppression est rétrécie) ; celle dont le passage est vidé part entière (filtre du retrait).
 * Rend aussi les textes tapés que ce rétrécissement écarte, ceux qui commençaient contre une marque gardée.
 */
function keptMarks(transaction: Transaction, annotations: readonly AnnotationItem[]) {
  const kept = annotations
    .filter((annotation) => !emptied(annotation, transaction.changes))
    .flatMap(({ passage, definition }) => [
      passage.opening,
      passage.closing,
      definitionHidden(transaction.startState.doc, definition),
    ]);
  const spans: TextSpanItem[] = [];
  const lost: Insertion[] = [];
  transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    for (const zone of kept) {
      const from = Math.max(fromA, zone.from);
      const to = Math.min(toA, zone.to);
      if (from >= to) continue;
      spans.push({ from, to });
      if (from === fromA && inserted.length > 0)
        lost.push({ at: fromA, text: inserted.toString(), after: to });
    }
  });
  spans.sort((a, b) => a.from - b.from);
  return { ranges: spans.flatMap(({ from, to }) => [from, to]), lost };
}

/**
 * Ce qui part avec les annotations `removed`, retirées ensemble, parmi les annotations suivies `all` : leurs marques et ce
 * que Rust donne pour leurs définitions (zones, séparation d'un groupe qui part en entier, `definitionZones`). Une zone
 * qui contiendrait autre chose que la définition et des lignes vides (texte tapé à côté depuis la dernière lecture) est
 * réduite à la définition seule ; une séparation ne part que vide et collée à une zone qui part : rien de tapé ne part
 * avec elles.
 */
export function removedZones(
  doc: Text,
  removed: readonly AnnotationItem[],
  all: readonly AnnotationItem[],
): TextSpanItem[] {
  const blank = (from: number, to: number) => doc.sliceString(from, to).trim() === "";
  const marks = removed.flatMap(({ passage }) => [passage.opening, passage.closing]);
  const definitions = removed.map(({ definition, definitionZone: zone }) => {
    const around = zone.from <= definition.from && definition.to <= zone.to;
    return around && blank(zone.from, definition.from) && blank(definition.to, zone.to)
      ? zone
      : definition;
  });
  const separations = goneSeparations(removed, all).filter(
    ({ from, to }) => blank(from, to) && definitions.some((zone) => zone.from === to),
  );
  return [...marks, ...definitions, ...separations].filter(({ from, to }) => from < to);
}

/** Le retrait des annotations dont la frappe vide le passage, ajouté à la même transaction ; rien sinon. */
function removals(transaction: Transaction): TransactionSpec | null {
  const read = readAnnotationsIn(transaction.startState);
  if (read === null) return null;
  const all = read.annotations.map((annotation) =>
    followedAnnotation(annotation, transaction.changes),
  );
  const removed = all.filter((_, at) =>
    emptied(read.annotations[at] as AnnotationItem, transaction.changes),
  );
  if (removed.length === 0) return null;
  const changes = removedZones(transaction.newDoc, removed, all);
  return changes.length === 0 ? null : { changes, sequential: true };
}

/**
 * Une transaction à corriger : une frappe de l'utilisateur, ni venue d'ailleurs, ni annuler, ni rétablir, ni changement
 * d'annotation écrit par l'éditeur.
 */
function ownTyping(transaction: Transaction, fromElsewhere: AnnotationType<boolean>): boolean {
  return (
    transaction.annotation(fromElsewhere) !== true &&
    transaction.annotation(annotationChange) !== true &&
    !transaction.isUserEvent("undo") &&
    !transaction.isUserEvent("redo")
  );
}

/**
 * Les filtres de la frappe autour des annotations, pour les frappes de l'utilisateur seulement : les suppressions
 * rétrécies hors des marques gardées, les insertions déplacées hors des marques, puis le retrait des annotations dont
 * le passage est vidé, tout dans la transaction de la frappe (un seul pas d'annulation).
 */
export function typingFilters(fromElsewhere: AnnotationType<boolean>): Extension {
  /** Les textes écartés par le filtre des suppressions, pour la transaction qui part de `state`. */
  let dropped: { state: EditorState; lost: readonly Insertion[] } | null = null;
  const marks = EditorState.changeFilter.of((transaction) => {
    dropped = null;
    const read = readAnnotationsIn(transaction.startState);
    if (read === null || !isTyping(transaction, fromElsewhere)) return true;
    const { ranges, lost } = keptMarks(transaction, read.annotations);
    if (ranges.length === 0) return true;
    dropped = { state: transaction.startState, lost };
    return ranges;
  });
  const positions = EditorState.transactionFilter.of((transaction) => {
    const lost = dropped?.state === transaction.startState ? dropped.lost : [];
    dropped = null;
    if (!ownTyping(transaction, fromElsewhere)) return transaction;
    const correction = moves(transaction, lost);
    return correction ? [transaction, correction] : transaction;
  });
  const removal = EditorState.transactionFilter.of((transaction) => {
    if (!isTyping(transaction, fromElsewhere)) return transaction;
    const correction = removals(transaction);
    return correction ? [transaction, correction] : transaction;
  });
  // Les filtres de transaction jouent du dernier au premier : les insertions sont placées avant le retrait.
  return [removal, positions, marks];
}
