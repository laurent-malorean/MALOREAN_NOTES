import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../../i18n";
import { tagField } from "./tag-field";
import { renderTagFilter, renderTagsList } from "../../screens/tags-view";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
  document.body.replaceChildren();
});

function field(): HTMLElement {
  const element = tagField({
    tags: ["perso"],
    suggestions: [{ name: "voyage", count: 1 }],
    change: () => undefined,
  });
  document.body.replaceChildren(element);
  const input = element.querySelector<HTMLInputElement>(".tag-input") as HTMLInputElement;
  input.value = "voy";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return element;
}

const SELECTORS = [".tag-remove", ".tag-input", ".tag-add", ".tag-suggestions", ".tag-suggestion"];

function texts(element: HTMLElement): string[] {
  return [
    element.getAttribute("aria-label") ?? "",
    ...SELECTORS.map(
      (selector) => element.querySelector(selector)?.getAttribute("aria-label") ?? "",
    ),
  ];
}

describe("les étiquettes lisent leurs textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(texts(field())).toEqual([
      "Étiquettes",
      "Retirer l'étiquette perso",
      "Ajouter une étiquette",
      "Valider l'étiquette",
      "Étiquettes proposées",
      "voyage, 1 note",
    ]);
    const bar = document.createElement("div");
    renderTagFilter(bar, "perso", () => undefined);
    expect(bar.querySelector("button")?.title).toBe("Retirer le filtre (Échap)");
    const list = document.createElement("div");
    renderTagsList(list, [{ name: "perso", count: 3 }], null, () => undefined);
    expect(list.querySelector(".tags-heading")?.textContent).toBe("Étiquettes");
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": ["commun-etiquettes = Tags"].join("\n"),
      "/locales/en/etiquettes.ftl": [
        "etiquettes-retirer = Remove the tag { $nom }",
        "etiquettes-nombre-notes = { $nombre ->",
        "        [one] { $nombre } note",
        "       *[other] { $nombre } notes (en)",
        "    }",
      ].join("\n"),
    });
    setLanguage("en");
    expect(texts(field())).toEqual([
      "Tags",
      "Remove the tag perso",
      "Ajouter une étiquette",
      "Valider l'étiquette",
      "Étiquettes proposées",
      "voyage, 1 note",
    ]);
    const list = document.createElement("div");
    renderTagsList(list, [{ name: "perso", count: 3 }], null, () => undefined);
    expect(list.querySelector(".tags-heading")?.textContent).toBe("Tags");
  });
});
