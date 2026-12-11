// La vignette d'un PDF de l'Inbox (spécification `doc/specs/inbox.md` § 7) : sa première page, dessinée par le moteur du
// lecteur de PDF à la largeur de la vignette, à la définition de l'écran. Un PDF qui ne s'ouvre pas garde l'icône.
import { openPdf, type PdfDocument } from "../editor/pdf/pdf-engine";

/** Dessine la première page du PDF `bytes` sur `width` pixels de large ; rejette si elle ne se dessine pas. */
export async function pdfFirstPage(
  bytes: Uint8Array,
  width: number,
  engine: (bytes: Uint8Array) => Promise<PdfDocument> = openPdf,
): Promise<HTMLCanvasElement> {
  const document_ = await engine(bytes);
  try {
    const first = document_.pages[0];
    if (first === undefined) throw new Error("pdf-empty");
    const canvas = document.createElement("canvas");
    const drawn = await document_.render(1, canvas, width / first.width, window.devicePixelRatio)
      .done;
    if (!drawn) throw new Error("render-cancelled");
    return canvas;
  } finally {
    document_.destroy();
  }
}
