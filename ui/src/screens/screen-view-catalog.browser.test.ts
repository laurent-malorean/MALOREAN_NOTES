import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { type Column } from "../state/columns";
import { recentShown, trashShown, workspaceOpened } from "../state/screen";
import { createLayout } from "./layout";
import { renderScreen, type ScreenActions } from "./screen-view";
import { renderTabs } from "./tabs-view";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ignore = new Proxy({}, { get: () => () => undefined }) as ScreenActions;

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const opened = workspaceOpened({ name: "Notes", path: "/n" }, [], []);

function headings(): string[] {
  const view = createLayout(document.createElement("div"));
  renderScreen(view, opened, ignore);
  const workspace = [
    view.workspaceSwitcher.getAttribute("aria-label") ?? "",
    view.listHeading.textContent ?? "",
    [...view.noteOrder.options].map((option) => option.text).join("/"),
  ];
  renderScreen(view, trashShown(opened, { folders: [], notes: [] }), ignore);
  const trash = view.listHeading.textContent ?? "";
  renderScreen(view, recentShown(opened, []), ignore);
  return [...workspace, trash, view.listHeading.textContent ?? ""];
}

function tabButtons(): string[] {
  const column: Column = {
    id: 0,
    tabs: [{ id: 1, note: "a.md", title: "A" }],
    activeTab: 1,
    width: 1,
  };
  const list = document.createElement("div");
  renderTabs(list, column, ignore as unknown as Parameters<typeof renderTabs>[2]);
  return [list.querySelector(".tab-close")?.getAttribute("aria-label") ?? ""];
}

describe("les notes lisent leurs textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(headings()).toEqual([
      "Espace de travail : Notes",
      "Toutes les notes",
      "Date de modification/Titre",
      "Corbeille",
      "Récentes",
    ]);
    expect(tabButtons()).toEqual(["Fermer l'onglet"]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": [
        "commun-corbeille = Trash",
        "commun-fermer-l-onglet = Close the tab",
        "commun-titre = Title",
        "commun-toutes-les-notes = All Notes",
      ].join("\n"),
      "/locales/en/notes.ftl": ["notes-espace = Workspace: { $nom }"].join("\n"),
    });
    setLanguage("en");
    expect(headings()).toEqual([
      "Workspace: Notes",
      "All Notes",
      "Date de modification/Title",
      "Trash",
      "Récentes",
    ]);
    expect(tabButtons()).toEqual(["Close the tab"]);
  });
});
