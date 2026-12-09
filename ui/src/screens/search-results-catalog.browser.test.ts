import { afterEach, describe, expect, it } from "vitest";
import type { MeaningSearchItem, SearchResultItem } from "../bridge";
import { setLanguage, useCatalog } from "../i18n";
import { createLayout, type Layout } from "./layout";
import { renderSearchWindow, type SearchWindowActions } from "./search-window";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ACTIONS: SearchWindowActions = {
  open: () => undefined,
  openCard: () => undefined,
  place: () => undefined,
  closeNote: () => undefined,
  closeSearch: () => undefined,
  openIndexSettings: () => undefined,
};

afterEach(() => {
  useCatalog();
  setLanguage("fr");
  document.body.replaceChildren();
});

function found(contentType: SearchResultItem["contentType"], title: string): SearchResultItem {
  return {
    ...{ path: `${title}.md`, title, folder: "", contentType, container: null },
    ...{ containerTitle: null, node: null, modified: 1, preview: "", inAnnotation: null },
    excerpt: [{ text: "extrait", matched: false }],
  };
}

const used = (...results: SearchResultItem[]): MeaningSearchItem => ({
  results,
  meaning: { kind: "used" },
});

function show(results: SearchResultItem[] | null, ideas?: MeaningSearchItem): Layout {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const layout = createLayout(root);
  renderSearchWindow(layout, "Notes", { query: "pain", results, ideas }, ACTIONS);
  return layout;
}

const sections = (layout: Layout) =>
  [...layout.searchList.querySelectorAll(".search-section-title")].map(
    (title) => title.textContent,
  );
const chips = (layout: Layout) =>
  [...layout.searchFilters.querySelectorAll(".search-chip")].map((chip) => chip.textContent);

describe("la recherche lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(show(null).searchList.textContent).toContain("Recherche…");
    expect(show([], used()).searchList.textContent).toContain("Aucune note trouvée");
    const layout = show([found("canvas", "a"), found("note", "b")], used(found("note", "c")));
    expect(sections(layout)).toEqual(["Contient « pain »2", "Proche par le sens1 de plus"]);
    expect(chips(layout)).toEqual(["Tout3", "Canvas1", "Notes2"]);
    expect(layout.searchPreview.querySelector("h2")?.textContent).toBe("Aperçu");
    expect(layout.searchWindow.querySelector(".search-quote")?.textContent).toBe("« extrait »");
    const annotated = show([{ ...found("note", "d"), inAnnotation: "Délai ?" }], used());
    expect(annotated.searchList.querySelector(".search-in-annotation")?.textContent).toBe(
      "Dans une annotation",
    );
    expect(annotated.searchPreview.querySelector(".search-in-annotation")?.textContent).toBe(
      "Dans une annotation",
    );
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/recherche.ftl": [
        "recherche-en-cours = Searching…",
        "recherche-filtre-tout = All",
        "recherche-contient = Contains “{ $mots }”",
        "recherche-de-plus = { $nombre } more",
      ].join("\n"),
      "/locales/en/annotations.ftl": "annotations-dans-une-annotation = In an annotation",
    });
    setLanguage("en");
    expect(show(null).searchList.textContent).toContain("Searching…");
    expect(show([], used()).searchList.textContent).toContain("Aucune note trouvée");
    const layout = show([found("note", "b")], used(found("note", "c")));
    expect(sections(layout)).toEqual(["Contains “pain”1", "Proche par le sens1 more"]);
    expect(chips(layout)).toEqual(["All2", "Notes2"]);
    const annotated = show([{ ...found("note", "d"), inAnnotation: "Délai ?" }], used());
    expect(annotated.searchList.querySelector(".search-in-annotation")?.textContent).toBe(
      "In an annotation",
    );
  });
});
