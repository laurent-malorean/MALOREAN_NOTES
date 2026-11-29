import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { noteMenu } from "../screens/note-menu";
import { menuBar } from "./app-menu";
import { COMMANDS, matchingCommands, PALETTE } from "./commands";
import { contentTypeLabel, placeLabel } from "./content-type";
import { NEW_CONTENT_MENU } from "./new-content-menu";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit à quelques textes de ces modules. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": [
      "commun-defaire = Undo",
      "commun-type-note = Note",
      "commun-type-cahier-de-recherche = Research notebook",
      "commun-type-agenda-12 = Agenda 12",
      "\n",
      "commun-nouvelle-note = New note",
      "commun-nom-application = MALOREAN Notes",
    ].join("\n"),
    "/locales/en/commandes.ftl": ["commandes-palette-de-commandes = Command palette"].join("\n"),
    "/locales/en/menus.ftl": [
      "menus-fichier = File",
      "menus-quitter = Quit { $nom }",
      "menus-note-ouvrir-a-gauche = Open on the left",
      "menus-type-entree = Entry",
      "menus-type-et-conteneur = { $type } - { $conteneur }",
    ].join("\n"),
  };
}

describe("les commandes, les menus et les types de contenu lisent le catalogue", () => {
  it("disent le français du catalogue, mot pour mot", () => {
    expect(COMMANDS[2]?.label).toBe("Nouvelle note");
    expect(PALETTE.label).toBe("Palette de commandes");
    const bar = menuBar(true);
    expect(bar[0]?.title).toBe("MALOREAN Notes");
    expect(bar[1]?.title).toBe("Fichier");
    expect(bar[0]?.entries.at(-1)).toMatchObject({ item: "quit", label: "Quitter MALOREAN Notes" });
    expect(NEW_CONTENT_MENU.map((item) => item.label)).toContain("Cahier de recherche");
    expect(noteMenu({ place: () => {}, close: () => {} })[1]?.label).toBe("Ouvrir à gauche");
    expect(placeLabel("entry", "Levures")).toBe("Entrée · Levures");
  });

  it("suivent la langue de l'interface, et gardent le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    expect(COMMANDS[2]?.label).toBe("New note");
    expect(PALETTE.label).toBe("Command palette");
    expect(matchingCommands("new note").map((command) => command.label)).toContain("New note");
    const bar = menuBar(true);
    expect(bar[1]?.title).toBe("File");
    expect(bar[0]?.entries.at(-1)).toMatchObject({ item: "quit", label: "Quit MALOREAN Notes" });
    const edit = bar[2]?.entries[0];
    expect(edit).toMatchObject({ item: "undo", label: "Undo" });
    // Pas encore traduit : le français prend le relais.
    expect(bar[2]?.title).toBe("Édition");
    expect(NEW_CONTENT_MENU.map((item) => item.label)).toEqual([
      "Note",
      "Note depuis un modèle",
      "Research notebook",
      "Carte mentale",
      "Canvas",
      "CRM",
      "Agenda 12",
    ]);
    expect(noteMenu({ place: () => {}, close: () => {} })[1]?.label).toBe("Open on the left");
    expect(contentTypeLabel("entry")).toBe("Entry");
    expect(placeLabel("entry", "Levures")).toBe("Entry - Levures");
    expect(placeLabel("entry", null)).toBe("Entry");
  });
});
