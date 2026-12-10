// La lecture des annotations d'une note, simulée pour les parcours : une version simplifiée de la règle de Rust
// (domaine, `annotations`), jouée sur les mêmes cas que Rust (`ui/test-support/annotations-cases.json`, test
// `ui/src/state/annotations-cases.test.ts`) pour ne jamais s'en écarter. Les passages `==texte==[^a-xxxx]` tiennent dans
// un seul bloc, hors des zones non lues ; les définitions `[^a-xxxx]: texte` sont lues en colonne 1, avec leurs lignes de
// suite indentées. Simplifié : les liens `[text](adresse)` et les lignes de suite d'un élément de liste indentées d'une à
// trois espaces ne sont pas distingués, et un bloc n'est jamais plus fin que Rust ne le coupe.
//
// Les positions sont en unités UTF-16, comme celles de l'éditeur.
import type { AnnotationsItem, AnnotationTargetItem } from "../src/bridge/annotations";

/** Une annotation lue : son passage (texte et place) et le texte de l'annotation. */
export interface FakeAnnotation {
  id: string;
  /** Le texte du passage, sans les `==` ni le renvoi. */
  passage: string;
  from: number;
  to: number;
  text: string;
  /** Le `==` de fermeture et le renvoi, la définition (lignes de suite comprises) et le bloc du passage. */
  closing: readonly [number, number];
  definition: readonly [number, number];
  block: readonly [number, number];
}

/** Ce qu'une note contient : ses annotations dans l'ordre des passages, et les identifiants de ses orphelines. */
export interface FakeAnnotationsRead {
  annotations: FakeAnnotation[];
  orphans: string[];
  /** Les lignes de toutes les définitions d'annotation (lues, orphelines, secondes). */
  definitions: Span[];
}

type Span = readonly [number, number];
interface Line {
  start: number;
  end: number;
  text: string;
}
interface Layout {
  blocks: Span[];
  unread: Span[];
}
interface Definition {
  id: string;
  text: string;
  lines: Span;
}
interface Passage {
  id: string;
  open: number;
  from: number;
  to: number;
  end: number;
}

