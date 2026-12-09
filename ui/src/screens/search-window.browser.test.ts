import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ContentTypeItem, MeaningSearchItem, SearchResultItem } from "../bridge";
import { detailText } from "../bridge/error-message";
import { createLayout, type Layout } from "./layout";
import { connectSearchWindow, renderSearchWindow, type SearchWindowActions } from "./search-window";

function found(
  path: string,
  title: string,
  contentType: ContentTypeItem = "note",
  preview = "",
): SearchResultItem {
  return {
    ...{ path, title, folder: "", contentType, container: null },
    ...{ containerTitle: null, node: null, modified: 1, preview, inAnnotation: null },
    excerpt: [{ text: title, matched: false }],
  };
}

const used = (...results: SearchResultItem[]): MeaningSearchItem => ({
  results,
  meaning: { kind: "used" },
});

let layout: Layout;
let log: string[];
let actions: SearchWindowActions;

beforeEach(() => {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  layout = createLayout(root);
  layout.mainArea.hidden = false;
  log = [];
  actions = {
    open: (path) => void log.push(`ouvrir ${path}`),
    openCard: (card, placement) =>
      void log.push(`CRM ${card.crm} ${card.kind} ${card.name} ${placement}`),
    place: (path, placement) => void log.push(`placer ${path} ${placement}`),
    closeNote: (path) => void log.push(`fermer ${path}`),
    closeSearch: () => void log.push("fermer la recherche"),
    openIndexSettings: () => void log.push("réglages Index"),
  };
});

// Le clic en dehors s'écoute sur le document, qui survit à chaque test : une fenêtre fermée l'ignore.
afterEach(() => layout.searchWindow.close());

const draw = (search: Parameters<typeof renderSearchWindow>[2]) =>
  renderSearchWindow(layout, "Notes", search, actions);

const titles = (container: Element) =>
  [...container.querySelectorAll(".note-title")].map((title) => title.textContent);
const sectionTitles = () =>
  [...layout.searchList.querySelectorAll(".search-section-title")].map(
    (title) => title.textContent,
  );
const chips = () =>
  [...layout.searchFilters.querySelectorAll(".search-chip")].map((chip) => chip.textContent);
const chosenTitle = () => layout.searchList.querySelector(".selected .note-title")?.textContent;

