import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage, useCatalog } from "../../i18n";
import "../../theme.css";
import { createViewControls, type ViewControls, type ViewControlsOptions } from "./view-controls";

let mounted: ViewControls | null = null;

function mount(over: Partial<ViewControlsOptions> = {}) {
  const calls: string[] = [];
  const host = document.createElement("div");
  host.style.cssText = "position: relative; width: 600px; height: 300px";
  document.body.append(host);
  mounted = createViewControls({
    zoomOut: () => calls.push("zoomOut"),
    zoomIn: () => calls.push("zoomIn"),
    fitAll: () => calls.push("fitAll"),
    exportImage: () => calls.push("exportImage"),
    ...over,
  });
  host.append(mounted.element);
  return { controls: mounted, calls, host };
}

const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".view-controls button")];
const names = () => buttons().map((b) => b.getAttribute("aria-label"));
const button = (name: string) =>
  buttons().find((b) => b.getAttribute("aria-label") === name) as HTMLButtonElement;
const key = (name: string, target: Element) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
  );

beforeEach(() => setLanguage("fr"));
afterEach(() => {
  mounted?.element.parentElement?.remove();
  mounted = null;
  useCatalog();
  setLanguage("fr");
});

describe("barre de contrôles de la vue", () => {
  it("est une barre d'outils horizontale nommée, posée en bas à droite", () => {
    const { host } = mount();
    const bar = mounted?.element as HTMLElement;
    expect(bar.getAttribute("role")).toBe("toolbar");
    expect(bar.getAttribute("aria-orientation")).toBe("horizontal");
    expect(bar.getAttribute("aria-label")).toBe("Contrôles de la vue");
    const box = bar.getBoundingClientRect();
    const area = host.getBoundingClientRect();
    expect(Math.round(area.right - box.right)).toBe(12);
    expect(Math.round(area.bottom - box.bottom)).toBe(12);
  });

  it("montre, dans l'ordre : zoom arrière, niveau, zoom avant, séparateur, tout afficher, image", () => {
    mount();
    const order = [...(mounted?.element.children ?? [])].map(
      (child) => child.getAttribute("aria-label") ?? child.getAttribute("role") ?? child.tagName,
    );
    expect(order).toEqual([
      "Zoom arrière",
      "Niveau de zoom",
      "Zoom avant",
      "separator",
      "Tout afficher",
      "Exporter en image",
    ]);
  });

  it("chaque bouton a une icône, son libellé en infobulle et comme nom", () => {
    mount();
    expect(names()).toEqual(["Zoom arrière", "Zoom avant", "Tout afficher", "Exporter en image"]);
    for (const b of buttons()) {
      expect(b.title).toBe(b.getAttribute("aria-label"));
      expect(b.querySelector("svg.canvas-icon")).not.toBeNull();
      expect(b.getBoundingClientRect().width).toBe(34);
    }
  });

  it("les boutons lancent chacun leur action, une fois par clic", () => {
    const { calls } = mount();
    for (const name of names()) button(name ?? "").click();
    expect(calls).toEqual(["zoomOut", "zoomIn", "fitAll", "exportImage"]);
  });

  it("montre le niveau de zoom en pourcentage, mis à jour à chaque changement, 100 % = échelle 1", () => {
    const { controls } = mount();
    // L'espace avant « % » est insécable (« _ » ici) ; sa forme (U+00A0 ou U+202F) dépend du moteur.
    const level = () =>
      (controls.element.querySelector("output") as HTMLElement).textContent?.replace(/\s/g, "_");
    expect(level()).toBe("100_%");
    controls.zoom(1.25);
    expect(level()).toBe("125_%");
    controls.zoom(0.204);
    expect(level()).toBe("20_%");
    controls.zoom(4);
    expect(level()).toBe("400_%");
  });

  it("le niveau est en lecture seule : ni bouton, ni annonce à chaque zoom", () => {
    mount();
    const level = mounted?.element.querySelector("output") as HTMLElement;
    expect(level.closest("button")).toBeNull();
    expect(level.getAttribute("aria-live")).toBe("off");
    expect(level.title).toBe("Niveau de zoom");
  });

  it("écrit le pourcentage à la manière de la langue de l'interface", () => {
    setLanguage("en");
    const { controls } = mount();
    controls.zoom(1.5);
    expect((controls.element.querySelector("output") as HTMLElement).textContent).toBe("150%");
  });

  it("l'export grisé se dit dans l'infobulle quand la vue le précise, et ne lance rien", () => {
    const { controls, calls } = mount({
      exportDisabledLabel: "Exporter en image (rien à exporter)",
    });
    controls.exportable(false);
    const grey = button("Exporter en image");
    expect(grey.disabled).toBe(true);
    expect(grey.title).toBe("Exporter en image (rien à exporter)");
    grey.click();
    expect(calls).toEqual([]);
    controls.exportable(true);
    expect(grey.disabled).toBe(false);
    expect(grey.title).toBe("Exporter en image");
  });

  it("sans précision, l'export grisé garde son infobulle", () => {
    const { controls } = mount();
    controls.exportable(false);
    expect(button("Exporter en image").title).toBe("Exporter en image");
  });

  it("les boutons propres à la vue viennent après l'export, et l'aide, seule après un second séparateur, en dernier", () => {
    const shown: HTMLElement[] = [];
    mount({
      extras: [
        { icon: "settings", label: "Réglages du canvas", run: (at) => shown.push(at) },
        { icon: "reset-zoom", label: "Rétablir le zoom", run: (at) => shown.push(at) },
      ],
      help: (at) => shown.push(at),
    });
    const order = [...(mounted?.element.children ?? [])].map(
      (child) => child.getAttribute("aria-label") ?? child.getAttribute("role") ?? child.tagName,
    );
    expect(order).toEqual([
      "Zoom arrière",
      "Niveau de zoom",
      "Zoom avant",
      "separator",
      "Tout afficher",
      "Exporter en image",
      "Réglages du canvas",
      "Rétablir le zoom",
      "separator",
      "Aide",
    ]);
    button("Réglages du canvas").click();
    button("Rétablir le zoom").click();
    button("Aide").click();
    expect(shown).toEqual([
      button("Réglages du canvas"),
      button("Rétablir le zoom"),
      button("Aide"),
    ]);
  });

  it("sans aide ni bouton propre, ni second séparateur ni bouton d'aide", () => {
    mount();
    expect(mounted?.element.querySelectorAll('[role="separator"]')).toHaveLength(1);
    expect(names()).not.toContain("Aide");
  });

  it("une aide seule ne laisse qu'un séparateur de plus", () => {
    mount({ help: () => undefined });
    expect(mounted?.element.querySelectorAll('[role="separator"]')).toHaveLength(2);
    expect(names().at(-1)).toBe("Aide");
  });

  it("n'a qu'un bouton dans l'ordre de tabulation ; les flèches passent d'un bouton à l'autre", () => {
    mount();
    expect(buttons().map((b) => b.tabIndex)).toEqual([0, -1, -1, -1]);
    const [out, zoomIn, fit, image] = buttons() as [
      HTMLButtonElement,
      HTMLButtonElement,
      HTMLButtonElement,
      HTMLButtonElement,
    ];
    out.focus();
    key("ArrowRight", out);
    expect(document.activeElement).toBe(zoomIn);
    expect(buttons().map((b) => b.tabIndex)).toEqual([-1, 0, -1, -1]);
    key("ArrowRight", zoomIn);
    key("ArrowRight", fit);
    expect(document.activeElement).toBe(image);
    key("ArrowRight", image);
    expect(document.activeElement).toBe(out);
    key("ArrowLeft", out);
    expect(document.activeElement).toBe(image);
    key("ArrowLeft", image);
    expect(document.activeElement).toBe(fit);
    key("Home", fit);
    expect(document.activeElement).toBe(out);
    key("End", out);
    expect(document.activeElement).toBe(image);
  });

  it("une flèche saute le bouton grisé", () => {
    const { controls } = mount({ help: () => undefined });
    controls.exportable(false);
    const fit = button("Tout afficher");
    fit.focus();
    key("ArrowRight", fit);
    expect(document.activeElement).toBe(button("Aide"));
    key("ArrowLeft", button("Aide"));
    expect(document.activeElement).toBe(fit);
  });

  it("le bouton grisé qui était l'entrée de la tabulation la laisse au premier bouton actif", () => {
    const { controls } = mount();
    const image = button("Exporter en image");
    image.focus();
    expect(image.tabIndex).toBe(0);
    controls.exportable(false);
    expect(buttons().map((b) => b.tabIndex)).toEqual([0, -1, -1, -1]);
  });

  it("une autre touche ne bouge pas le focus", () => {
    mount();
    const out = button("Zoom arrière");
    out.focus();
    key("a", out);
    expect(document.activeElement).toBe(out);
  });

  it("un appui sur un bouton ne remonte pas à la vue (ni glissement, ni geste)", () => {
    const { host } = mount();
    const seen = vi.fn();
    host.addEventListener("pointerdown", seen);
    host.addEventListener("click", seen);
    button("Zoom avant").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    button("Zoom avant").click();
    expect(seen).not.toHaveBeenCalled();
  });

  it("lit ses textes dans le catalogue, langue par langue", () => {
    useCatalog({
      ...Object.fromEntries(
        Object.entries(
          import.meta.glob<string>("@locales/fr/*.ftl", {
            query: "?raw",
            import: "default",
            eager: true,
          }),
        ),
      ),
      "/locales/en/commun.ftl": [
        "commun-zoom-arriere = Zoom Out",
        "commun-controles-de-la-vue = View Controls",
      ].join("\n"),
    });
    setLanguage("en");
    mount();
    expect(mounted?.element.getAttribute("aria-label")).toBe("View Controls");
    expect(names()[0]).toBe("Zoom Out");
    expect(names()[1]).toBe("Zoom avant");
  });
});
