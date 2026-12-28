import { afterEach, describe, expect, it, vi } from "vitest";
import type { Column, Tab } from "../state/columns";
import { closeContextMenu } from "../components/assembled/context-menu";
import { renderTabs, type TabActions, tabLabel } from "./tabs-view";
import "../theme.css";
import "../style.css";

afterEach(() => closeContextMenu());

const column: Column = {
  id: 0,
  tabs: [
    { id: 1, note: "Travail/reunion.md", title: "Réunion" },
    { id: 2, note: "Travail/liste-de-noel.md", title: null },
  ],
  activeTab: 2,
  width: 1,
};

function mount() {
  const list = document.createElement("div");
  document.body.replaceChildren(list);
  const asked: string[] = [];
  const actions: TabActions = {
    activate: (tab) => asked.push(`activer ${tab}`),
    close: (tab) => asked.push(`fermer ${tab}`),
    closeGroup: (tab, group) => asked.push(`fermer ${group} ${tab}`),
    togglePin: (tab) => asked.push(`épingler ${tab}`),
    place: (tab, placement) => asked.push(`placer ${tab} ${placement}`),
    drag: (tab) => asked.push(`glisser ${tab}`),
    print: (note) => asked.push(`imprimer ${note}`),
    copy: (note) => asked.push(`copier ${note}`),
    copyMarkdown: (note) => asked.push(`copier en Markdown ${note}`),
    history: (note) => asked.push(`historique ${note}`),
  };
  renderTabs(list, column, actions);
  const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
  return { list, asked, tabs, actions };
}