describe("fenêtre de recherche : une liste en deux sections", () => {
  it("reste fermée sans recherche, avec son fond caché", () => {
    draw(null);
    expect(layout.searchWindow.open).toBe(false);
    expect(layout.searchBackdrop.hidden).toBe(true);
  });

  it("s'ouvre avec la recherche, montre le fond assombri, et dit qu'elle est en cours dans les deux sections", () => {
    draw({ query: "pain", results: null });
    expect(layout.searchWindow.open).toBe(true);
    expect(layout.searchBackdrop.hidden).toBe(false);
    expect(sectionTitles()).toEqual(["Contient « pain »", "Proche par le sens"]);
    expect(layout.searchList.querySelectorAll(".search-message")).toHaveLength(2);
    expect(layout.searchList.textContent).toContain("Recherche…");
  });

  it("n'a plus de colonnes ni de titres « Recherche match » et « Recherche idées »", () => {
    draw({ query: "pain", results: [found("a.md", "Mots")], ideas: used() });
    expect(layout.searchWindow.querySelector(".search-column")).toBeNull();
    expect(layout.searchWindow.textContent).not.toContain("Recherche match");
    expect(layout.searchWindow.textContent).not.toContain("Recherche idées");
  });

  it("met les résultats des mots d'abord, puis ceux du sens sans les doublons, avec leurs nombres", () => {
    draw({
      query: "pain",
      results: [found("a.md", "Mots"), found("b.md", "Les deux")],
      ideas: used(found("b.md", "Les deux"), found("c.md", "Sens"), found("d.md", "Idée")),
    });
    expect(sectionTitles()).toEqual(["Contient « pain »2", "Proche par le sens2 de plus"]);
    expect(titles(layout.searchList)).toEqual(["Mots", "Les deux", "Sens", "Idée"]);
    const words = layout.searchList.querySelector(".search-words") as Element;
    expect(titles(words)).toEqual(["Mots", "Les deux"]);
    expect(words.querySelectorAll(".search-also")).toHaveLength(1);
    expect(words.querySelectorAll(".search-also")[0]?.parentElement?.textContent).toContain(
      "Les deux",
    );
  });

  it("dit qu'aucune note ne contient les mots, et que rien n'est proche par le sens, sans « 0 de plus »", () => {
    draw({ query: "pain", results: [], ideas: used() });
    expect(
      [...layout.searchList.querySelectorAll(".search-message")].map((m) => m.textContent),
    ).toEqual(["Aucune note trouvée", "Rien de proche par le sens"]);
    expect(sectionTitles()).toEqual(["Contient « pain »0", "Proche par le sens"]);
  });

  it("dit aussi que rien n'est proche quand le sens ne propose que ce que les mots ont trouvé", () => {
    draw({ query: "pain", results: [found("a.md", "Mots")], ideas: used(found("a.md", "Mots")) });
    expect(layout.searchList.querySelector(".search-nothing-close")?.textContent).toBe(
      "Rien de proche par le sens",
    );
  });

  it("dit que la liste est coupée quand une section atteint le plafond de 100 résultats, et seulement alors", () => {
    const many = (count: number, prefix: string) =>
      Array.from({ length: count }, (_, index) =>
        found(`${prefix}${index}.md`, `${prefix}${index}`),
      );
    draw({ query: "pain", results: many(99, "w"), ideas: used(...many(99, "m")) });
    expect(layout.searchList.querySelector(".search-cap")).toBeNull();
    draw({ query: "pain", results: many(100, "w"), ideas: used(found("c.md", "Sens")) });
    const caps = [...layout.searchList.querySelectorAll(".search-cap")];
    expect(caps.map((cap) => cap.textContent)).toEqual([
      "100 premiers résultats : précisez la recherche",
    ]);
    expect(caps[0]?.closest(".search-words")).not.toBeNull();
    draw({ query: "pain", results: [], ideas: used(...many(100, "m")) });
    const meaningCaps = layout.searchList.querySelectorAll(".search-meaning .search-cap");
    expect(meaningCaps).toHaveLength(1);
    expect(layout.searchList.querySelectorAll(".search-words .search-cap")).toHaveLength(0);
    // Tout ce que le sens propose est déjà dans les mots : rien de visible n'a été coupé, la section ne le dit pas.
    draw({ query: "pain", results: many(100, "m"), ideas: used(...many(100, "m")) });
    expect(layout.searchList.querySelectorAll(".search-meaning .search-cap")).toHaveLength(0);
  });

  it("ouvre une note au clic, dans l'une ou l'autre section", () => {
    draw({ query: "pain", results: [found("a.md", "A")], ideas: used(found("b.md", "B")) });
    for (const button of layout.searchList.querySelectorAll<HTMLElement>(".search-result"))
      button.click();
    expect(log).toEqual(["ouvrir a.md", "ouvrir b.md"]);
  });

  it("garde la fenêtre ouverte et ne rend pas le focus au champ qui l'avait déjà", () => {
    layout.searchField.focus();
    draw({ query: "pain", results: null });
    expect(document.activeElement).toBe(layout.searchField);
    draw({ query: "pain", results: [], ideas: used() });
    expect(layout.searchWindow.open).toBe(true);
    expect(document.activeElement).toBe(layout.searchField);
  });

  it("se pose sous le champ de recherche, et descend jusqu'en bas de l'écran en laissant une marge", () => {
    draw({ query: "pain", results: null });
    const field = layout.searchField.getBoundingClientRect();
    expect(layout.searchWindow.style.top).toBe(`${field.bottom + 24}px`);
    const height = layout.searchWindow.style.height;
    expect(height).toContain("100vh");
    expect(height).toContain(`${field.bottom + 24 + 24}px`);
  });

  it("se ferme et se vide quand la recherche s'arrête", () => {
    draw({ query: "pain", results: [found("a.md", "A")], ideas: used(found("b.md", "B")) });
    draw(null);
    expect(layout.searchWindow.open).toBe(false);
    expect(layout.searchBackdrop.hidden).toBe(true);
    for (const part of [layout.searchList, layout.searchFilters, layout.searchPreview])
      expect(part.childElementCount).toBe(0);
  });

  it("dit le calcul du sens sous le titre de la section du sens", () => {
    layout.ideasCompute.textContent = "Calcul du sens : 120 / 411 segments";
    layout.ideasCompute.hidden = false;
    draw({ query: "pain", results: [], ideas: used(found("b.md", "B")) });
    const meaning = layout.searchList.querySelector(".search-meaning") as Element;
    expect(meaning.contains(layout.ideasCompute)).toBe(true);
    expect(meaning.children[1]).toBe(layout.ideasCompute);
  });
});

