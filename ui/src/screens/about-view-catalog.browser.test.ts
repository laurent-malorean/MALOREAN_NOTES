import { afterEach, describe, expect, it } from "vitest";
import packageInfo from "../../package.json";
import { setLanguage, useCatalog } from "../i18n";
import { openAbout } from "./about-view";
import { createLayout } from "./layout";
import { connectPanelEdges } from "../components/assembled/panel-edges";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function about(): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  openAbout(dialog, () => undefined);
  return dialog;
}

function welcomeAndSearch(): string[] {
  const root = document.createElement("div");
  createLayout(root);
  const text = (selector: string) => root.querySelector(selector)?.textContent ?? "";
  return [
    text(".welcome p"),
    text(".welcome button"),
    root.querySelector(".search-preview")?.getAttribute("aria-label") ?? "",
    root.querySelector(".note-order")?.firstChild?.textContent ?? "",
  ];
}

function sidePanel(): string[] {
  const layout = createLayout(document.createElement("div"));
  return [
    `${layout.workspaceSwitcher.title} ${layout.workspaceSwitcher.dataset.shortcut ?? ""}`,
    layout.recentButton.textContent ?? "",
    layout.settingsButton.querySelector(".side-entry-name")?.textContent ?? "",
    `${layout.settingsButton.title} ${layout.settingsButton.dataset.shortcut ?? ""}`,
    layout.settings.getAttribute("aria-label") ?? "",
  ];
}

function edges(): string[] {
  const layout = createLayout(document.createElement("div"));
  const storage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  connectPanelEdges(layout.mainArea, storage);
  return [...layout.mainArea.querySelectorAll(".panel-edge")].map(
    (edge) => `${edge.getAttribute("aria-label")} | ${edge.getAttribute("title")}`,
  );
}

describe("la fenêtre lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const dialog = about();
    expect(dialog.getAttribute("aria-label")).toBe("À propos de MALOREAN Notes");
    expect(dialog.querySelector(".about-version")?.textContent).toBe(
      `Version ${packageInfo.version}`,
    );
    expect(dialog.querySelector(".about-author")?.textContent).toBe(
      "Réalisée par Laurent Deséchalliers",
    );
    expect(dialog.querySelector("button")?.textContent).toBe("OK");
    expect(welcomeAndSearch()).toEqual([
      "Vos notes sont de simples fichiers Markdown, dans le dossier de votre choix.",
      "Choisir un dossier de notes",
      "Aperçu",
      "Trier par ",
    ]);
    expect(sidePanel()).toEqual([
      "Changer d'espace de travail ⇧⌘E",
      "Récentes",
      "Réglages",
      "Réglages ⌘,",
      "Réglages",
    ]);
    const help = "Tirer pour changer la largeur ; double-clic : largeur par défaut";
    expect(edges()).toEqual([
      `Largeur des dossiers | ${help}`,
      `Largeur de la liste des notes | ${help}`,
      `Largeur de la colonne Claude Code | ${help}`,
      `Largeur de la colonne Codex | ${help}`,
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/fenetre.ftl": [
        "fenetre-version = Version { $version } (English)",
        "fenetre-largeur-dossiers = Folders width",
        "fenetre-accueil-choisir = Choose a notes folder",
      ].join("\n"),
      "/locales/en/commun.ftl": "commun-reglages = Settings",
      "/locales/en/recherche.ftl": 'recherche-apercu = "Preview" <beta> & co',
    });
    setLanguage("en");
    expect(about().querySelector(".about-version")?.textContent).toBe(
      `Version ${packageInfo.version} (English)`,
    );
    expect(about().querySelector(".about-author")?.textContent).toBe(
      "Réalisée par Laurent Deséchalliers",
    );
    const [, welcome, ideas] = welcomeAndSearch();
    expect(welcome).toBe("Choose a notes folder");
    // Les signes du HTML d'un texte traduit restent du texte.
    expect(ideas).toBe('"Preview" <beta> & co');
    const panel = sidePanel();
    expect(panel[1]).toBe("Récentes");
    expect(panel[3]).toBe("Settings ⌘,");
    expect(panel[0]).toBe("Changer d'espace de travail ⇧⌘E");
    expect(edges()[0]).toMatch(/^Folders width \| Tirer pour changer/);
  });
});
