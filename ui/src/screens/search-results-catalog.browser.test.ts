import { afterEach, describe, expect, it } from "vitest";
import type { SearchResultItem } from "../bridge";
import { setLanguage, useCatalog } from "../i18n";
import { renderSearchResults } from "./search-results";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ACTIONS = {
  open: () => undefined,
  closeNote: () => undefined,
  pin: () => undefined,
  unpin: () => undefined,
  trash: () => undefined,
  place: () => undefined,
  selectTag: () => undefined,
  exportNote: () => undefined,
  printNote: () => undefined,
  copyNote: () => undefined,
  copyMarkdown: () => undefined,
  showHistory: () => undefined,
};

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function found(contentType: SearchResultItem["contentType"], title: string): SearchResultItem {
  return {
    path: `${title}.md`,
    title,
    folder: "",
    contentType,
    containerTitle: null,
    excerpt: [],
  } as unknown as SearchResultItem;
}

function show(results: SearchResultItem[] | null): HTMLElement {
  const container = document.createElement("div");
  document.body.replaceChildren(container);
  renderSearchResults(container, "Notes", results, null, ACTIONS);
  return container;
}

describe("la recherche lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(show(null).textContent).toBe("Recherche…");
    expect(show([]).textContent).toBe("Aucune note trouvée");
    const titles = [...show([found("canvas", "a"), found("note", "b")]).querySelectorAll("h3, h2")];
    expect(titles.map((title) => title.textContent)).toEqual(["Canvas (1)", "Notes (1)"]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/recherche.ftl": [
        "recherche-en-cours = Searching…",
        "recherche-section-notes = Notes (en)",
        "recherche-section-titre = { $titre } – { $nombre }",
      ].join("\n"),
    });
    setLanguage("en");
    expect(show(null).textContent).toBe("Searching…");
    expect(show([]).textContent).toBe("Aucune note trouvée");
    const titles = [...show([found("canvas", "a"), found("note", "b")]).querySelectorAll("h3, h2")];
    expect(titles.map((title) => title.textContent)).toEqual(["Canvas – 1", "Notes (en) – 1"]);
  });
});