describe("fenêtre de recherche : filtres par type", () => {
  const results = [
    found("n.md", "Note"),
    found("m.md", "Carte", "mindMap"),
    found("c.canvas", "Toile", "canvas"),
  ];
  const ideas = used(found("m2.md", "Idée de carte", "mindMap"), found("n2.md", "Autre", "note"));

  it("propose Tout puis un filtre par type qui a des résultats, avec son nombre", () => {
    draw({ query: "pain", results, ideas });
    expect(chips()).toEqual(["Tout5", "Canvas1", "Cartes mentales2", "Notes2"]);
    expect(layout.searchFilters.querySelector(".active")?.textContent).toBe("Tout5");
  });

  it("n'en propose aucun sans résultat", () => {
    draw({ query: "pain", results: [], ideas: used() });
    expect(chips()).toEqual([]);
  });

  it("n'affiche que le type choisi, dans les deux sections", () => {
    draw({ query: "pain", results, ideas });
    layout.searchFilters.querySelectorAll<HTMLElement>(".search-chip")[2]?.click();
    expect(titles(layout.searchList)).toEqual(["Carte", "Idée de carte"]);
    expect(layout.searchFilters.querySelector(".active")?.textContent).toBe("Cartes mentales2");
    expect(layout.searchFilters.querySelector(".active")?.getAttribute("aria-pressed")).toBe(
      "true",
    );
    layout.searchFilters.querySelectorAll<HTMLElement>(".search-chip")[0]?.click();
    expect(titles(layout.searchList)).toHaveLength(5);
  });

  it("garde le filtre quand la même recherche reçoit sa réponse, et remet Tout quand on tape autre chose", () => {
    draw({ query: "pain", results, ideas });
    layout.searchFilters.querySelectorAll<HTMLElement>(".search-chip")[3]?.click();
    draw({ query: "pain", results, ideas });
    expect(layout.searchFilters.querySelector(".active")?.textContent).toBe("Notes2");
    draw({ query: "pains", results, ideas });
    expect(layout.searchFilters.querySelector(".active")?.textContent).toBe("Tout5");
  });
});

