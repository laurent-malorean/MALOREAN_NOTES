import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchResultItem } from "../bridge";
import { setLanguage, useCatalog } from "../i18n";
import { resultKey, type Row } from "../state/search-rows";
import { type ResultContext, resultElement, type SearchResultActions } from "./search-results";

const ignore: SearchResultActions = {
  ...{ open: () => {}, openCard: () => {}, place: () => {}, closeNote: () => {} },
};
const context: ResultContext = { workspaceName: "Notes", query: "pain" };

function item(fields: Partial<SearchResultItem>): SearchResultItem {
  return {
    ...{ path: "a.md", title: "Courses", folder: "", contentType: "note", container: null },
    ...{ containerTitle: null, node: null, modified: Date.now(), preview: "", inAnnotation: null },
    excerpt: [{ text: "rien", matched: false }],
    ...fields,
  };
}

const rowOf = (result: SearchResultItem, alsoMeaning = false): Row => ({
  key: resultKey(result),
  result,
  alsoMeaning,
});

function show(
  result: SearchResultItem,
  options: {
    meaning?: boolean;
    chosen?: boolean;
    also?: boolean;
    actions?: SearchResultActions;
  } = {},
): HTMLElement {
  const element = resultElement(
    rowOf(result, options.also),
    context,
    options.meaning ?? false,
    options.chosen ?? false,
    options.actions ?? ignore,
  );
  document.body.replaceChildren(element);
  return element;
}

const text = (element: Element, selector: string) => element.querySelector(selector)?.textContent;
const marks = (element: Element) =>
  [...element.querySelectorAll("mark")].map((mark) => mark.textContent);

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

describe("un résultat de la liste", () => {
  it("montre le titre, le dossier, la date relative et l'extrait", () => {
    const element = show(
      item({
        title: "Lundi",
        folder: "Travail/Réunions",
        modified: Date.now() - 2 * 60_000,
        excerpt: [{ text: "acheter <b>du</b> pain", matched: false }],
      }),
    );
    expect(text(element, ".note-title")).toBe("Lundi");
    expect(text(element, ".search-folder")).toBe("Travail / Réunions");
    expect(text(element, ".search-date")?.replace(/\s/g, " ")).toBe("il y a 2 min");
    expect(text(element, ".search-excerpt")).toBe("acheter <b>du</b> pain");
  });

  it("dit le nom de l'espace de travail pour la racine, et ne dit pas le type d'une note", () => {
    const element = show(item({ folder: "" }));
    expect(text(element, ".search-folder")).toBe("Notes");
    expect(element.querySelector(".search-type")).toBeNull();
  });

  it("surligne les mots cherchés dans le titre et dans l'extrait, et eux seuls", () => {
    const element = show(
      item({ title: "Le Pain frais", excerpt: [{ text: "du pain", matched: true }] }),
    );
    expect(marks(element)).toEqual(["Pain", "du pain"]);
  });

  it("ne surligne rien dans un résultat du sens, dont l'extrait est une citation", () => {
    const element = show(
      item({ title: "Pain", excerpt: [{ text: "Date de sortie", matched: false }] }),
      { meaning: true },
    );
    expect(marks(element)).toEqual([]);
    expect(text(element, ".search-excerpt")).toBe("« Date de sortie »");
    expect(element.querySelector(".search-quote")).not.toBeNull();
  });

  it("n'affiche aucun extrait vide, jamais de guillemets vides, ni pour le sens ni pour les mots", () => {
    for (const blank of ["", "   "]) {
      const meaning = show(item({ excerpt: [{ text: blank, matched: false }] }), {
        meaning: true,
      });
      expect(meaning.querySelector(".search-excerpt")).toBeNull();
      expect(meaning.textContent).not.toContain("«");
      expect(
        show(item({ excerpt: [{ text: blank, matched: false }] })).querySelector(".search-excerpt"),
      ).toBeNull();
    }
    expect(
      show(item({ excerpt: [] }), { meaning: true }).querySelector(".search-excerpt"),
    ).toBeNull();
  });

  it("dit « aussi proche par le sens » quand le sens le trouve aussi", () => {
    expect(text(show(item({}), { also: true }), ".search-also")).toBe("aussi proche par le sens");
    expect(show(item({})).querySelector(".search-also")).toBeNull();
  });

  it("dessine l'icône du type, dans la couleur de son type", () => {
    const element = show(item({ contentType: "canvas" }));
    expect(element.querySelector(".search-icon svg")).not.toBeNull();
    expect(
      (element.querySelector(".search-icon") as HTMLElement).style.getPropertyValue(
        "--type-mark-color",
      ),
    ).toBe("var(--palette-orange)");
  });

  it("dit son type sous le titre pour ce qui n'est pas une note, avec le titre du conteneur", () => {
    const entry = show(
      item({ contentType: "entry", container: "l.md", containerTitle: "Levures" }),
    );
    expect(text(entry, ".search-type")).toBe("Entrée · Levures");
    const node = show(item({ contentType: "node", containerTitle: "Lancement", node: "0.1" }));
    expect(text(node, ".search-type")).toBe("Nœud · Lancement");
    expect(text(show(item({ contentType: "mindMap" })), ".search-type")).toBe("Carte mentale");
  });

  it("marque le résultat choisi", () => {
    const chosen = show(item({}), { chosen: true });
    expect(chosen.classList.contains("selected")).toBe(true);
    expect(chosen.getAttribute("aria-current")).toBe("true");
    const other = show(item({}));
    expect(other.classList.contains("selected")).toBe(false);
    expect(other.hasAttribute("aria-current")).toBe(false);
  });

  it("suit la langue de l'interface pour la citation et la mention du sens", () => {
    useCatalog({
      "/locales/fr/recherche.ftl": [
        "recherche-citation = [{ $texte }]",
        "recherche-aussi-sens = aussi",
      ].join("\n"),
    });
    const element = show(item({}), { meaning: true, also: true });
    expect(text(element, ".search-excerpt")).toBe("[rien]");
    expect(text(element, ".search-also")).toBe("aussi");
  });
});