const HIGHLIGHT = "==";
const FENCE = /^\s*(```|~~~)/;
const ITEM = /^(?:[-*+] |\d+[.)] )/;
const HEADING = /^#{1,6}(?: |$)/;
const RULE = /^(?:-\s*){3,}$|^(?:\*\s*){3,}$|^(?:_\s*){3,}$/;
const ID = /^a-[a-z0-9]{4}$/;
const DEFINITION = /^\[\^(a-[a-z0-9]{4})\]:([\s\S]*)$/;
/** La longueur de `[^a-xxxx]:`. */
const MARKER = 10;
const CODE_INDENT = 4;

const touches = (zones: readonly Span[], from: number, to: number) =>
  zones.some(([start, end]) => start < to && from < end);

function linesOf(content: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (const piece of content.split(/(?<=\n)/)) {
    const text = piece.replace(/[\r\n]+$/, "");
    lines.push({ start, end: start + text.length, text });
    start += piece.length;
  }
  return lines;
}

/** Le nombre de lignes de l'en-tête, délimiteurs compris ; zéro sans en-tête ou s'il n'est pas fermé. */
function headerLines(lines: Line[]): number {
  if (lines[0]?.text !== "---") return 0;
  const close = lines.findIndex((line, index) => index > 0 && line.text === "---");
  return close < 0 ? 0 : close + 1;
}

function indentation(text: string): number {
  const rest = text.replace(/^[ \t]+/, "");
  return [...text.slice(0, text.length - rest.length)].reduce(
    (width, c) => width + (c === "\t" ? CODE_INDENT : 1),
    0,
  );
}

type Kind = "paragraph" | "item" | "quote" | "indented" | "code";

/** Le découpage en blocs et les zones non lues, ligne à ligne (comme `PassageBlocks` de Rust). */
class Scanner {
  readonly layout: Layout = { blocks: [], unread: [] };
  private current: { kind: Kind; span: [number, number] } | null = null;
  private inList = false;

  close(): void {
    if (this.current === null) return;
    const { kind, span } = this.current;
    this.layout.blocks.push(span);
    if (kind === "code") this.layout.unread.push(span);
    this.current = null;
  }

  alone(line: Line, unread: boolean): void {
    this.close();
    this.layout.blocks.push([line.start, line.end]);
    if (unread) this.layout.unread.push([line.start, line.end]);
  }

  private open(kind: Kind, line: Line): void {
    this.close();
    this.current = { kind, span: [line.start, line.end] };
  }

  private extendOrOpen(kind: Kind, line: Line): void {
    if (this.current?.kind === kind) this.current.span[1] = line.end;
    else this.open(kind, line);
  }

  line(line: Line): void {
    if (line.text.trim() === "") return this.close();
    const indent = indentation(line.text);
    if (indent >= CODE_INDENT) return this.indented(line);
    const rest = line.text.trimStart();
    if (RULE.test(rest)) this.leaveList(true);
    else if (rest.startsWith("|")) this.leaveList(false, () => this.alone(line, true));
    else if (HEADING.test(rest)) this.leaveList(false, () => this.alone(line, false));
    else if (rest.startsWith(">")) this.quote(rest, line);
    else if (ITEM.test(rest)) {
      this.open("item", line);
      this.inList = true;
    } else this.plain(indent, line);
  }

  private leaveList(closeFirst: boolean, then?: () => void): void {
    if (closeFirst) this.close();
    this.inList = false;
    then?.();
  }

  private quote(rest: string, line: Line): void {
    this.inList = false;
    if (rest.slice(1).trim() === "") this.close();
    else this.extendOrOpen("quote", line);
  }

  private plain(indent: number, line: Line): void {
    this.inList = this.inList && indent > 0;
    if (this.current?.kind === "item" && indent > 0) this.extendOrOpen("item", line);
    else this.extendOrOpen("paragraph", line);
  }

  private indented(line: Line): void {
    const kind = this.current?.kind;
    if (kind === "indented" || kind === "code") this.extendOrOpen(kind, line);
    else if (kind === "paragraph" && !this.inList) this.extendOrOpen("paragraph", line);
    else this.open(this.inList ? "indented" : "code", line);
  }

  fence(start: number, end: number): void {
    this.close();
    this.inList = false;
    this.layout.blocks.push([start, end]);
    this.layout.unread.push([start, end]);
  }
}

/** Les blocs (sans l'en-tête) et les zones non lues de plus bas niveau : en-tête, code délimité, indenté, tableau. */
function scan(lines: Line[], headEnd: number): Layout {
  const scanner = new Scanner();
  let fenceStart: number | null = null;
  for (const line of lines.slice(headerLines(lines))) {
    if (fenceStart !== null) {
      if (FENCE.test(line.text)) {
        scanner.fence(fenceStart, line.end);
        fenceStart = null;
      }
    } else if (FENCE.test(line.text)) {
      scanner.close();
      fenceStart = line.start;
    } else scanner.line(line);
  }
  scanner.close();
  const last = lines.at(-1)?.end ?? 0;
  if (fenceStart !== null) scanner.fence(fenceStart, last);
  if (headEnd > 0) scanner.layout.unread.push([0, headEnd]);
  return scanner.layout;
}

function matches(text: string, pattern: RegExp): Span[] {
  return [...text.matchAll(pattern)].map((found) => [found.index, found.index + found[0].length]);
}

/** Le code en ligne d'un bloc : d'une suite de N accents graves à la suivante de même longueur. */
function inlineCode(content: string, [start, end]: Span): Span[] {
  const runs = matches(content.slice(start, end), /`+/g);
  const spans: Span[] = [];
  for (let k = 0; k < runs.length; k++) {
    const open = runs[k] as Span;
    const length = open[1] - open[0];
    const close = runs.slice(k + 1).findIndex(([a, b]) => b - a === length);
    if (close < 0) continue;
    const closing = runs[k + 1 + close] as Span;
    spans.push([start + open[0], start + closing[1]]);
    k += 1 + close;
  }
  return spans;
}

