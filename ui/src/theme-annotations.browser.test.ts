import { afterEach, describe, expect, it } from "vitest";
import "./theme.css";
import "./style.css";

const root = () => getComputedStyle(document.documentElement);

/** Une variable dont la valeur est une couleur, lue telle que le moteur la calcule sur un élément témoin. */
function colorOf(variable: string): string {
  const probe = document.createElement("div");
  probe.style.backgroundColor = `var(${variable})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return color;
}

afterEach(() => document.documentElement.removeAttribute("data-appearance"));

describe("variables du thème pour le panneau des annotations", () => {
  it("donnent les largeurs et la hauteur du panneau", () => {
    expect(root().getPropertyValue("--annotations-panel-min-width").trim()).toBe("220px");
    expect(root().getPropertyValue("--annotations-panel-share").trim()).toBe("30%");
    expect(root().getPropertyValue("--annotations-panel-max-width").trim()).toBe("340px");
    expect(root().getPropertyValue("--annotations-band-max-height").trim()).toBe("40%");
  });

  it("donnent la taille de l'icône de suppression", () => {
    expect(root().getPropertyValue("--annotation-icon-size").trim()).toBe("16px");
  });

  it("donnent un fond de carte au survol et à la mise en évidence, différents du fond de la note", () => {
    for (const name of [
      "--annotation-card-hover-background",
      "--annotation-card-active-background",
    ]) {
      expect(colorOf(name), name).not.toBe("rgba(0, 0, 0, 0)");
      expect(colorOf(name), name).not.toBe(colorOf("--bg"));
    }
  });

  it("changent avec le thème sombre sans être redéfinies", () => {
    const light = {
      hover: colorOf("--annotation-card-hover-background"),
      active: colorOf("--annotation-card-active-background"),
    };
    document.documentElement.setAttribute("data-appearance", "dark");
    expect(colorOf("--annotation-card-hover-background")).not.toBe(light.hover);
    expect(colorOf("--annotation-card-active-background")).not.toBe(light.active);
  });
});

describe("classe lue seulement par les lecteurs d'écran", () => {
  it("cache sans retirer de l'arbre d'accessibilité : un pixel, rogné, hors du flux", () => {
    const element = document.createElement("span");
    element.className = "screen-reader-only";
    element.textContent = "Annotation ajoutée";
    document.body.append(element);
    const style = getComputedStyle(element);
    expect(style.position).toBe("absolute");
    expect(style.width).toBe("1px");
    expect(style.height).toBe("1px");
    expect(style.overflow).toBe("hidden");
    expect(style.whiteSpace).toBe("nowrap");
    expect(style.clipPath).not.toBe("none");
    element.remove();
  });
});
