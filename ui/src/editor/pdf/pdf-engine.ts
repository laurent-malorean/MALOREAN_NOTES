// Moteur du lecteur de PDF (fiche 0145) : pdf.js (Apache-2.0), livré avec l'application et chargé à la demande, à la
// première ouverture d'un lecteur. Aucune requête réseau : le moteur, son processus de travail et le PDF viennent de
// l'application et de l'espace de travail. Ce module est le seul à connaître pdf.js ; le lecteur ne voit que `PdfDocument`.
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

/** Les unités d'une page PDF sont des points (1/72 de pouce) ; 100 % est la taille réelle à 96 points par pouce. */
const CSS_PER_POINT = 96 / 72;

/** Pourquoi le lecteur ne montre rien : fichier introuvable, protégé par un mot de passe, ou pas un PDF lisible. */
export type PdfFailure = "missing" | "password" | "unreadable";

export class PdfFailed extends Error {
  constructor(readonly reason: PdfFailure) {
    super(reason);
    this.name = "PdfFailed";
  }
}

/** La taille d'une page à 100 %, en pixels. */
export interface PageSize {
  readonly width: number;
  readonly height: number;
}

/** Le dessin d'une page en cours : `done` rend `true` s'il est terminé, `false` s'il a été annulé. */
export interface PageRender {
  readonly done: Promise<boolean>;
  cancel(): void;
}

export interface PdfDocument {
  /** La taille de chaque page à 100 %, dans l'ordre des pages. */
  readonly pages: readonly PageSize[];
  /**
   * Dessine la page `page` (à partir de 1) dans `canvas` au zoom `zoom` (1 pour 100 %), avec `ratio` pixels d'écran par
   * pixel de page (2 sur un écran Retina) : le canvas prend la taille en pixels d'écran, à l'appelant de la montrer en pixels de page.
   */
  render(page: number, canvas: HTMLCanvasElement, zoom: number, ratio: number): PageRender;
  destroy(): void;
}

type PdfJs = typeof import("pdfjs-dist");

let engine: Promise<PdfJs> | null = null;

/** Charge pdf.js une seule fois, avec son processus de travail pris dans l'application. */
function loadEngine(): Promise<PdfJs> {
  engine ??= Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  return engine;
}

const failureOf = (error: unknown): PdfFailure =>
  error instanceof Error && error.name === "PasswordException" ? "password" : "unreadable";

class Document implements PdfDocument {
  constructor(
    private readonly source: PDFDocumentProxy,
    readonly pages: readonly PageSize[],
  ) {}

  render(page: number, canvas: HTMLCanvasElement, zoom: number, ratio: number): PageRender {
    let task: { cancel(): void } | null = null;
    let cancelled = false;
    const done = this.source.getPage(page).then(async (proxy: PDFPageProxy) => {
      if (cancelled) return false;
      const viewport = proxy.getViewport({ scale: zoom * CSS_PER_POINT * ratio });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const running = proxy.render({ canvas, viewport });
      task = running;
      return running.promise.then(
        () => true,
        (error: unknown) => {
          if (error instanceof Error && error.name === "RenderingCancelledException") return false;
          throw error;
        },
      );
    });
    return {
      done,
      cancel: () => {
        cancelled = true;
        task?.cancel();
      },
    };
  }

  destroy(): void {
    void this.source.loadingTask.destroy();
  }
}

/** Ouvre le PDF dont voici les octets ; `PdfFailed` dit pourquoi il ne s'ouvre pas. */
export async function openPdf(bytes: Uint8Array): Promise<PdfDocument> {
  const pdfjs = await loadEngine();
  // Pas de WebAssembly : la politique de sécurité de la fenêtre l'interdit.
  const loading = pdfjs.getDocument({ data: bytes, useWasm: false });
  try {
    const source = await loading.promise;
    const pages: PageSize[] = [];
    for (let number = 1; number <= source.numPages; number++) {
      const { width, height } = (await source.getPage(number)).getViewport({
        scale: CSS_PER_POINT,
      });
      pages.push({ width, height });
    }
    return new Document(source, pages);
  } catch (error) {
    void loading.destroy();
    throw new PdfFailed(failureOf(error));
  }
}