/** Le titre `#` de la note : la première ligne `# ` hors de l'en-tête et du code délimité. */
function titleLine(lines: Line[], layout: Layout): Span[] {
  const line = lines.find(
    (l) => /^#(?: |$)/.test(l.text) && !touches(layout.unread, l.start, l.end),
  );
  return line ? [[line.start, line.end]] : [];
}

function layoutOf(content: string, lines: Line[]): Layout {
  const head = headerLines(lines);
  const layout = scan(lines, head > 0 ? (lines[head - 1] as Line).end : 0);
  const extra = [
    ...titleLine(lines, layout),
    ...matches(content, /<!--[\s\S]*?(?:-->|$)/g),
    ...matches(content, /\[\[[^\]]*\]\]/g),
    ...matches(content, /https?:\/\/[^\s)]+/g),
    ...layout.blocks.flatMap((block) => inlineCode(content, block)),
  ];
  layout.unread.push(...extra);
  return layout;
}

/** La largeur de l'indentation d'une ligne, une tabulation valant 4 espaces. */
function indentWidth(text: string): number {
  let width = 0;
  for (const c of text) {
    if (c === " ") width += 1;
    else if (c === "\t") width += CODE_INDENT;
    else break;
  }
  return width;
}

/** La ligne sans son indentation de suite : au plus 4 espaces, ou une tabulation qui les atteint. */
function withoutIndent(text: string): string {
  let width = 0;
  let cut = 0;
  for (const c of text) {
    if (width >= CODE_INDENT || (c !== " " && c !== "\t")) break;
    width = c === "\t" ? CODE_INDENT : width + 1;
    cut += 1;
  }
  return text.slice(cut);
}

/**
 * Si une ligne de suite commence à `lines[k]` : le nombre de lignes vides avant elle, comme `follow_after` de Rust. Juste
 * après, une ligne indentée suffit ; après des lignes vides, il faut 4 espaces (ou une tabulation).
 */
function followAfter(lines: Line[], k: number): number | null {
  let blanks = 0;
  while ((lines[k + blanks]?.text.trim() ?? null) === "") blanks++;
  const next = lines[k + blanks];
  if (next === undefined || FENCE.test(next.text)) return null;
  return indentWidth(next.text) >= (blanks === 0 ? 1 : CODE_INDENT) ? blanks : null;
}

/** Les définitions, la première de chaque identifiant. */
function readDefinitions(lines: Line[], layout: Layout, seconds: Span[] = []): Definition[] {
  const definitions: Definition[] = [];
  for (let k = 0; k < lines.length; k++) {
    const line = lines[k] as Line;
    const found = DEFINITION.exec(line.text);
    if (found === null || touches(layout.unread, line.start, line.start + MARKER)) continue;
    const parts = [(found[2] ?? "").trim()];
    let end = line.end;
    for (
      let blanks = followAfter(lines, k + 1);
      blanks !== null;
      blanks = followAfter(lines, k + 1)
    ) {
      parts.push(...Array<string>(blanks).fill(""));
      k += blanks + 1;
      parts.push(withoutIndent((lines[k] as Line).text).trimEnd());
      end = (lines[k] as Line).end;
    }
    const id = found[1] as string;
    if (!definitions.some((d) => d.id === id)) {
      definitions.push({ id, text: parts.join("\n").trim(), lines: [line.start, end] });
    } else seconds.push([line.start, end]);
  }
  return definitions;
}

function blockOf(layout: Layout, at: number): Span | undefined {
  return layout.blocks.find(([start, end]) => start <= at && at < end);
}

