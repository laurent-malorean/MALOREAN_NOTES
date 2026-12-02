import { describe, expect, it } from "vitest";
import {
  AUTO_ZOOM_MAX,
  effectiveZoom,
  MAX_CANVAS_PIXELS,
  MAX_ZOOM,
  MIN_ZOOM,
  MIN_FIT_ZOOM,
  pixelRatio,
  shownPage,
  steppedZoom,
  typedPage,
  ZOOM_STEPS,
} from "./pdf-zoom";

describe("effectiveZoom", () => {
  it("garde une échelle fixe", () => {
    expect(effectiveZoom(1.5, 800, 400)).toBe(1.5);
  });
  it("ajuste à la largeur sans plafond", () => {
    expect(effectiveZoom("width", 400, 1000)).toBe(2.5);
    expect(effectiveZoom("width", 800, 400)).toBe(0.5);
  });
  it("le zoom automatique ajuste à la largeur mais ne dépasse pas 125 %", () => {
    expect(effectiveZoom("auto", 800, 400)).toBe(0.5);
    expect(effectiveZoom("auto", 400, 1000)).toBe(AUTO_ZOOM_MAX);
    expect(effectiveZoom("auto", 400, 500)).toBe(1.25);
  });
  it("ne descend pas sous 10 % quand la place manque", () => {
    expect(effectiveZoom("width", 800, 10)).toBe(MIN_FIT_ZOOM);
    expect(effectiveZoom("auto", 800, 0)).toBe(MIN_FIT_ZOOM);
  });
});

describe("steppedZoom", () => {
  it("monte à l'échelle proposée au-dessus, même depuis une échelle intermédiaire", () => {
    expect(steppedZoom(1, 1)).toBe(1.25);
    expect(steppedZoom(0.85, 1)).toBe(1);
    expect(steppedZoom(0.3, 1)).toBe(0.5);
  });
  it("descend à l'échelle proposée en dessous", () => {
    expect(steppedZoom(1, -1)).toBe(0.75);
    expect(steppedZoom(1.1, -1)).toBe(1);
    expect(steppedZoom(5, -1)).toBe(2);
  });
  it("s'arrête aux bornes", () => {
    expect(steppedZoom(2, 1)).toBe(2);
    expect(steppedZoom(0.5, -1)).toBe(0.5);
    expect(ZOOM_STEPS[0]).toBe(MIN_ZOOM);
    expect(ZOOM_STEPS.at(-1)).toBe(MAX_ZOOM);
  });
  it("une échelle d'un cheveu de différence est la même", () => {
    expect(steppedZoom(1.0004, 1)).toBe(1.25);
    expect(steppedZoom(0.9996, -1)).toBe(0.75);
  });
});

describe("shownPage", () => {
  const places = [
    { top: 0, height: 100 },
    { top: 108, height: 100 },
    { top: 216, height: 100 },
  ];
  it("rend la page la plus visible", () => {
    expect(shownPage(places, 0, 150)).toBe(1);
    expect(shownPage(places, 90, 150)).toBe(2);
    expect(shownPage(places, 200, 150)).toBe(3);
  });
  it("rend la première de deux pages également visibles", () => {
    expect(shownPage(places, 54, 100)).toBe(1);
  });
  it("rend la dernière quand on est tout en bas, et la première sans page", () => {
    expect(shownPage(places, 1000, 150)).toBe(3);
    expect(shownPage([], 0, 150)).toBe(1);
  });
});

describe("typedPage", () => {
  it("lit un entier et le ramène entre 1 et le nombre de pages", () => {
    expect(typedPage("2", 3)).toBe(2);
    expect(typedPage(" 3 ", 3)).toBe(3);
    expect(typedPage("0", 3)).toBe(1);
    expect(typedPage("99", 3)).toBe(3);
  });
  it("refuse ce qui n'est pas un entier", () => {
    expect(typedPage("", 3)).toBeNull();
    expect(typedPage("a", 3)).toBeNull();
    expect(typedPage("2x", 3)).toBeNull();
    expect(typedPage("-1", 3)).toBeNull();
    expect(typedPage("1.5", 3)).toBeNull();
  });
});

describe("pixelRatio", () => {
  it("garde le rapport de l'écran quand la page tient", () => {
    expect(pixelRatio(2, 800, 1000)).toBe(2);
  });
  it("le réduit pour que la surface reste sous la limite", () => {
    const ratio = pixelRatio(2, 4000, 4000);
    expect(ratio).toBeCloseTo(1, 5);
    expect(4000 * ratio * 4000 * ratio).toBeLessThanOrEqual(MAX_CANVAS_PIXELS + 1);
  });
});
