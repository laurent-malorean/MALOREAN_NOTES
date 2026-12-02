// Lecteur de PDF dans la note (fiche 0145) : une ligne qui ne contient qu'un lien vers un PDF de l'espace de travail
// (`[nom.pdf](note.assets/nom.pdf)`, ou l'image `![](…pdf)`) est remplacée par le lecteur, comme une image l'est par
// son dessin. Sur la ligne où l'on écrit, le Markdown reste visible (comme partout dans l'aperçu en direct).
import { syntaxTree } from "@codemirror/language";
import {
  type EditorState,
  type Extension,
  Facet,
  type Range,
  StateEffect,
  StateField,
} from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { createPdfReader, type PdfReader } from "./pdf-reader";

/** Ce que le lecteur reçoit de l'application. */
export interface PdfReaderHost {
  /** L'adresse que la fenêtre peut charger pour la cible écrite dans la note ; vide si elle n'en a pas. */
  readonly address: (target: string) => string;
  /** Ouvre la cible avec l'application par défaut du Mac. */
  readonly open: (target: string) => void;
  /** Lit les octets à cette adresse ; par défaut, la fenêtre les charge (protocole des fichiers de l'application). */
  readonly load?: (address: string) => Promise<Uint8Array>;
}

const host = Facet.define<PdfReaderHost, PdfReaderHost | null>({
  combine: (hosts) => hosts[0] ?? null,
});

const ANGLE_BRACKETS = /^<(.*)>$/;
const PDF_FILE = /\.pdf$/i;
const OTHER_PROTOCOL = /^[a-z][a-z0-9+.-]*:/i;
const LINKS = new Set(["Link", "Image"]);

/** Un lien qui est seul sur sa ligne et qui vise un PDF de l'espace de travail. */
export interface PdfLine {
  readonly from: number;
  readonly to: number;
  /** La cible, telle qu'elle est écrite dans la note. */
  readonly target: string;
  /** Le nom à lire : le texte du lien, ou le nom du fichier. */
  readonly name: string;
}

function decoded(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/** Le nom d'un fichier dans une cible : ce qui suit la dernière barre. */
const fileName = (target: string) => decoded(target).replace(/^.*\//, "");

/** Les lignes de la note qui ne contiennent qu'un lien vers un PDF de l'espace de travail (pas une adresse web). */
export function pdfLines(state: EditorState): PdfLine[] {
  const lines: PdfLine[] = [];
  syntaxTree(state).iterate({
    enter: (node) => {
      if (!LINKS.has(node.name)) return;
      const url = node.node.getChild("URL");
      if (url === null) return;
      const written = state.sliceDoc(url.from, url.to);
      const target = written.replace(ANGLE_BRACKETS, "$1");
      if (OTHER_PROTOCOL.test(target) || !PDF_FILE.test(decoded(target))) return;
      const line = state.doc.lineAt(node.from);
      if (node.to > line.to || line.text.trim() !== state.sliceDoc(node.from, node.to)) return;
      const marks = node.node.getChildren("LinkMark");
      // Le texte va de `[` au premier `]` ; une image commence par `![`.
      const start = node.from + (node.name === "Image" ? 2 : 1);
      const text = marks[1] === undefined ? "" : state.sliceDoc(start, marks[1].from);
      lines.push({ from: line.from, to: line.to, target, name: text || fileName(target) });
    },
  });
  return lines;
}

/** Hauteur d'un lecteur avant qu'il soit mesuré : celle de sa feuille de style, en pixels. */
const ESTIMATED_HEIGHT = 576;

class PdfReaderWidget extends WidgetType {
  private readonly readers = new WeakMap<HTMLElement, PdfReader>();

  constructor(
    readonly line: PdfLine,
    readonly source: PdfReaderHost,
  ) {
    super();
  }

  override eq(other: PdfReaderWidget): boolean {
    return other.line.target === this.line.target && other.line.name === this.line.name;
  }

  override get estimatedHeight(): number {
    return ESTIMATED_HEIGHT;
  }

  override toDOM(): HTMLElement {
    const { target, name } = this.line;
    const address = this.source.address(target);
    const load = this.source.load ?? loaded;
    const reader = createPdfReader({
      name,
      load: () => load(address),
      open: () => this.source.open(target),
    });
    this.readers.set(reader.element, reader);
    return reader.element;
  }

  override destroy(dom: HTMLElement): void {
    this.readers.get(dom)?.destroy();
    this.readers.delete(dom);
  }

  // Le lecteur reçoit ses clics et ses touches : l'éditeur n'y place pas son curseur.
  override ignoreEvent(): boolean {
    return true;
  }
}

/** Les octets d'un fichier que la fenêtre peut charger. */
async function loaded(address: string): Promise<Uint8Array> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

const focusChanged = StateEffect.define<boolean>();

/** L'éditeur a-t-il le focus ? Sans focus, aucune ligne n'est « celle où l'on écrit » : tous les lecteurs se montrent. */
const focused = StateField.define<boolean>({
  create: () => false,
  update: (value, transaction) => {
    for (const effect of transaction.effects) if (effect.is(focusChanged)) return effect.value;
    return value;
  },
  provide: () => EditorView.focusChangeEffect.of((_state, focusing) => focusChanged.of(focusing)),
});

function touchesSelection(state: EditorState, line: PdfLine): boolean {
  return state.selection.ranges.some((range) => range.from <= line.to && range.to >= line.from);
}

function readers(state: EditorState): DecorationSet {
  const source = state.facet(host);
  if (source === null) return Decoration.none;
  const writing = state.field(focused);
  const ranges: Range<Decoration>[] = pdfLines(state)
    .filter((line) => !(writing && touchesSelection(state, line)))
    .filter((line) => source.address(line.target) !== "")
    .map((line) =>
      Decoration.replace({ widget: new PdfReaderWidget(line, source), block: true }).range(
        line.from,
        line.to,
      ),
    );
  return Decoration.set(ranges);
}

const readerField = StateField.define<DecorationSet>({
  create: readers,
  update: (value, transaction) => {
    const changed =
      transaction.docChanged ||
      transaction.selection !== undefined ||
      transaction.effects.some((effect) => effect.is(focusChanged)) ||
      syntaxTree(transaction.startState) !== syntaxTree(transaction.state) ||
      transaction.startState.facet(host) !== transaction.state.facet(host);
    return changed ? readers(transaction.state) : value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** Le lecteur de PDF à la place des lignes qui ne portent qu'un lien vers un PDF. */
export function pdfReaders(source: PdfReaderHost): Extension {
  return [host.of(source), focused, readerField];
}