function passageAt(content: string, layout: Layout, open: number, close: number): Passage | null {
  const from = open + HIGHLIGHT.length;
  const afterMark = close + HIGHLIGHT.length;
  if (from === close || !content.startsWith("[^", afterMark)) return null;
  const length = content.slice(afterMark + 2).indexOf("]");
  const id = length < 0 ? "" : content.slice(afterMark + 2, afterMark + 2 + length);
  const block = blockOf(layout, open);
  if (!ID.test(id) || block === undefined || block !== blockOf(layout, close)) return null;
  return { id, open, from, to: close, end: afterMark + 2 + length + 1 };
}

/** Les passages, de gauche à droite : un `==` ouvre, le suivant ferme ; le premier d'un identifiant est gardé. */
function readPassages(content: string, layout: Layout): Passage[] {
  const marks = matches(content, /==/g)
    .map(([start]) => start)
    .filter((start) => !touches(layout.unread, start, start + HIGHLIGHT.length));
  const seen = new Set<string>();
  const passages: Passage[] = [];
  let k = 0;
  while (k + 1 < marks.length) {
    const passage = passageAt(content, layout, marks[k] as number, marks[k + 1] as number);
    if (passage === null) {
      k++;
      continue;
    }
    k = marks.findIndex((mark) => mark >= passage.end);
    if (k < 0) k = marks.length;
    if (!seen.has(passage.id)) passages.push(passage);
    seen.add(passage.id);
  }
  return passages;
}

/** Les annotations de `content` et ses orphelines, comme `read_annotations` de Rust. */
export function fakeAnnotations(content: string): FakeAnnotationsRead {
  const lines = linesOf(content);
  const layout = layoutOf(content, lines);
  const seconds: Span[] = [];
  const definitions = readDefinitions(lines, layout, seconds);
  layout.unread.push(...definitions.map((definition) => definition.lines));
  const annotations: FakeAnnotation[] = [];
  const linked = new Set<string>();
  for (const passage of readPassages(content, layout)) {
    const definition = definitions.find((d) => d.id === passage.id);
    if (definition === undefined) continue;
    linked.add(passage.id);
    annotations.push({
      id: passage.id,
      passage: content.slice(passage.from, passage.to),
      from: passage.from,
      to: passage.to,
      text: definition.text,
      closing: [passage.to, passage.end],
      definition: definition.lines,
      block: blockOf(layout, passage.open) as Span,
    });
  }
  return {
    annotations,
    orphans: definitions.filter((d) => !linked.has(d.id)).map((d) => d.id),
    definitions: [...definitions.map((d) => d.lines), ...seconds],
  };
}

const span = ([from, to]: readonly [number, number]) => ({ from, to });

/** La fin (sans sa fin de ligne) de la ligne qui précède `at`, début d'une ligne ; rien au début du texte. */
function lineEndBefore(content: string, at: number): number | null {
  if (content[at - 1] !== "\n") return null;
  return content[at - 2] === "\r" ? at - 2 : at - 1;
}

/** La fin de la définition `to` (sans la fin de sa dernière ligne), sa fin de ligne comprise. */
function withLineEnd(content: string, to: number): number {
  const returns = /^\r*/.exec(content.slice(to))?.[0].length ?? 0;
  return to + returns + (content[to + returns] === "\n" ? 1 : 0);
}

/**
 * La zone d'une définition, comme `definition_zone` de Rust : ses lignes et la fin de ligne qui les sépare de la ligne
 * d'avant ; au début du texte, ses lignes et leur propre fin de ligne.
 */
function definitionZone(content: string, [from, to]: Span): Span {
  const previousEnd = lineEndBefore(content, from);
  return previousEnd === null ? [from, withLineEnd(content, to)] : [previousEnd, to];
}

/**
 * La séparation du groupe de définitions collées `group`, comme `separation` de Rust : la ligne vide qui le précède quand
 * le groupe finit la note ou qu'une ligne vide le suit ; au début du texte, la fin de ligne de sa dernière définition.
 */
