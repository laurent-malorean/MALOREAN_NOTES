import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { workspaceScreen } from "../../test-support/app-fixture";
import { connectCommands, type CommandsDeps } from "./commands";

const picker = document.createElement("dialog");
document.body.append(picker);

const deps = {
  backend: { listAllNotes: async () => [], openWebAddress: async () => null },
  screen: { get: () => workspaceScreen() },
  picker,
  columns: { openNote: async () => undefined },
  recent: { paths: () => [] },
  voice: { toggle: () => undefined, escape: () => false, inField: () => false },
  tags: { clear: () => false },
  annotating: { annotate: () => undefined, unavailable: () => null },
  run: () => undefined,
} as unknown as CommandsDeps;
const actions = connectCommands(deps);

afterEach(() => {
  picker.close();
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit aux textes des fenêtres de choix. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": [
      "commun-trier-par = Sort by",
      "commun-trier-la-liste = Sort the list",
      "commun-aucune-note-ne-correspond = No note matches",
      "commun-titre-de-la-note = Note title",
    ].join("\n"),
    "/locales/en/commandes.ftl": [
      "commandes-palette-de-commandes = Command palette",
      "commandes-palette-champ = Command name",
      "commandes-palette-vide = No command matches",
      "commandes-ouvrir-une-note = Open a note",
      "commandes-tri-actuel = current",
      "commandes-nouvel-onglet = New tab",
    ].join("\n"),
  };
}

const field = () => picker.querySelector("input") as HTMLInputElement;
const type = (text: string) => {
  field().value = text;
  field().dispatchEvent(new Event("input"));
};

describe("les fenêtres de choix au clavier lisent leurs textes dans le catalogue", () => {
  it("la palette dit le français du catalogue, mot pour mot", () => {
    actions["command-palette"]();
    expect(picker.getAttribute("aria-label")).toBe("Palette de commandes");
    expect(field().placeholder).toBe("Nom de la commande");
    type("zzz");
    expect(picker.textContent).toContain("Aucune commande ne correspond");
  });

  it("la palette suit la langue de l'interface", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    actions["command-palette"]();
    expect(picker.getAttribute("aria-label")).toBe("Command palette");
    expect(field().placeholder).toBe("Command name");
    expect(picker.querySelector(".picker-option")?.textContent).toContain("Open a note");
    type("zzz");
    expect(picker.textContent).toContain("No command matches");
  });

  it("l'ouverture rapide et le choix du tri suivent la langue, et le tri en cours est marqué", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    actions["quick-open"]();
    await vi.waitFor(() => expect(picker.open).toBe(true));
    expect(picker.getAttribute("aria-label")).toBe("Open a note");
    expect(field().placeholder).toBe("Note title");
    type("zzz");
    expect(picker.textContent).toContain("No note matches");
    picker.close();
    actions["sort-notes"]();
    expect(picker.getAttribute("aria-label")).toBe("Sort the list");
    expect(field().placeholder).toBe("Sort by");
    expect(picker.textContent).toContain("current");
  });

  it("le nouvel onglet demande la note avec son nom du catalogue", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    actions["new-tab"]();
    await vi.waitFor(() => expect(picker.open).toBe(true));
    expect(picker.getAttribute("aria-label")).toBe("New tab");
  });
});
