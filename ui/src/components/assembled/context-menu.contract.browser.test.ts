// Contrat du menu contextuel (fiche 0164 ; fiche 0139 : « flèches, Entrée, Échap qui rend le focus au bouton : le même
// menu contextuel que les autres menus ») : ce qu'il garantit partout où il est employé.
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  clickOutside,
  expectOnMenuLayer,
  origin,
  spokenName,
  windowLayer,
} from "../../../test-support/contract";
import { HELP_DELAY_MS, connectTooltips } from "../base/tooltip";
import { closeContextMenu, type MenuEntry, showContextMenu } from "./context-menu";

const menu = () => document.querySelector<HTMLElement>(".context-menu");
const items = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];

function open(done: string[], focus = true, subject?: string): HTMLButtonElement {
  const button = origin();
  const entries: MenuEntry[] = [
    { label: "Ouvrir", icon: "note", shortcut: "Cmd+O", run: () => done.push("ouvrir") },
    { label: "Renommer", disabled: true, run: () => done.push("renommer") },
    { label: "Supprimer", run: () => done.push("supprimer") },
  ];
  showContextMenu(10, 10, entries, undefined, { focus, opener: button, subject });
  return button;
}

afterEach(() => {
  closeContextMenu();
  document.body.replaceChildren();
});

describe("contrat du menu contextuel", () => {
  it("ouvert au clavier, le premier choix a le focus ; ouvert à la souris, le focus ne bouge pas", () => {
    const button = open([], false);
    expect(document.activeElement).toBe(button);
    closeContextMenu();
    open([]);
    expect(document.activeElement).toBe(items()[0]);
  });

  it("Échap le ferme sans rien faire et rend le focus à l'élément d'origine", async () => {
    const done: string[] = [];
    const button = open(done);
    await userEvent.keyboard("{Escape}");
    expect(menu()).toBeNull();
    expect(done).toEqual([]);
    expect(document.activeElement).toBe(button);
  });

  it("un clic dehors le ferme sans rien faire", () => {
    const done: string[] = [];
    open(done);
    clickOutside();
    expect(menu()).toBeNull();
    expect(done).toEqual([]);
  });

  it("les flèches parcourent les choix possibles ; Entrée fait le choix et rend le focus à l'origine", async () => {
    const done: string[] = [];
    const button = open(done);
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items()[2]);
    await userEvent.keyboard("{Enter}");
    expect(done).toEqual(["supprimer"]);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("se lit comme un menu : chaque choix est un élément de menu nommé par son seul nom", () => {
    open([]);
    expect(menu()?.getAttribute("role")).toBe("menu");
    expect(items().map((item) => item.getAttribute("role"))).toEqual([
      "menuitem",
      "menuitem",
      "menuitem",
    ]);
    expect(items().map(spokenName)).toEqual(["Ouvrir", "Renommer", "Supprimer"]);
  });

  it("un choix grisé ne se fait pas", () => {
    const done: string[] = [];
    open(done);
    items()[1]?.click();
    expect(done).toEqual([]);
  });

  it("s'ouvre au-dessus d'une fenêtre, sur la couche des menus", () => {
    windowLayer();
    open([]);
    expectOnMenuLayer(menu() as HTMLElement);
  });

  it("Tab le ferme sans rien choisir, comme Échap, et rend le focus à l'élément d'origine", async () => {
    const done: string[] = [];
    const button = open(done);
    await userEvent.keyboard("{Tab}");
    expect(menu()).toBeNull();
    expect(done).toEqual([]);
    expect(document.activeElement).toBe(button);
  });

  it("ouvert à la souris, Tab le ferme aussi et le focus reste à l'élément d'origine", async () => {
    const done: string[] = [];
    const button = open(done, false);
    await userEvent.keyboard("{Tab}");
    expect(menu()).toBeNull();
    expect(done).toEqual([]);
    expect(document.activeElement).toBe(button);
  });

  it("se nomme « Actions de » suivi du nom de l'élément visé", () => {
    open([], true, "Courses");
    expect(spokenName(menu() as HTMLElement)).toBe("Actions de Courses");
  });

  it("se nomme « Actions » quand l'élément visé n'a pas de nom", () => {
    open([]);
    expect(spokenName(menu() as HTMLElement)).toBe("Actions");
    closeContextMenu();
    open([], true, "");
    expect(spokenName(menu() as HTMLElement)).toBe("Actions");
  });

  it("un choix grisé montre sa raison en bulle, sans la mêler à son nom", () => {
    vi.useFakeTimers();
    const disconnect = connectTooltips(document);
    try {
      showContextMenu(10, 10, [
        { label: "Annoter", disabled: true, help: "Le code ne s'annote pas", run: () => {} },
      ]);
      const choice = items()[0] as HTMLButtonElement;
      choice.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
      vi.advanceTimersByTime(HELP_DELAY_MS);
      expect(document.querySelector("[role=tooltip]")?.textContent).toBe("Le code ne s'annote pas");
      expect(spokenName(choice)).toBe("Annoter");
    } finally {
      disconnect();
      vi.useRealTimers();
    }
  });
});