function separationOf(content: string, group: readonly Span[]): Span | null {
  const [first, last] = [group[0] as Span, group[group.length - 1] as Span];
  const end = withLineEnd(content, last[1]);
  if ((content.slice(end).split("\n")[0] ?? "").trim() !== "") return null;
  const previousEnd = lineEndBefore(content, first[0]);
  let zone: Span;
  if (previousEnd === null) zone = [last[1], end];
  else {
    const previousStart = previousEnd === 0 ? 0 : content.lastIndexOf("\n", previousEnd - 1) + 1;
    if (content.slice(previousStart, previousEnd).trim() !== "") return null;
    zone = [lineEndBefore(content, previousStart) ?? previousStart, previousEnd];
  }
  return zone[0] < zone[1] ? zone : null;
}

/** Les groupes de définitions collées, comme `groups` de Rust : une définition qui commence juste après la précédente la rejoint. */
function groupsOf(content: string, all: readonly Span[]): Span[][] {
  const groups: Span[][] = [];
  for (const lines of [...all].sort((a, b) => a[0] - b[0])) {
    const group = groups[groups.length - 1];
    const previous = group?.[group.length - 1];
    if (group && previous && withLineEnd(content, previous[1]) === lines[0]) group.push(lines);
    else groups.push([lines]);
  }
  return groups;
}

/** La séparation de chaque annotation, comme la lecture de Rust : rien si son groupe contient une autre définition. */
function separationsOf(content: string, read: FakeAnnotationsRead): Map<string, Span | null> {
  const separations = new Map<string, Span | null>();
  for (const group of groupsOf(content, read.definitions)) {
    const owners = group.map((lines) => read.annotations.find((a) => a.definition === lines));
    const separation = owners.every(Boolean) ? separationOf(content, group) : null;
    for (const owner of owners) if (owner) separations.set(owner.id, separation);
  }
  return separations;
}

/**
 * Les types d'en-tête qui ne s'annotent pas, comme `ContentType::is_annotable` de Rust, en plus simple : seuls ces noms
 * (les cas de `annotable` dans `annotations-cases.json`) ; un autre type, inconnu ou `note`, reste une note ordinaire.
 */
const NOT_ANNOTABLE = /^(?:carte-mentale|cahier-de-recherche|agenda-12)$/;

/** Le contenu s'annote : sauf une carte mentale, un cahier de recherche ou un agenda 12 déclarés dans l'en-tête. */
export function fakeAnnotable(content: string): boolean {
  const lines = linesOf(content);
  const head = headerLines(lines);
  const declared = lines
    .slice(1, Math.max(head - 1, 1))
    .map((line) => /^type:\s*["']?([^"'\s]+)["']?\s*$/.exec(line.text)?.[1])
    .find((name) => name !== undefined);
  return !NOT_ANNOTABLE.test(declared ?? "");
}

/** La même lecture, dans la forme que rend `read_annotations` (`AnnotationsItem`) : pour les tests d'écran de l'éditeur. */
export function fakeAnnotationsItem(content: string): AnnotationsItem {
  if (!fakeAnnotable(content)) return { annotable: false, annotations: [] };
  const read = fakeAnnotations(content);
  const separations = separationsOf(content, read);
  const annotations = read.annotations.map((found) => ({
    id: found.id,
    text: found.text,
    passage: {
      opening: span([found.from - HIGHLIGHT.length, found.from]),
      text: span([found.from, found.to]),
      closing: span(found.closing),
      block: span(found.block),
    },
    definition: span(found.definition),
    definitionZone: span(definitionZone(content, found.definition)),
    separation: ((zone) => (zone ? span(zone) : null))(separations.get(found.id) ?? null),
  }));
  return { annotable: true, annotations };
}

/** Les lettres de bord d'une sélection sont des espaces ou des fins de ligne : le passage neuf ne les contient pas. */
const EDGE = /\s/;

/** La sélection sans ses espaces et fins de ligne de bord. */
function trimmed(content: string, from: number, to: number): Span {
  let start = from;
  let end = to;
  while (start < end && EDGE.test(content[start] ?? "")) start += 1;
  while (end > start && EDGE.test(content[end - 1] ?? "")) end -= 1;
  return [start, end];
}