describe("un résultat trouvé dans une annotation", () => {
  const remark = { inAnnotation: "Délai de livraison ?" };

  it("le dit sur une ligne discrète au-dessus de l'extrait, qui est celui de l'annotation", () => {
    const element = show(
      item({
        ...remark,
        excerpt: [
          { text: "Délai", matched: true },
          { text: " de livraison ?", matched: false },
        ],
      }),
    );
    expect(text(element, ".search-in-annotation")).toBe("Dans une annotation");
    expect(text(element, ".search-excerpt")).toBe("Délai de livraison ?");
    const lines = [...(element.querySelector(".search-text") as Element).children];
    expect(lines.map((one) => one.className)).toEqual([
      "search-head",
      "search-in-annotation",
      "search-excerpt",
    ]);
  });

  it("ne le dit pas pour un résultat du contenu", () => {
    expect(show(item({ inAnnotation: null })).querySelector(".search-in-annotation")).toBeNull();
  });

  it("le dit aussi pour un résultat du sens, sans guillemets de trop sur la ligne", () => {
    const element = show(item(remark), { meaning: true });
    expect(text(element, ".search-in-annotation")).toBe("Dans une annotation");
    expect(text(element, ".search-excerpt")).toBe("« rien »");
  });

  it("garde la pastille « aussi proche par le sens » dans l'en-tête et ajoute la ligne", () => {
    const element = show(item(remark), { also: true });
    expect(text(element.querySelector(".search-head") as Element, ".search-also")).not.toBeNull();
    expect(text(element, ".search-in-annotation")).toBe("Dans une annotation");
  });

  it("dit la ligne même sans extrait", () => {
    const element = show(item({ ...remark, excerpt: [] }));
    expect(text(element, ".search-in-annotation")).toBe("Dans une annotation");
    expect(element.querySelector(".search-excerpt")).toBeNull();
  });

  it("suit la langue de l'interface", () => {
    useCatalog({
      "/locales/fr/annotations.ftl": "annotations-dans-une-annotation = In an annotation",
    });
    expect(text(show(item(remark)), ".search-in-annotation")).toBe("In an annotation");
  });
});

