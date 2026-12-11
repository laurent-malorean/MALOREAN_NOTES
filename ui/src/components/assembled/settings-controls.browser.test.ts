import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DEFAULT_SETTINGS, type Settings } from "../../state/settings";
import { openSettings } from "../../screens/settings-view";
import { emphasized } from "../../screens/settings-preview";
import "../../theme.css";
import "../../style.css";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function open(settings: Settings = DEFAULT_SETTINGS) {
  const dialog = document.createElement("dialog");
  dialog.className = "settings";
  document.body.replaceChildren(dialog);
  const changes: Settings[] = [];
  openSettings(dialog, settings, (next) => changes.push(next), [], memoryStorage());
  return { dialog, changes };
}

const group = (dialog: HTMLElement, name: string) =>
  dialog.querySelector<HTMLElement>(`[role=radiogroup][data-field=${name}]`) as HTMLElement;
/** Le rectangle de l'élément que le sélecteur désigne dans `root`. */
function rect(root: ParentNode, selector: string): DOMRect {
  const element = root.querySelector(selector);
  if (!element) throw new Error(`élément introuvable : ${selector}`);
  return element.getBoundingClientRect();
}
const radios = (element: HTMLElement) => [
  ...element.querySelectorAll<HTMLInputElement>("input[type=radio]"),
];

beforeAll(() => page.viewport(1280, 1000));
afterEach(() => document.body.replaceChildren());