/**
 * Ce que donnerait « Annoter » sur la sélection de `from` à `to`, comme `annotation_target` de Rust, en plus simple : le
 * passage neuf est la sélection sans ses espaces de bord ; une annotation existante quand c'est exactement son passage ;
 * refus pour un contenu qui ne s'annote pas, aucune sélection, un chevauchement, une ligne vide au milieu (plusieurs
 * blocs) ou un `==`. Le reste des refus (code, tableau, lien, balisage coupé…) n'est pas rejoué ici : Rust les décide, et
 * ses cas sont dans `annotations-cases.json`.
 */
export function fakeAnnotationTarget(
  content: string,
  from: number,
  to: number,
): AnnotationTargetItem {
  const [start, end] = trimmed(content, from, to);
  const refused = (
    reason: "notAnnotable" | "noSelection" | "overlap" | "notInOneBlock" | "marks",
  ) => ({ kind: "refused", reason }) as const;
  if (!fakeAnnotable(content)) return refused("notAnnotable");
  if (start === end) return refused("noSelection");
  const { annotations } = fakeAnnotations(content);
  const same = annotations.find((found) => found.from === start && found.to === end);
  if (same !== undefined) return { kind: "annotated", id: same.id };
  const touching = (found: FakeAnnotation) =>
    start < found.closing[1] && found.from - HIGHLIGHT.length < end;
  if (annotations.some(touching)) return refused("overlap");
  const text = content.slice(start, end);
  if (/\n\s*\n/.test(text)) return refused("notInOneBlock");
  return text.includes(HIGHLIGHT) ? refused("marks") : { kind: "new", from: start, to: end };
}

/**
 * Le texte d'une note tel que la recherche le lit, comme Rust : sans les `==`, les renvois ni les définitions d'annotation ;
 * et le texte de l'annotation trouvée quand ce texte propre n'a pas tous les `words` (sans majuscule ni accent, par `fold`) :
 * la première annotation qui a un mot que le texte n'a pas ; `null` sinon. Rend ce que le résultat porte : l'extrait (de
 * l'annotation trouvée, sinon du texte propre), l'aperçu (le texte propre) et l'annotation trouvée.
 */
export function fakeAnnotatedSearch(
  content: string,
  words: readonly string[],
  fold: (text: string) => string,
  excerpt: (text: string) => unknown,
) {
  const { annotations } = fakeAnnotations(content);
  const removed = annotations.flatMap((found) => [
    [found.from - HIGHLIGHT.length, found.from],
    found.closing,
    found.definition,
  ]);
  let text = "";
  let at = 0;
  for (const [from, to] of [...removed].sort((a, b) => a[0] - b[0])) {
    text += content.slice(at, from);
    at = to;
  }
  text += content.slice(at);
  const missing = words.filter((word) => !fold(text).includes(word));
  const found = annotations.find((one) => missing.some((word) => fold(one.text).includes(word)));
  const inAnnotation = found?.text ?? null;
  return { excerpt: excerpt(inAnnotation ?? text), preview: text, inAnnotation };
}

/** L'affichage du panneau des annotations gardé par le faux Rust : il survit au rechargement de la page. */
const PANEL_KEY = "fake.annotations-panel-shown";

/**
 * Les commandes de lecture des annotations du faux Rust : la lecture du texte montré, la cible d'« Annoter » et
 * l'affichage du panneau (montré par défaut, comme Rust).
 */
export function fakeAnnotationReadCommands() {
  return {
    annotations_panel_shown: () => sessionStorage.getItem(PANEL_KEY) !== "false",
    choose_annotations_panel_shown: ({ shown }: { shown?: boolean }) =>
      void sessionStorage.setItem(PANEL_KEY, String(shown)),
    read_annotations: ({ text = "" }) => fakeAnnotationsItem(text),
    annotation_target: ({ text = "", from = 0, to = 0 }) =>
      fakeAnnotationTarget(String(text), Number(from), Number(to)),
  };
}