describe("fenêtre de recherche : résultat choisi et aperçu", () => {
  const search = {
    query: "pain",
    results: [
      found("a.md", "Premier", "note", "Texte A"),
      found("b.md", "Second", "note", "Texte B"),
    ],
    ideas: used(found("c.md", "Proche", "note", "Texte C")),
  };

  it("choisit le premier par défaut et montre son aperçu", () => {
    draw(search);
    expect(chosenTitle()).toBe("Premier");
    expect(layout.searchPreview.querySelector(".search-preview-label")?.textContent).toBe("Aperçu");
    expect(layout.searchPreview.querySelector(".search-preview-title")?.textContent).toBe(
      "Premier",
    );
    expect(layout.searchPreview.querySelector(".search-preview-text")?.textContent).toBe("Texte A");
  });

  it("montre l'annotation trouvée en tête de l'aperçu, sous le titre, puis le texte propre", () => {
    draw({
      query: "délai",
      results: [{ ...found("a.md", "Devis", "note", "Texte A"), inAnnotation: "Délai ?" }],
      ideas: used(),
    });
    const preview = layout.searchPreview;
    expect([...preview.children].map((child) => child.className)).toEqual([
      "search-preview-label",
      "search-preview-title",
      "search-preview-annotation",
      "search-preview-text",
    ]);
    const annotation = preview.querySelector(".search-preview-annotation") as Element;
    expect(annotation.querySelector(".search-in-annotation")?.textContent).toBe(
      "Dans une annotation",
    );
    expect(annotation.querySelector(".search-preview-remark")?.textContent).toBe("Délai ?");
    expect(preview.querySelector(".search-preview-text")?.textContent).toBe("Texte A");
  });

  it("l'aperçu d'un résultat du contenu est le texte propre seul", () => {
    draw(search);
    expect(layout.searchPreview.querySelector(".search-preview-annotation")).toBeNull();
  });

  it("l'annotation disparaît de l'aperçu quand on passe à un résultat du contenu", () => {
    connectSearchWindow(layout, () => {});
    draw({
      query: "délai",
      results: [
        { ...found("a.md", "Devis", "note", "Texte A"), inAnnotation: "Délai ?" },
        found("b.md", "Autre", "note", "Texte B"),
      ],
      ideas: used(),
    });
    layout.searchField.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    expect(layout.searchPreview.querySelector(".search-preview-annotation")).toBeNull();
    expect(layout.searchPreview.querySelector(".search-preview-text")?.textContent).toBe("Texte B");
  });

  it("a un aperçu vide sans résultat", () => {
    draw({ query: "pain", results: [], ideas: used() });
    expect(layout.searchPreview.querySelector(".search-preview-title")).toBeNull();
    expect(layout.searchPreview.querySelector(".search-preview-label")).not.toBeNull();
  });

  it("change de résultat aux flèches du champ, d'une section à l'autre, sans passer les bouts", () => {
    connectSearchWindow(layout, () => {});
    draw(search);
    const press = (key: string) =>
      layout.searchField.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    press("ArrowDown");
    expect(chosenTitle()).toBe("Second");
    expect(layout.searchPreview.querySelector(".search-preview-text")?.textContent).toBe("Texte B");
    press("ArrowDown");
    expect(chosenTitle()).toBe("Proche");
    press("ArrowDown");
    expect(chosenTitle()).toBe("Proche");
    press("ArrowUp");
    press("ArrowUp");
    press("ArrowUp");
    expect(chosenTitle()).toBe("Premier");
  });

  it("garde le résultat choisi quand la même recherche est redessinée", () => {
    connectSearchWindow(layout, () => {});
    draw(search);
    layout.searchField.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    draw(search);
    expect(chosenTitle()).toBe("Second");
    draw({ ...search, query: "pains" });
    expect(chosenTitle()).toBe("Premier");
  });

  it("ouvre le résultat choisi par Entrée, dans un nouvel onglet par Cmd+Entrée", () => {
    connectSearchWindow(layout, () => {});
    draw(search);
    layout.searchField.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    layout.searchField.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    layout.searchField.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(log).toEqual(["ouvrir b.md", "placer b.md newTab"]);
  });

  it("ne réagit pas aux flèches ni à Entrée quand la fenêtre est fermée, ni aux autres touches", () => {
    connectSearchWindow(layout, () => {});
    const keys = ["ArrowDown", "Enter"].map(
      (key) => new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
    for (const key of keys) layout.searchField.dispatchEvent(key);
    expect(keys.map((key) => key.defaultPrevented)).toEqual([false, false]);
    draw(search);
    const other = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });
    layout.searchField.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    expect(log).toEqual([]);
  });

  it("les flèches aussi dans la fenêtre", () => {
    connectSearchWindow(layout, () => {});
    draw(search);
    layout.searchList.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(chosenTitle()).toBe("Second");
  });

  it("dit l'aide au clavier en pied de fenêtre", () => {
    expect(
      [...layout.searchWindow.querySelectorAll(".search-help span")].map((s) => s.textContent),
    ).toEqual(["↑↓ choisir", "↩ ouvrir", "⌘↩ ouvrir dans un nouvel onglet"]);
  });
});