describe("ouvrir un résultat", () => {
  it("ouvre la note sur un clic, avec son nœud, dans un nouvel onglet sur un Cmd+clic", () => {
    const opened: string[] = [];
    const element = show(item({ path: "carte.md", contentType: "node", node: "0.0.1" }), {
      actions: {
        open: (path, at) => opened.push(`ouvrir ${path} ${at}`),
        place: (path, placement) => opened.push(`placer ${path} ${placement}`),
        ...{ openCard: () => {}, closeNote: () => {} },
      },
    });
    element.click();
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
    expect(opened).toEqual(["ouvrir carte.md 0.0.1", "placer carte.md newTab"]);
  });

  it("le clic droit propose le menu d'une note, et rien ne s'ouvre", () => {
    const asked: string[] = [];
    const element = show(item({ path: "courses.md" }), {
      actions: {
        open: (path) => asked.push(`ouvrir ${path}`),
        place: (path, placement) => asked.push(`placer ${path} ${placement}`),
        closeNote: (path) => asked.push(`fermer ${path}`),
        openCard: () => {},
      },
    });
    const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector(".context-menu")?.getAttribute("aria-label")).toBe(
      "Actions de Courses",
    );
    expect(buttons().map((b) => b.textContent)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Fermer",
    ]);
    for (const index of [0, 1, 2, 3]) {
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      buttons()[index]?.click();
    }
    expect(asked).toEqual([
      "placer courses.md newTab",
      "placer courses.md left",
      "placer courses.md right",
      "fermer courses.md",
    ]);
  });

  it("le menu propose « Renommer… » quand la note s'y prête", async () => {
    const started: string[] = [];
    const element = show(item({ path: "courses.md" }), {
      actions: {
        ...ignore,
        renaming: { available: async () => true, start: (path) => started.push(path) },
      },
    });
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    const names = () =>
      [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")].map(
        (b) => b.textContent,
      );
    await vi.waitFor(() => expect(names()).toContain("Renommer…"));
    [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")][4]?.click();
    expect(started).toEqual(["courses.md"]);
  });
});

describe("ouvrir une action, un projet, une personne ou une entreprise trouvés", () => {
  const log: string[] = [];
  const actions: SearchResultActions = {
    open: (path, node) => void log.push(`ouvrir ${path} ${node}`),
    openCard: (card, placement) =>
      void log.push(`CRM ${card.crm} ${card.kind} ${card.name} ${placement}`),
    place: (path, placement) => void log.push(`placer ${path} ${placement}`),
    closeNote: (path) => void log.push(`fermer ${path}`),
  };
  const found = (contentType: SearchResultItem["contentType"], path: string) =>
    show(item({ contentType, path, container: "clients.md" }), { actions });
  const metaClick = (element: HTMLElement) =>
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
  const choose = (element: HTMLElement, label: string) => {
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")]
      .find((button) => button.textContent === label)
      ?.click();
  };

  afterEach(() => void (log.length = 0));

  it("une action s'ouvre dans son CRM, qui la montre, et non comme une note", () => {
    found("crmAction", "clients/actions/2026-11-24-devis.md").click();
    expect(log).toEqual(["CRM clients.md action 2026-11-24-devis undefined"]);
  });

  it("un projet s'ouvre dans son CRM, qui le montre", () => {
    found("crmProject", "clients/projets/refonte.md").click();
    expect(log).toEqual(["CRM clients.md project refonte undefined"]);
  });

  it("une action avec Cmd+clic place son CRM dans un nouvel onglet", () => {
    metaClick(found("crmAction", "clients/actions/devis.md"));
    expect(log).toEqual(["CRM clients.md action devis newTab"]);
  });

  it("le menu d'une action place ou ferme son CRM", () => {
    const element = found("crmAction", "clients/actions/devis.md");
    choose(element, "Ouvrir à gauche");
    choose(element, "Fermer");
    expect(log).toEqual(["CRM clients.md action devis left", "fermer clients.md"]);
  });

  it("une personne et une entreprise s'ouvrent dans leur CRM, qui montre leur fiche, et non comme une note", () => {
    found("crmPerson", "clients/personnes/jean.md").click();
    found("crmCompany", "clients/entreprises/acme.md").click();
    metaClick(found("crmPerson", "clients/personnes/jean.md"));
    expect(log).toEqual([
      "CRM clients.md person jean undefined",
      "CRM clients.md company acme undefined",
      "CRM clients.md person jean newTab",
    ]);
  });

  it("le menu d'une personne place ou ferme son CRM", () => {
    const element = found("crmPerson", "clients/personnes/jean.md");
    choose(element, "Ouvrir à droite");
    choose(element, "Fermer");
    expect(log).toEqual(["CRM clients.md person jean right", "fermer clients.md"]);
  });

  it("une fiche rangée hors du dossier de son CRM s'ouvre comme une note", () => {
    found("crmPerson", "jean.md").click();
    expect(log).toEqual(["ouvrir jean.md null"]);
  });
});
