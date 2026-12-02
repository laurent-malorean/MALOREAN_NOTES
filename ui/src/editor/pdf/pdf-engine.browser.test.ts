import { describe, expect, it } from "vitest";
import { protectedPdf, readerPdf } from "../../../test-support/pdf-fixture";
import { openPdf, PdfFailed } from "./pdf-engine";

/** Le pixel (x, y) du canvas, en octets rouge, vert, bleu. */
function pixel(canvas: HTMLCanvasElement, x: number, y: number): number[] {
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  return [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
}

describe("openPdf", () => {
  it("donne la taille de chaque page à 100 % (96 points par pouce)", async () => {
    const document = await openPdf(await readerPdf());
    expect(document.pages.map((page) => page.width)).toEqual([400, 400, 400]);
    expect(document.pages[0]?.height).toBeCloseTo(533.33, 1);
    document.destroy();
  });

  it("dessine une page à la résolution demandée : deux pixels d'écran par pixel de page", async () => {
    const document = await openPdf(await readerPdf());
    const canvas = window.document.createElement("canvas");
    const finished = await document.render(1, canvas, 1, 2).done;
    expect(finished).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([800, 1066]);
    // Le bandeau rouge de la page 1 est en haut ; le bas de la page est blanc.
    expect(pixel(canvas, 100, 150)[0]).toBeGreaterThan(180);
    expect(pixel(canvas, 100, 150)[1]).toBeLessThan(80);
    expect(pixel(canvas, 700, 1000)).toEqual([255, 255, 255]);
    document.destroy();
  });

  it("dessine chaque page : le bandeau est vert à la page 2 et bleu à la page 3", async () => {
    const document = await openPdf(await readerPdf());
    const second = window.document.createElement("canvas");
    await document.render(2, second, 1, 1).done;
    expect(pixel(second, 100, 75)[1]).toBeGreaterThan(pixel(second, 100, 75)[0] as number);
    const third = window.document.createElement("canvas");
    await document.render(3, third, 0.5, 1).done;
    expect([third.width, third.height]).toEqual([200, 266]);
    expect(pixel(third, 50, 37)[2]).toBeGreaterThan(pixel(third, 50, 37)[0] as number);
    document.destroy();
  });

  it("un dessin annulé le dit et n'écrit rien", async () => {
    const document = await openPdf(await readerPdf());
    const canvas = window.document.createElement("canvas");
    const render = document.render(1, canvas, 1, 1);
    render.cancel();
    expect(await render.done).toBe(false);
    expect(canvas.width).toBe(300);
    document.destroy();
  });

  it("un PDF protégé par un mot de passe n'est pas lu, et le dit", async () => {
    await expect(openPdf(await protectedPdf())).rejects.toMatchObject({
      name: "PdfFailed",
      reason: "password",
    });
  });

  it("des octets qui ne sont pas un PDF ne sont pas lus, et le disent", async () => {
    const error = await openPdf(new TextEncoder().encode("pas un PDF")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PdfFailed);
    expect((error as PdfFailed).reason).toBe("unreadable");
  });
});