describe("onglets d'une colonne", () => {
  it("un onglet dit le titre de sa note, ou son nom de fichier tant qu'elle n'est pas lue", () => {
    expect(tabLabel({ id: 1, note: "Travail/reunion.md", title: "Réunion" })).toBe("Réunion");
    expect(tabLabel({ id: 2, note: "Travail/liste-de-noel.md", title: null })).toBe(
      "liste-de-noel",
    );
  });

  it("un onglet par note, dans l'ordre, l'onglet actif sélectionné, le chemin en bulle", () => {
    const { tabs } = mount();
    expect(tabs.map((tab) => tab.querySelector(".tab-title")?.textContent)).toEqual([
      "Réunion",
      "liste-de-noel",
    ]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["false", "true"]);
    expect(tabs.map((tab) => tab.className)).toEqual(["tab", "tab"]);
    expect(tabs[0]?.title).toBe("Travail/reunion.md");
  });

  it("l'onglet actif est marqué d'un trait d'accent de 2 points en haut, clair comme sombre ; les autres n'en ont pas", () => {
    const { tabs } = mount();
    const [other, active] = tabs as [HTMLElement, HTMLElement];
    for (const appearance of ["light", "dark"]) {
      document.documentElement.dataset.appearance = appearance;
      const probe = document.createElement("i");
      probe.style.color = "var(--accent)";
      document.body.append(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      expect(getComputedStyle(active).boxShadow).toBe(`${accent} 0px 2px 0px 0px inset`);
      expect(getComputedStyle(other).boxShadow).toBe("none");
    }
    delete document.documentElement.dataset.appearance;
  });

  it("l'onglet actif qui reçoit un onglet glissé garde son trait du haut et montre aussi la place d'arrivée", () => {
    const { tabs } = mount();
    const active = tabs[1] as HTMLElement;
    active.classList.add("drop-before");
    expect(getComputedStyle(active).boxShadow.match(/inset/g)).toHaveLength(2);
  });

  it("un clic sur l'onglet le rend actif ; sa croix le ferme sans l'activer", () => {
    const { tabs, asked } = mount();
    tabs[0]?.click();
    const close = tabs[1]?.querySelector<HTMLButtonElement>(".tab-close") as HTMLButtonElement;
    expect(close.getAttribute("aria-label")).toBe("Fermer l'onglet");
    expect(close.title).toBe("Fermer l'onglet");
    expect(close.textContent).toBe("×");
    close.click();
    expect(asked).toEqual(["activer 1", "fermer 2"]);
  });

  it("redessiner remplace les onglets", () => {
    const { list } = mount();
    renderTabs(
      list,
      { ...column, tabs: [], activeTab: null },
      {
        activate: () => {},
        close: () => {},
        closeGroup: () => {},
        togglePin: () => {},
        place: () => {},
        drag: () => {},
        print: () => {},
        copy: () => {},
        copyMarkdown: () => {},
        history: () => {},
      },
    );
    expect(list.children).toHaveLength(0);
  });

  it("redessiner les mêmes onglets garde leurs éléments : un clic commencé avant y aboutit", () => {
    const { list, tabs } = mount();
    const actions = {
      activate: () => {},
      close: () => {},
      closeGroup: () => {},
      togglePin: () => {},
      place: () => {},
      drag: () => {},
      print: () => {},
      copy: () => {},
      copyMarkdown: () => {},
      history: () => {},
    };
    renderTabs(list, { ...column, tabs: [...column.tabs] }, actions);
    expect(list.children[0]).toBe(tabs[0]);
    expect(list.children[1]).toBe(tabs[1]);
    renderTabs(list, { ...column, activeTab: 1 }, actions);
    expect(list.children[0]).not.toBe(tabs[0]);
    expect(list.children[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("un clic droit sur l'onglet ouvre le menu de sa note, à l'endroit du clic", () => {
    const { tabs, asked } = mount();
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 15,
      clientY: 25,
    });
    tabs[0]?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    const menu = document.querySelector<HTMLElement>(".context-menu") as HTMLElement;
    expect(menu.style.left).toBe("15px");
    expect(menu.style.top).toBe("25px");
    expect(menu.getAttribute("aria-label")).toBe("Actions de Réunion");
    const entries = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
    expect(entries().map((b) => b.textContent)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Épingler l'onglet",
      "Fermer",
      "Fermer les onglets à droite",
      "Fermer les onglets à gauche",
      "Fermer les autres",
      "Fermer tout",
      "Imprimer…",
      "Copier en texte mis en forme",
      "Copier en Markdown",
      "Historique…",
    ]);
    entries()[2]?.click();
    for (const [tab, entry] of [
      [1, 4],
      [1, 9],
      [0, 10],
      [1, 11],
      [0, 12],
    ] as const) {
      tabs[tab]?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      entries()[entry]?.click();
    }
    expect(asked).toEqual([
      "placer 1 right",
      "fermer 2",
      "imprimer Travail/liste-de-noel.md",
      "copier Travail/reunion.md",
      "copier en Markdown Travail/liste-de-noel.md",
      "historique Travail/reunion.md",
    ]);
  });

  it("les choix qui ferment plusieurs onglets et l'épinglage visent l'onglet cliqué", () => {
    const { tabs, asked } = mount();
    const entries = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
    for (const [tab, entry] of [
      [0, 3],
      [0, 5],
      [1, 6],
      [0, 7],
      [1, 8],
    ] as const) {
      tabs[tab]?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      entries()[entry]?.click();
    }
    expect(asked).toEqual([
      "épingler 1",
      "fermer right 1",
      "fermer left 2",
      "fermer others 1",
      "fermer all 2",
    ]);
  });

  it("un onglet épinglé montre une épingle à la place de la croix ; un clic dessus le désépingle sans l'activer", () => {
    const { list, asked, actions } = mount();
    const [first, second] = column.tabs as [Tab, Tab];
    renderTabs(list, { ...column, tabs: [{ ...first, pinned: true }, second] }, actions);
    const [pinned, other] = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(pinned?.querySelector(".tab-close")).toBeNull();
    expect(other?.querySelector(".tab-pin")).toBeNull();
    const pin = pinned?.querySelector<HTMLButtonElement>(".tab-pin") as HTMLButtonElement;
    expect(pin.getAttribute("aria-label")).toBe("Désépingler l'onglet");
    expect(pin.querySelector("svg")?.getBoundingClientRect().width).toBeGreaterThanOrEqual(12);
    // L'onglet n'est ni actif ni survolé : l'épingle se voit quand même.
    expect(getComputedStyle(pin).visibility).toBe("visible");
    pin.click();
    expect(asked).toEqual(["épingler 1"]);
  });

  it("le menu d'un onglet épinglé propose de le désépingler ; « Fermer » est grisé, et ce qui n'a rien à fermer aussi", () => {
    const { list, asked, actions } = mount();
    const tabs = column.tabs.map((tab) => ({ ...tab, pinned: true }));
    renderTabs(list, { ...column, tabs }, actions);
    list
      .querySelector('[role="tab"]')
      ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    const entries = [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
    expect(entries.slice(3, 9).map((b) => [b.textContent, b.disabled])).toEqual([
      ["Désépingler l'onglet", false],
      ["Fermer", true],
      ["Fermer les onglets à droite", true],
      ["Fermer les onglets à gauche", true],
      ["Fermer les autres", true],
      ["Fermer tout", true],
    ]);
    entries[3]?.click();
    expect(asked).toEqual(["épingler 1"]);
  });

  it("dans une colonne à un seul onglet, « Fermer les autres » est grisé ; « Fermer tout » ferme l'onglet", () => {
    const list = document.createElement("div");
    document.body.replaceChildren(list);
    const asked: string[] = [];
    renderTabs(
      list,
      { ...column, tabs: [{ id: 1, note: "a.md", title: "A" }], activeTab: 1 },
      {
        activate: () => {},
        close: () => {},
        closeGroup: (tab, group) => asked.push(`fermer ${group} ${tab}`),
        togglePin: () => {},
        place: () => {},
        drag: () => {},
        print: () => {},
        copy: () => {},
        copyMarkdown: () => {},
        history: () => {},
      },
    );
    list
      .querySelector('[role="tab"]')
      ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    const entries = [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
    expect(entries.slice(5, 9).map((b) => [b.textContent, b.disabled])).toEqual([
      ["Fermer les onglets à droite", true],
      ["Fermer les onglets à gauche", true],
      ["Fermer les autres", true],
      ["Fermer tout", false],
    ]);
    entries[7]?.click();
    entries[8]?.click();
    expect(asked).toEqual(["fermer all 1"]);
  });

  it("un onglet se glisse : son début et sa fin sont annoncés, il porte son identifiant", () => {
    const { tabs, asked } = mount();
    expect(tabs.map((tab) => tab.draggable)).toEqual([true, true]);
    expect(tabs.map((tab) => tab.dataset.tab)).toEqual(["1", "2"]);
    tabs[1]?.dispatchEvent(new DragEvent("dragstart", { bubbles: true }));
    tabs[1]?.dispatchEvent(new DragEvent("dragend", { bubbles: true }));
    expect(asked).toEqual(["glisser 2", "glisser null"]);
  });

  describe("menu avec « Renommer… »", () => {
    const menuNames = () =>
      [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")].map(
        (b) => b.textContent,
      );

    function mountRenaming(available: (note: string) => Promise<boolean>) {
      const list = document.createElement("div");
      document.body.replaceChildren(list);
      const started: string[] = [];
      renderTabs(list, column, {
        activate: () => {},
        close: () => {},
        closeGroup: () => {},
        togglePin: () => {},
        place: () => {},
        drag: () => {},
        print: () => {},
        copy: () => {},
        copyMarkdown: () => {},
        history: () => {},
        renaming: { available, start: (note) => started.push(note) },
      });
      const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
      const rightClick = (tab: HTMLElement) =>
        tab.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      return { tabs, started, rightClick };
    }

    it("le menu d'un onglet propose « Renommer… » après « Fermer », et la renomme", async () => {
      const t = mountRenaming(async () => true);
      t.rightClick(t.tabs[0] as HTMLElement);
      await vi.waitFor(() => expect(menuNames()).toContain("Renommer…"));
      expect(menuNames()).toEqual([
        "Ouvrir dans un nouvel onglet",
        "Ouvrir à gauche",
        "Ouvrir à droite",
        "Épingler l'onglet",
        "Fermer",
        "Fermer les onglets à droite",
        "Fermer les onglets à gauche",
        "Fermer les autres",
        "Fermer tout",
        "Renommer…",
        "Imprimer…",
        "Copier en texte mis en forme",
        "Copier en Markdown",
        "Historique…",
      ]);
      [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")][9]?.click();
      expect(t.started).toEqual(["Travail/reunion.md"]);
    });

    it("la question est posée pour la note de l'onglet cliqué", async () => {
      const asked: string[] = [];
      const t = mountRenaming(async (note) => (asked.push(note), true));
      t.rightClick(t.tabs[1] as HTMLElement);
      await vi.waitFor(() => expect(menuNames()).toContain("Renommer…"));
      expect(asked).toEqual(["Travail/liste-de-noel.md"]);
    });

    it("pour une fiche de CRM, le menu n'a pas « Renommer… »", async () => {
      const t = mountRenaming(async () => false);
      t.rightClick(t.tabs[0] as HTMLElement);
      await vi.waitFor(() => expect(menuNames()).toContain("Historique…"));
      expect(menuNames()).not.toContain("Renommer…");
    });
  });
});
