import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { DEFAULT_SETTINGS } from "../state/settings";
import { SETTINGS_CATEGORIES } from "../state/settings-categories";
import { journalGroup } from "./journal-setting";
import { openSettings } from "./settings-view";
import { loadingTemplatesFolderGroup } from "./templates-setting";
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

/** Le vrai catalogue français, plus un anglais réduit : l'écran, ses catégories, deux parties et un réglage. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": [
      "commun-affichage = Display",
      "commun-reglages = Settings",
      "commun-fermer = Close",
    ].join("\n"),
    "/locales/en/reglages.ftl": [
      "reglages-categorie-ecriture = Writing",
      "reglages-vue-categories = Settings categories",
      "reglages-section-intelligence = Intelligence",
      "reglages-apercu-titre = Preview",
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

async function open(storage = memoryStorage()) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  const extra = [
    loadingTemplatesFolderGroup([], Promise.resolve(null), () => undefined),
    journalGroup([], { folder: "Journal", atLaunch: true }, () => undefined),
  ];
  openSettings(dialog, DEFAULT_SETTINGS, () => undefined, extra, storage);
  await Promise.resolve();
  return { dialog, storage };
}

const names = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll("[role=tab]")].map((tab) => tab.textContent);

describe("l'écran de réglages lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", async () => {
    const { dialog } = await open();
    expect(dialog.querySelector("h2")?.textContent).toBe("Réglages");
    expect(dialog.querySelector(".settings-close")?.getAttribute("aria-label")).toBe("Fermer");
    expect(dialog.querySelector("[role=tablist]")?.getAttribute("aria-label")).toBe(
      "Catégories des réglages",
    );
    expect(dialog.querySelector(".settings-section-title")?.textContent).toBe("Intelligence");
    expect(dialog.querySelector(".settings-preview-label")?.textContent).toBe("Aperçu");
    expect(names(dialog)).toEqual([
      "Affichage",
      "Écriture",
      "Favoris",
      "IN/OUT",
      "Inbox",
      "Saisie vocale",
      "Journal technique",
      "Claude",
      "Codex",
      "Index",
      "Brancher une IA",
    ]);
  });

  it("suit la langue de l'interface : titre, catégories, réglages, et le français prend le relais", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = await open();
    expect(dialog.querySelector("h2")?.textContent).toBe("Settings");
    expect(dialog.querySelector(".settings-close")?.getAttribute("aria-label")).toBe("Close");
    expect(dialog.querySelector("[role=tablist]")?.getAttribute("aria-label")).toBe(
      "Settings categories",
    );
    expect(dialog.querySelector(".settings-preview-label")?.textContent).toBe("Preview");
    expect(names(dialog).slice(0, 2)).toEqual(["Display", "Writing"]);
    // Pas encore traduit : le français prend le relais.
    expect(names(dialog)[9]).toBe("Index");
    expect(dialog.querySelector("#setting-font")?.previousElementSibling?.textContent).toBe("Font");
    expect(dialog.querySelector("#setting-font input + span")?.textContent).toBe("Serif");
  });

  it("range chaque partie dans sa catégorie, quelle que soit la langue", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = await open();
    const panel = (index: number) =>
      [...dialog.querySelectorAll(`#settings-panel-${index} legend`)].map((l) => l.textContent);
    expect(panel(0)).toEqual(["Display"]);
    expect(panel(1)).toEqual(["Writing", "Templates", "Journal"]);
    expect(dialog.querySelector("#settings-panel-1 .setting-check label")?.textContent).toBe(
      "Create today's note at launch",
    );
    expect(dialog.querySelector("#settings-panel-1 select option")?.textContent).toBe("None");
  });

  it("garde l'identifiant français de la catégorie ouverte, pas son nom traduit", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog, storage } = await open();
    dialog.querySelector<HTMLButtonElement>("#settings-tab-0")?.click();
    expect(storage.items.get("malorean.settings-tab")).toBe("Affichage");
    dialog.querySelector<HTMLButtonElement>("#settings-tab-1")?.click();
    expect(storage.items.get("malorean.settings-tab")).toBe("Écriture");
    dialog.querySelector<HTMLButtonElement>("#settings-tab-9")?.click();
    expect(storage.items.get("malorean.settings-tab")).toBe("Index");
    expect(SETTINGS_CATEGORIES.map((category) => category.id)).toEqual([
      "Affichage",
      "Écriture",
      "Favoris",
      "IN/OUT",
      "Inbox",
      "Saisie vocale",
      "Journal technique",
      "Claude",
      "Codex",
      "Index",
      "Brancher une IA",
    ]);
  });

  it("rouvre la catégorie gardée avant le changement de langue", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = await open(memoryStorage({ "malorean.settings-tab": "Écriture" }));
    expect(dialog.querySelector("[aria-selected=true]")?.textContent).toBe("Writing");
  });

  it("dit l'erreur d'un nombre refusé dans la langue", async () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const { dialog } = await open();
    expect(dialog.querySelector(".setting-error")?.textContent).toBe(
      "A whole number between 100 and 100,000.",
    );
  });
});
