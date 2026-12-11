import { describe, expect, it } from "vitest";
import { createLayout } from "./layout";
import { outOfTabOrder } from "../../test-support/contract";

describe("mise en page", () => {
  it("chaque bouton de l'accueil, de la barre latérale et de la fenêtre de recherche est atteint par Tab (fiche 0166)", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    createLayout(root);
    expect(root.querySelectorAll("button").length).toBeGreaterThan(0);
    expect(outOfTabOrder(root)).toEqual([]);
  });

  it("montre l'accueil et cache l'espace de travail au départ", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    expect(layout.welcome.hidden).toBe(false);
    expect(layout.mainArea.hidden).toBe(true);
  });

  it("trouve tous les éléments utiles", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    for (const element of [
      layout.workspaceSwitcher,
      layout.listHeading,
      layout.addButton,
      layout.favoritesButton,
      layout.recentButton,
      layout.trashButton,
      layout.foldersList,
      layout.tagsList,
      layout.tagFilter,
      layout.newFolderButton,
      layout.searchField,
      layout.notesList,
      layout.editor,
      layout.focusButton,
      layout.fullScreenButton,
      layout.sidePanelsButton,
      layout.windowBar,
      layout.claudeButton,
      layout.claudeColumn,
      layout.status,
      layout.newContentButton,
      layout.settingsButton,
      layout.columns,
      layout.outline,
    ]) {
      expect(element).toBeInstanceOf(HTMLElement);
    }
    expect(layout.addButton.textContent).toBe("Choisir un dossier de notes");
    expect(layout.workspaceSwitcher.getAttribute("aria-haspopup")).toBe("menu");
    expect(root.querySelectorAll(".workspace-switcher, .workspace-bar")).toHaveLength(1);
    expect(root.textContent).not.toContain("Changer d'espace de travail");
    expect(layout.settings).toBeInstanceOf(HTMLDialogElement);
    expect(layout.picker).toBeInstanceOf(HTMLDialogElement);
    expect(layout.confirmation).toBeInstanceOf(HTMLDialogElement);
    expect(layout.printSheet.className).toBe("print-sheet");
    expect(layout.settings.getAttribute("aria-label")).toBe("Réglages");
    expect(layout.settingsButton.querySelector(".side-entry-name")?.textContent).toBe("Réglages");
    expect(layout.columns.children).toHaveLength(0);
    expect(layout.tagFilter.hidden).toBe(true);
    expect(layout.tagsList.hidden).toBe(true);
    expect(layout.tagsList.getAttribute("aria-label")).toBe("Étiquettes");
    expect(layout.claudeColumn.hidden).toBe(true);
    expect(layout.claudeColumn.getAttribute("aria-label")).toBe("Claude Code");
    expect(layout.claudeButton.getAttribute("aria-pressed")).toBe("false");
  });

  it("range la barre latérale de haut en bas : l'espace de travail, Favoris, Inbox, IN/OUT et Récentes, Dossiers, Étiquettes, le pied", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    expect([...layout.folders.children].map((child) => child.className)).toEqual([
      "side-panel-header",
      "side-shortcuts",
      "side-heading",
      "folders-list",
      "tags-list",
      "side-panel-footer",
    ]);
    expect(layout.workspaceSwitcher.parentElement?.className).toBe("side-panel-header");
    const shortcuts = layout.favoritesButton.parentElement as HTMLElement;
    expect([...shortcuts.children]).toEqual([
      layout.favoritesButton,
      layout.inboxButton,
      layout.inOutButton,
      layout.recentButton,
    ]);
    expect(layout.favoritesButton.textContent).toBe("Favoris");
    expect(layout.inOutButton.textContent).toBe("IN/OUT");
    // Le compteur de l'Inbox, vide et caché tant qu'il n'est pas lu, n'entre pas dans le nom de l'entrée.
    expect(layout.inboxButton.textContent).toBe("Inbox");
    const count = layout.inboxButton.querySelector<HTMLElement>(".inbox-count");
    expect(count?.hidden).toBe(true);
    expect(count?.getAttribute("aria-hidden")).toBe("true");
    expect(layout.inboxButton.title).toBe(
      "Jeter vite un texte, une adresse web, une image ou un PDF",
    );
    expect(layout.inboxButton.querySelector("svg")).not.toBeNull();
    expect(layout.recentButton.textContent).toBe("Récentes");
    expect(layout.foldersFooter.children).toHaveLength(2);
    expect([...layout.foldersFooter.children]).toEqual([layout.trashButton, layout.settingsButton]);
    expect(layout.trashButton.textContent).toBe("Corbeille");
    expect(layout.folders.querySelector(".side-heading-name")?.textContent).toBe("Dossiers");
    expect(layout.folders.querySelector(".side-heading")?.contains(layout.newFolderButton)).toBe(
      true,
    );
  });

  it("donne la même présentation et une icône à chaque entrée de la barre latérale, Favoris, Récentes, Corbeille et Réglages", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    const entries = [
      layout.favoritesButton,
      layout.recentButton,
      layout.trashButton,
      layout.settingsButton,
    ];
    for (const entry of entries) {
      expect(entry.classList.contains("side-entry")).toBe(true);
      expect(entry.firstElementChild?.tagName.toLowerCase()).toBe("svg");
      expect(entry.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
      expect(entry.querySelector(".side-entry-name")).not.toBeNull();
    }
    // Le nom d'aide et le raccourci des trois boutons viennent de leur commande (fiche 0136), jamais d'un texte du catalogue.
    expect(layout.workspaceSwitcher.title).toBe("Changer d'espace de travail");
    expect(layout.workspaceSwitcher.dataset.shortcut).toBe("⇧⌘E");
    expect(layout.settingsButton.title).toBe("Réglages");
    expect(layout.settingsButton.dataset.shortcut).toBe("⌘,");
    // Le bouton « + Nouveau » ouvre un menu : sa bulle nomme les contenus, sans raccourci (⌘N crée une note, il n'ouvre pas le menu).
    expect(layout.newContentButton.textContent?.trim()).toBe("＋ Nouveau");
    expect(layout.newContentButton.getAttribute("aria-label")).toBe("Nouveau contenu");
    expect(layout.newContentButton.title).toBe(
      "Nouveau contenu : note, modèle, cahier, carte mentale, canvas, CRM",
    );
    expect(layout.newContentButton.dataset.shortcut).toBeUndefined();
    expect(root.querySelectorAll("[data-new]")).toHaveLength(0);
    // Le raccourci de « Réglages » est écrit à droite, sans entrer dans son nom : Favoris, Récentes et Corbeille n'en ont pas.
    const shortcut = layout.settingsButton.querySelector(".side-entry-shortcut") as HTMLElement;
    expect(shortcut.textContent).toBe("⌘,");
    expect(shortcut.getAttribute("aria-hidden")).toBe("true");
    expect(layout.settingsButton.querySelector(".side-entry-name")?.textContent).toBe("Réglages");
    for (const entry of [layout.favoritesButton, layout.recentButton, layout.trashButton])
      expect(entry.querySelector(".side-entry-shortcut")).toBeNull();
  });

  it("pose le champ de recherche puis le bloc d'icônes d'affichage sur la bande du haut, sans barre de mise en forme", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    const rows = layout.searchField.parentElement as HTMLElement;
    expect(rows.className).toBe("tool-rows");
    expect(rows.parentElement?.className).toBe("editor-tools");
    expect([...rows.children].map((child) => child.className)).toEqual([
      "search-field",
      "display-tools format-group",
    ]);
    expect(rows.lastElementChild).toBe(layout.focusButton.parentElement);
    expect(root.querySelector(".format-bar")).toBeNull();
    const displayTools = layout.focusButton.parentElement as HTMLElement;
    expect(displayTools.className).toBe("display-tools format-group");
    expect(displayTools.firstElementChild).toBe(layout.focusButton);
  });

  it("une seule bande en haut : la réserve gauche avec le bouton des panneaux, puis les outils, en tête de l'espace de travail", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    expect(root.querySelectorAll(".window-bar")).toHaveLength(1);
    expect(layout.windowBar.className).toBe("window-bar");
    expect(layout.windowBar.hasAttribute("data-tauri-drag-region")).toBe(true);
    expect(layout.windowBar.parentElement).toBe(layout.mainArea);
    expect(layout.mainArea.firstElementChild).toBe(layout.windowBar);
    expect([...layout.windowBar.children].map((child) => child.className)).toEqual([
      "window-left",
      "editor-tools",
    ]);
    const left = layout.windowBar.firstElementChild as HTMLElement;
    expect(left.contains(layout.sidePanelsButton)).toBe(true);
    expect(left.hasAttribute("data-tauri-drag-region")).toBe(true);
    expect(layout.sidePanelsButton.getAttribute("aria-label")).toBe("Panneaux latéraux");
    // Les outils sont dans la bande, plus dans l'éditeur ; le bouton est dans l'espace de travail, caché avec lui sur l'accueil.
    expect(layout.windowBar.contains(layout.searchField)).toBe(true);
    expect(layout.editor.contains(layout.searchField)).toBe(false);
    expect(layout.editor.querySelector(".editor-tools")).toBeNull();
    expect(layout.mainArea.hidden).toBe(true);
  });

  it("on saisit chaque vide de la bande pour déplacer la fenêtre, jamais un bouton ni le champ ; l'accueil a sa bande de saisie", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    const draggable = [...root.querySelectorAll("[data-tauri-drag-region]")].map(
      (element) => element.className,
    );
    expect(draggable).toEqual([
      "welcome-drag",
      "window-bar",
      "window-left",
      "editor-tools",
      "tool-rows",
    ]);
    expect(layout.welcome.firstElementChild?.className).toBe("welcome-drag");
    for (const control of root.querySelectorAll("button, input, select")) {
      expect(control.hasAttribute("data-tauri-drag-region")).toBe(false);
    }
  });

  it("les trois boutons d'affichage sont des icônes, trouvées par leur nom", () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    const named = [
      [layout.focusButton, "Focus"],
      [layout.fullScreenButton, "Plein écran"],
      [layout.claudeButton, "Claude"],
    ] as const;
    for (const [button, name] of named) {
      expect(button.getAttribute("aria-label")).toBe(name);
      expect(button.textContent).toBe("");
      expect(button.querySelector("svg")).not.toBeNull();
    }
  });
});
