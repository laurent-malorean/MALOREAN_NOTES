import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { DEFAULT_SETTINGS } from "../state/settings";
import { SETTINGS_TABS } from "../state/settings-tabs";
import { journalGroup } from "./journal-setting";
import { openSettings } from "./settings-view";
import { templatesFolderGroup } from "./templates-setting";
import "../theme.css";
import "../style.css";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
  document.body.replaceChildren();
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit : l'écran, ses onglets, deux parties et un réglage. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/reglages.ftl": [
      "reglages-vue-titre = Settings",
      "reglages-vue-fermer = Close",
      "reglages-onglet-affichage = Display",
      "reglages-onglet-ecriture = Writing",
      "reglages-groupe-affichage = Display",
      "reglages-groupe-ecriture = Writing",
      "reglages-groupe-modeles = Templates",
      "reglages-groupe-journal = Journal",
      "reglages-police-etiquette = Font",
      "reglages-police-serif = Serif",
      "reglages-vue-nombre-invalide = A whole number between { $min } and { $max }.",
      "reglages-journal-au-lancement = Create today's note at launch",
      "reglages-modeles-aucun = None",
    ].join("\n"),
  };
}

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  };
}

function open(storage = memoryStorage()) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  const extra = [
    templatesFolderGroup([], null, () => undefined),
    journalGroup([], { folder: "Journal", atLaunch: true }, () => undefined),
  ];
  openSettings(dialog, DEFAULT_SETTINGS, () => undefined, extra, storage);
  return { dialog, storage };
}

const tabNames = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll("[role=tab]")].map((tab) => tab.textContent);

describe("l'écran de réglages lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const { dialog } = open();
    expect(dialog.querySelector("h2")?.textContent).toBe("Réglages");
    expect(dialog.querySelector("button.primary")?.textContent).toBe("Fermer");
    expect(dialog.querySelector("[role=tablist]")?.getAttribute("aria-label")).toBe(
      "Parties des réglages",
    );
    expect(tabNames(dialog)).toEqual([
      "Affichage",
      "Écriture",
      "Claude",
      "Index",
      "Saisie vocale",
      "Favoris",
      "Brancher une IA",
    ]);
  });

  it("suit la langue de l'interface : titre, onglets, réglages, et le français prend le relais", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = open();
    expect(dialog.querySelector("h2")?.textContent).toBe("Settings");
    expect(dialog.querySelector("button.primary")?.textContent).toBe("Close");
    expect(tabNames(dialog).slice(0, 3)).toEqual(["Display", "Writing", "Claude"]);
    // Pas encore traduit : le français prend le relais.
    expect(tabNames(dialog)[3]).toBe("Index");
    expect(dialog.querySelector("#setting-font")?.previousElementSibling?.textContent).toBe("Font");
    expect(dialog.querySelector("#setting-font option")?.textContent).toBe("Serif");
  });

  it("range chaque partie dans son onglet, quelle que soit la langue", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = open();
    const panel = (index: number) =>
      [...dialog.querySelectorAll(`#settings-panel-${index} legend`)].map((l) => l.textContent);
    expect(panel(0)).toEqual(["Display"]);
    expect(panel(1)).toEqual(["Writing", "Templates", "Journal"]);
    expect(dialog.querySelector("#settings-panel-1 .setting-check label")?.textContent).toBe(
      "Create today's note at launch",
    );
    expect(dialog.querySelector("#settings-panel-1 select option")?.textContent).toBe("None");
  });

  it("garde l'identifiant français de l'onglet ouvert, pas son nom traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog, storage } = open();
    dialog.querySelector<HTMLButtonElement>("#settings-tab-0")?.click();
    expect(storage.items.get("malorean.settings-tab")).toBe("Affichage");
    dialog.querySelector<HTMLButtonElement>("#settings-tab-1")?.click();
    expect(storage.items.get("malorean.settings-tab")).toBe("Écriture");
    expect(SETTINGS_TABS.map((tab) => tab.id)).toEqual([
      "Affichage",
      "Écriture",
      "Claude",
      "Index",
      "Saisie vocale",
      "Favoris",
      "Brancher une IA",
    ]);
  });

  it("rouvre l'onglet gardé avant le changement de langue", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = open(memoryStorage({ "malorean.settings-tab": "Écriture" }));
    expect(dialog.querySelector("[aria-selected=true]")?.textContent).toBe("Writing");
  });

  it("dit l'erreur d'un nombre refusé dans la langue", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = open();
    expect(dialog.querySelector(".setting-error")?.textContent).toBe(
      "A whole number between 100 and 100,000.",
    );
  });
});