describe("boutons segmentés", () => {
  it("montrent l'apparence, la police et la largeur du texte, un bouton par choix, dans l'ordre", () => {
    const { dialog } = open();
    const texts = (name: string) =>
      radios(group(dialog, name)).map((r) => r.parentElement?.textContent);
    expect(texts("appearance")).toEqual(["Clair", "Sombre", "Système"]);
    expect(texts("font")).toEqual(["Avec empattements", "Sans empattements", "Chasse fixe"]);
    expect(texts("textWidth")).toEqual(["Étroite", "Moyenne", "Large", "Très large"]);
    expect(
      dialog.querySelector("select[name=appearance], select[name=font], select[name=textWidth]"),
    ).toBeNull();
  });

  it("marquent le choix en cours, et lui seul", () => {
    const { dialog } = open({ ...DEFAULT_SETTINGS, appearance: "light", textWidth: "wide" });
    expect(radios(group(dialog, "appearance")).map((r) => r.checked)).toEqual([true, false, false]);
    expect(radios(group(dialog, "textWidth")).map((r) => r.checked)).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(radios(group(dialog, "font")).map((r) => r.checked)).toEqual([true, false, false]);
  });

  it("sont un groupe nommé par le réglage, décrit par son aide, dont chaque bouton a le nom du choix", () => {
    const { dialog } = open();
    const font = group(dialog, "font");
    expect(font.id).toBe("setting-font");
    expect(document.getElementById(font.getAttribute("aria-labelledby") ?? "")?.textContent).toBe(
      "Police",
    );
    expect(document.getElementById(font.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Pour le texte des notes.",
    );
    const names = radios(font).map((r) => r.name);
    expect(new Set(names).size).toBe(1);
    expect(names[0]).toMatch(/^font-\d+$/);
    expect(radios(font).map((r) => r.value)).toEqual(["serif", "sans", "mono"]);
    expect(font.closest(".setting")?.className).toBe("setting setting-row");
  });

  it("appliquent le choix dès le clic, une seule fois, avec la même valeur qu'avant", () => {
    const { dialog, changes } = open();
    radios(group(dialog, "appearance"))[0]?.click();
    radios(group(dialog, "font"))[2]?.click();
    radios(group(dialog, "textWidth"))[3]?.click();
    expect(changes).toEqual([
      { ...DEFAULT_SETTINGS, appearance: "light" },
      { ...DEFAULT_SETTINGS, appearance: "light", font: "mono" },
      { ...DEFAULT_SETTINGS, appearance: "light", font: "mono", textWidth: "wider" },
    ]);
    // Le choix déjà pris ne change rien.
    radios(group(dialog, "font"))[2]?.click();
    expect(changes).toHaveLength(3);
  });

  it("se parcourent aux flèches, qui appliquent le choix voisin", async () => {
    const { dialog, changes } = open();
    const [first] = radios(group(dialog, "font"));
    first?.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(changes.at(-1)?.font).toBe("sans");
    await userEvent.keyboard("{ArrowRight}");
    expect(changes.at(-1)?.font).toBe("mono");
  });

  it("sont des segments d'une même rangée, celui du choix marqué", () => {
    const { dialog } = open();
    const font = group(dialog, "font");
    expect(getComputedStyle(font).display).toBe("flex");
    const spans = [...font.querySelectorAll("span")];
    const [serif, sans] = spans.map((span) => getComputedStyle(span));
    expect([serif?.fontWeight, sans?.fontWeight]).toEqual(["600", "400"]);
    expect(serif?.backgroundColor).not.toBe(sans?.backgroundColor);
    // Chaque police se montre dans sa propre police.
    expect(new Set(spans.map((span) => getComputedStyle(span).fontFamily)).size).toBe(3);
  });
});

describe("curseur de la taille du texte", () => {
  const slider = (dialog: HTMLElement) =>
    dialog.querySelector<HTMLInputElement>("input[type=range]") as HTMLInputElement;

  it("a un cran par choix, sur l'indice du choix en cours, avec son nom lu et dit", () => {
    const { dialog } = open({ ...DEFAULT_SETTINGS, textSize: "large" });
    const range = slider(dialog);
    expect([range.min, range.max, range.step, range.value]).toEqual(["0", "3", "1", "2"]);
    expect(range.name).toBe("textSize");
    expect(range.labels?.[0]?.textContent).toBe("Taille du texte");
    expect(range.getAttribute("aria-valuetext")).toBe("Grande");
    const value = dialog.querySelector(".slider-value");
    expect([value?.textContent, value?.getAttribute("aria-hidden")]).toEqual(["Grande", "true"]);
    expect(document.getElementById(range.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Pour le texte des notes.",
    );
    expect(dialog.querySelector("select[name=textSize]")).toBeNull();
  });

  it("applique les quatre valeurs de la taille dans l'ordre, et dit le cran à chaque déplacement", () => {
    const { dialog, changes } = open();
    const range = slider(dialog);
    for (const [index, size, label] of [
      ["0", "small", "Petite"],
      ["3", "larger", "Très grande"],
      ["1", "medium", "Moyenne"],
      ["2", "large", "Grande"],
    ] as const) {
      range.value = index;
      range.dispatchEvent(new Event("input", { bubbles: true }));
      expect(changes.at(-1)?.textSize).toBe(size);
      expect(range.getAttribute("aria-valuetext")).toBe(label);
      expect(dialog.querySelector(".slider-value")?.textContent).toBe(label);
    }
    expect(changes).toHaveLength(4);
  });

  it("se règle aux flèches du clavier, d'un cran à la fois", async () => {
    const { dialog, changes } = open();
    slider(dialog).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(changes.at(-1)?.textSize).toBe("large");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(changes.at(-1)?.textSize).toBe("small");
  });
});

describe("la langue et les autres réglages à liste", () => {
  it("gardent leur liste déroulante, nom et aide à gauche, liste à droite", () => {
    const { dialog } = open();
    dialog.querySelectorAll<HTMLElement>("[role=tab]")[7]?.click();
    const select = dialog.querySelector<HTMLSelectElement>("select[name=claudeChangesAfterWeb]");
    const line = select?.closest<HTMLElement>(".setting-row") as HTMLElement;
    expect(select?.labels?.[0]?.textContent).toContain("Claude doit-il demander");
    expect(getComputedStyle(line).display).toBe("grid");
    expect(rect(line, "select").left).toBeGreaterThan(rect(line, "label").right);
  });
});

describe("aperçu de l'affichage", () => {
  const preview = (dialog: HTMLElement) =>
    dialog.querySelector<HTMLElement>(".settings-preview") as HTMLElement;

  it("est sous les réglages de la catégorie Affichage, avec son titre, un titre de note et une phrase avec un mot en gras", () => {
    const { dialog } = open();
    const panel = dialog.querySelector("#settings-panel-0") as HTMLElement;
    expect(preview(dialog).parentElement).toBe(panel);
    expect(panel.lastElementChild).toBe(preview(dialog));
    expect(dialog.querySelectorAll(".settings-preview")).toHaveLength(1);
    expect(preview(dialog).querySelector("h4")?.textContent).toBe("Aperçu");
    expect(preview(dialog).getAttribute("aria-labelledby")).toBe("settings-preview-title");
    expect(preview(dialog).querySelector(".settings-preview-note-title")?.textContent).toBe(
      "Plan de lancement",
    );
    const text = preview(dialog).querySelector(".settings-preview-note-text");
    expect(text?.textContent).toBe("Objectif : sortir la bêta fermée avant fin janvier.");
    expect(text?.querySelector("strong")?.textContent).toBe("bêta fermée");
  });

  it("prend la police, la taille et la largeur que le thème pose sur la racine", () => {
    const { dialog } = open();
    const text = preview(dialog).querySelector<HTMLElement>(
      ".settings-preview-note-text",
    ) as HTMLElement;
    const root = document.documentElement;
    const read = () => {
      const style = getComputedStyle(text);
      return [style.fontFamily, style.fontSize, style.maxWidth];
    };
    root.dataset.font = "serif";
    root.dataset.textSize = "medium";
    root.dataset.textWidth = "medium";
    const base = read();
    expect(base).toEqual([expect.stringContaining("Georgia"), "18px", "336px"]);
    root.dataset.font = "mono";
    expect(read()[0]).toContain("monospace");
    root.dataset.textSize = "larger";
    expect(read()[1]).toBe("24px");
    root.dataset.textWidth = "wider";
    expect(read()[2]).toBe("560px");
    delete root.dataset.font;
    delete root.dataset.textSize;
    delete root.dataset.textWidth;
  });

  it("n'est que dans la catégorie Affichage", () => {
    const { dialog } = open();
    expect(preview(dialog).closest("[role=tabpanel]")?.id).toBe("settings-panel-0");
  });

  it("met en gras ce qui est entre ** et rien d'autre", () => {
    const nodes = emphasized("a **b** c **d**");
    expect(nodes.map((n) => [n.nodeName, n.textContent])).toEqual([
      ["#text", "a "],
      ["STRONG", "b"],
      ["#text", " c "],
      ["STRONG", "d"],
      ["#text", ""],
    ]);
    expect(emphasized("sans gras").map((n) => n.nodeName)).toEqual(["#text"]);
  });
});

describe("fenêtre et colonne", () => {
  it("est plus large qu'avant (56 rem) et reste dans une fenêtre d'application de 900 px", async () => {
    const { dialog } = open();
    expect(dialog.getBoundingClientRect().width).toBe(896);
    await page.viewport(900, 700);
    const box = dialog.getBoundingClientRect();
    expect(box.width).toBe(846);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(900);
    expect(rect(dialog, ".settings-categories").width).toBe(208);
    expect(rect(dialog, ".settings-panel:not([hidden])").width).toBeGreaterThan(560);
    const close = rect(dialog, ".settings-close");
    expect(close.right).toBeLessThanOrEqual(box.right);
    expect(close.top).toBeGreaterThanOrEqual(box.top);
    await page.viewport(1280, 1000);
  });

  it("met la croix en haut à droite de la fenêtre, avec le titre à gauche", () => {
    const { dialog } = open();
    const box = dialog.getBoundingClientRect();
    const close = rect(dialog, ".settings-close");
    expect(box.right - close.right).toBeLessThan(24);
    expect(close.top - box.top).toBeLessThan(24);
    expect(rect(dialog, "h2").left).toBeLessThan(close.left);
  });
});