describe("fenêtre de recherche : quand le sens manque", () => {
  const missing: MeaningSearchItem = {
    results: [],
    meaning: {
      kind: "modelMissing",
      model: "e5-small",
      text: detailText("Le modèle n'est pas là."),
    },
  };

  it("le dit en une ligne qui renvoie aux réglages, la section des mots répond", () => {
    draw({ query: "pain", results: [found("a.md", "Mots")], ideas: missing });
    expect(titles(layout.searchList)).toEqual(["Mots"]);
    const meaning = layout.searchList.querySelector(".search-meaning") as Element;
    expect(meaning.textContent).not.toContain("Aucune note trouvée");
    const button = meaning.querySelector<HTMLButtonElement>("button");
    expect(button?.textContent).toBe("Recherche par le sens indisponible — télécharger le modèle");
    button?.click();
    expect(log).toEqual(["réglages Index"]);
  });

  it("dit que le calcul n'est pas fini ou qu'il a échoué, sans renvoyer aux réglages", () => {
    const waiting: MeaningSearchItem = {
      results: [],
      meaning: { kind: "notComputed", model: "e5-small", text: detailText("Patientez.") },
    };
    draw({ query: "pain", results: [], ideas: waiting });
    const meaning = () => layout.searchList.querySelector(".search-meaning") as Element;
    expect(meaning().querySelector(".search-notice")?.textContent).toBe("Patientez.");
    expect(meaning().querySelector(".search-notice")?.getAttribute("role")).toBe("note");
    expect(meaning().querySelector("button")).toBeNull();
    const failed: MeaningSearchItem = {
      results: [],
      meaning: { kind: "failed", text: detailText("Raté.") },
    };
    draw({ query: "pain", results: [], ideas: failed });
    expect(meaning().querySelector(".search-notice")?.textContent).toBe("Raté.");
    expect(meaning().querySelector("button")).toBeNull();
  });
});

describe("fenêtre de recherche : fermeture", () => {
  beforeEach(() => {
    connectSearchWindow(layout, () => log.push("fermer la recherche"));
    draw({ query: "pain", results: [], ideas: used() });
  });

  it("se ferme par la croix", () => {
    layout.searchClose.click();
    expect(log).toEqual(["fermer la recherche"]);
  });

  it("se ferme par Échap dans la fenêtre, pas par une autre touche", () => {
    layout.searchWindow.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(log).toEqual([]);
    layout.searchWindow.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(log).toEqual(["fermer la recherche"]);
  });

  it("se ferme par un clic sur le fond assombri ou en dehors, pas dans la fenêtre ni dans le champ", () => {
    const click = (element: Element) =>
      element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    click(layout.searchList);
    click(layout.searchField);
    expect(log).toEqual([]);
    click(layout.searchBackdrop);
    click(layout.mainArea);
    expect(log).toEqual(["fermer la recherche", "fermer la recherche"]);
  });

  it("ne se ferme pas par un clic dans un menu contextuel", () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    document.body.append(menu);
    menu.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(log).toEqual([]);
  });

  it("ne fait rien d'un clic en dehors quand elle est fermée", () => {
    draw(null);
    layout.mainArea.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(log).toEqual([]);
  });
});
