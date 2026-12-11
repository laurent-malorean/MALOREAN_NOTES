// La vignette d'un PDF : la première page, à la largeur demandée ; un PDF sans page ou un dessin annulé rejettent, et
// le PDF est toujours refermé.
import { describe, expect, it } from "vitest";
import type { PdfDocument } from "../editor/pdf/pdf-engine";
import { pdfFirstPage } from "./inbox-thumbnail";

function fakePdf(pages: { width: number; height: number }[], drawn = true) {
  const log: string[] = [];
  const engine = async (bytes: Uint8Array): Promise<PdfDocument> => {
    log.push(`ouvrir ${bytes.length}`);
    return {
      pages,
      render: (page, _canvas, zoom, ratio) => {
        log.push(`page ${page} ${zoom} ${ratio}`);
        return { done: Promise.resolve(drawn), cancel: () => undefined };
      },
      destroy: () => log.push("fermer"),
    };
  };
  return { log, engine };
}

describe("vignette d'un PDF", () => {
  it("dessine la première page à la largeur demandée, puis referme le PDF", async () => {
    const pdf = fakePdf([{ width: 224, height: 300 }]);
    const canvas = await pdfFirstPage(new Uint8Array(3), 112, pdf.engine);
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect(pdf.log).toEqual(["ouvrir 3", `page 1 0.5 ${window.devicePixelRatio}`, "fermer"]);
  });

  it("un PDF sans page ou un dessin annulé rejettent, et le PDF est refermé", async () => {
    const empty = fakePdf([]);
    await expect(pdfFirstPage(new Uint8Array(1), 112, empty.engine)).rejects.toThrow();
    expect(empty.log).toEqual(["ouvrir 1", "fermer"]);
    const cancelled = fakePdf([{ width: 100, height: 100 }], false);
    await expect(pdfFirstPage(new Uint8Array(1), 112, cancelled.engine)).rejects.toThrow();
    expect(cancelled.log.at(-1)).toBe("fermer");
  });

  it("par défaut, le moteur du lecteur de PDF refuse des octets qui ne sont pas un PDF", async () => {
    await expect(pdfFirstPage(new TextEncoder().encode("pas un PDF"), 112)).rejects.toThrow();
  });
});
