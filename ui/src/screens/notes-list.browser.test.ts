import { afterEach, describe, expect, it, vi } from "vitest";
import type { NoteListItem } from "../bridge";
import { closeContextMenu } from "../components/assembled/context-menu";
import { dragged, stopDragging } from "./dragging";
import { appIcon } from "../components/base/icon";
import { type NoteActions, renderNotesList } from "./notes-list";
import "../theme.css";
import "../style.css";

const noActions: NoteActions = {
  open: () => {},
  pin: () => {},
  unpin: () => {},
  trash: () => {},
  place: () => {},
  closeNote: () => {},
  selectTag: () => {},
  exportNote: () => {},
  printNote: () => {},
  copyNote: () => {},
  copyMarkdown: () => {},
  showHistory: () => {},
};

/** Les actions demandées, notées dans l'ordre : `ouvrir a.md`, `épingler a.md`… */
function recorded(): { readonly asked: string[]; readonly actions: NoteActions } {
  const asked: string[] = [];
  return {
    asked,
    actions: {
      open: (path) => asked.push(`ouvrir ${path}`),
      pin: (path) => asked.push(`épingler ${path}`),
      unpin: (path) => asked.push(`désépingler ${path}`),
      trash: (path) => asked.push(`jeter ${path}`),
      place: (path, placement) => asked.push(`placer ${path} ${placement}`),
      closeNote: (path) => asked.push(`fermer ${path}`),
      selectTag: (tag) => asked.push(`filtrer #${tag}`),
      exportNote: (path) => asked.push(`exporter ${path}`),
      printNote: (path) => asked.push(`imprimer ${path}`),
      copyNote: (path) => asked.push(`copier ${path}`),
      copyMarkdown: (path) => asked.push(`copier en Markdown ${path}`),
      showHistory: (path) => asked.push(`historique ${path}`),
    },
  };
}

afterEach(() => closeContextMenu());

const notes = [
  {
    path: "b.md",
    title: "Bêta",
    modified: Date.UTC(2026, 10, 16, 14, 30),
    pinned: false,
    contentType: "note" as const,
    tags: [],
  },
  {
    path: "a.md",
    title: "Alpha",
    modified: Date.UTC(2026, 10, 15, 9, 0),
    pinned: false,
    contentType: "note" as const,
    tags: [],
  },
];

function list() {
  const container = document.createElement("nav");
  document.body.replaceChildren(container);
  return container;
}

describe("liste des notes", () => {
  it("montre les étiquettes de chaque note sous son titre ; un clic filtre sans ouvrir la note", () => {
    const container = list();
    const { asked, actions } = recorded();
    const tagged = [{ ...notes[0], tags: ["perso", "loisirs"] }, notes[1]];
    renderNotesList(container, tagged as typeof notes, null, actions);
    const [first, second] = [...container.querySelectorAll(".note-item")];
    expect(first?.lastElementChild?.className).toBe("note-tags");
    expect(first?.lastElementChild?.previousElementSibling?.className).toBe("note-heading");
    expect(second?.querySelector(".note-tags")).toBeNull();
    container.querySelectorAll<HTMLElement>(".note-tag")[1]?.click();
    expect(asked).toEqual(["filtrer #loisirs"]);
  });

  it("affiche les titres dans l'ordre reçu", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    const titles = [...container.querySelectorAll(".note-title")].map((t) => t.textContent);
    expect(titles).toEqual(["Bêta", "Alpha"]);
  });

  it("au survol, un titre coupé montre son titre complet", () => {
    const container = list();
    container.style.width = "60px";
    const long = { ...notes[1], title: "Compte rendu de la réunion de lundi" } as (typeof notes)[0];
    renderNotesList(container, [long], null, noActions);
    const title = container.querySelector(".note-title") as HTMLElement;
    title.dispatchEvent(new PointerEvent("pointerenter"));
    expect(title.title).toBe("Compte rendu de la réunion de lundi");
  });

  it("ne montre pas la date de modification : le tri seul l'exprime", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    expect(container.querySelector(".note-date")).toBeNull();
    expect(container.textContent).not.toMatch(/2026|\d{2}:\d{2}/);
  });

  it("met l'icône du type en tête de chaque élément, puis le titre", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    const item = container.querySelector(".note-item") as HTMLElement;
    const [icon, heading] = [...item.children];
    expect(icon?.tagName.toLowerCase()).toBe("svg");
    expect(icon?.getAttribute("class")).toBe("note-type-icon");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(heading?.className).toBe("note-heading");
    expect(item.getAttribute("aria-label")).toBeNull();
  });

  it("n'a plus de ligne de couleur à gauche : l'icône dit le type", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    const item = container.querySelector(".note-item") as HTMLElement;
    expect(getComputedStyle(item, "::before").content).toBe("none");
    expect(item.style.getPropertyValue("--type-mark-color")).toBe("");
  });

  it("met en évidence la note ouverte, et elle seule", () => {
    const container = list();
    renderNotesList(container, notes, "a.md", noActions);
    const selected = [...container.querySelectorAll(".note-item.selected .note-title")];
    expect(selected.map((t) => t.textContent)).toEqual(["Alpha"]);
  });

  it("ouvre la note cliquée", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, notes, null, actions);
    (container.querySelectorAll<HTMLButtonElement>(".note-item")[1] as HTMLButtonElement).click();
    expect(asked).toEqual(["ouvrir a.md"]);
  });

  it("ouvre dans un nouvel onglet la note Cmd+cliquée", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, notes, null, actions);
    const item = container.querySelectorAll<HTMLButtonElement>(".note-item")[1] as HTMLElement;
    item.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
    expect(asked).toEqual(["placer a.md newTab"]);
  });

  it("n'interprète pas un titre comme du HTML", () => {
    const container = list();
    renderNotesList(
      container,
      [
        {
          path: "x.md",
          title: "<img src=x onerror=alert(1)>",
          modified: 0,
          pinned: false,
          contentType: "note" as const,
          tags: [],
        },
      ],
      null,
      noActions,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".note-title")?.textContent).toBe(
      "<img src=x onerror=alert(1)>",
    );
  });

  it("vide la liste pour un espace de travail sans note", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    renderNotesList(container, [], null, noActions);
    expect(container.children).toHaveLength(0);
  });
});

describe("notes épinglées", () => {
  const withPinned = [
    {
      path: "p.md",
      title: "Épinglée",
      modified: 0,
      pinned: true,
      contentType: "note" as const,
      tags: [],
    },
    {
      path: "a.md",
      title: "Alpha",
      modified: 0,
      pinned: false,
      contentType: "note" as const,
      tags: [],
    },
  ];
  const rightClick = (target: Element) => {
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 12,
      clientY: 34,
    });
    target.dispatchEvent(event);
    return event;
  };
  const menuButtons = () => [
    ...document.querySelectorAll<HTMLButtonElement>(".context-menu button"),
  ];
  const menuEntries = () => menuButtons().map((b) => b.textContent);

  it("un clic droit sur une note propose d'abord de l'ouvrir ailleurs ou de la fermer", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    expect(document.querySelector(".context-menu")?.getAttribute("aria-label")).toBe(
      "Actions de Alpha",
    );
    expect(menuEntries().slice(0, 4)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Fermer",
    ]);
    menuButtons()[1]?.click();
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    menuButtons()[3]?.click();
    expect(asked).toEqual(["placer a.md left", "fermer a.md"]);
  });

  it("« Fermer » sur la fiche d'un CRM ferme l'onglet de son CRM, qui la montre ; une fiche hors de son CRM, la note", () => {
    const container = list();
    const { asked, actions } = recorded();
    const card = (path: string) => ({ ...notes[0], path, contentType: "crmPerson" as const });
    renderNotesList(
      container,
      [card("clients/personnes/jean.md"), card("jean.md")] as unknown as typeof notes,
      null,
      actions,
    );
    for (const item of container.querySelectorAll(".note-item")) {
      rightClick(item);
      menuButtons()[3]?.click();
    }
    expect(asked).toEqual(["fermer clients.md", "fermer jean.md"]);
  });

  it("marque d'une épingle les notes épinglées, et elles seules", () => {
    const container = list();
    renderNotesList(container, withPinned, null, noActions);
    const pins = [...container.querySelectorAll(".note-item")].map((item) =>
      item.querySelector(".note-pin")?.getAttribute("aria-label"),
    );
    expect(pins).toEqual(["Épinglée", undefined]);
    expect(container.querySelector(".note-title")?.textContent).toBe("Épinglée");
    expect(container.querySelector(".note-heading > .note-pin")?.textContent).toBe("📌");
  });

  it("un clic droit sur une note propose de l'épingler, à l'endroit du clic", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    const event = rightClick(container.querySelectorAll(".note-item")[1] as Element);
    expect(event.defaultPrevented).toBe(true);
    expect(menuEntries().slice(4)).toEqual([
      "Épingler",
      "Exporter…",
      "Imprimer…",
      "Copier en texte mis en forme",
      "Copier en Markdown",
      "Historique…",
      "Placer dans la corbeille",
    ]);
    expect(document.querySelector<HTMLElement>(".context-menu")?.style.left).toBe("12px");
    menuButtons()[4]?.click();
    expect(asked).toEqual(["épingler a.md"]);
  });

  it("un clic droit sur une note épinglée propose de la désépingler", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelector(".note-item") as Element);
    expect(menuEntries().slice(4)).toEqual([
      "Désépingler",
      "Exporter…",
      "Imprimer…",
      "Copier en texte mis en forme",
      "Copier en Markdown",
      "Historique…",
      "Placer dans la corbeille",
    ]);
    menuButtons()[4]?.click();
    expect(asked).toEqual(["désépingler p.md"]);
  });

  it("un clic droit sur une note propose de l'exporter", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelector(".note-item") as Element);
    menuButtons()[5]?.click();
    expect(asked).toEqual(["exporter p.md"]);
  });

  it("un clic droit sur une note propose de l'imprimer", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    menuButtons()[6]?.click();
    expect(asked).toEqual(["imprimer a.md"]);
  });

  it("un clic droit sur une note propose de la copier en texte mis en forme", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    menuButtons()[7]?.click();
    expect(asked).toEqual(["copier a.md"]);
  });

  it("un clic droit sur une note propose de la copier en Markdown", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    menuButtons()[8]?.click();
    expect(asked).toEqual(["copier en Markdown a.md"]);
  });

  it("un clic droit sur une note propose son historique", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, withPinned, null, actions);
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    menuButtons()[9]?.click();
    expect(asked).toEqual(["historique a.md"]);
  });
});

describe("jeter une note", () => {
  const press = (target: Element, key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };

  it("le clic droit propose de placer la note dans la corbeille", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, notes, null, actions);
    const item = container.querySelectorAll(".note-item")[1] as Element;
    item.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")].at(-1)?.click();
    expect(asked).toEqual(["jeter a.md"]);
  });

  it("les touches Effacer et Suppr placent la note choisie dans la corbeille", () => {
    const container = list();
    const { asked, actions } = recorded();
    renderNotesList(container, notes, null, actions);
    const [first, second] = container.querySelectorAll(".note-item");
    expect(press(first as Element, "Backspace").defaultPrevented).toBe(true);
    press(second as Element, "Delete");
    expect(press(second as Element, "a").defaultPrevented).toBe(false);
    expect(asked).toEqual(["jeter b.md", "jeter a.md"]);
  });
});

describe("glisser une note", () => {
  const drag = (target: Element, type: string) =>
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true }));

  it("une note se glisse vers un dossier, et le glissement s'oublie à la fin", () => {
    const container = list();
    renderNotesList(container, notes, null, noActions);
    const item = container.querySelectorAll<HTMLElement>(".note-item")[1] as HTMLElement;
    expect(item.draggable).toBe(true);
    drag(item, "dragstart");
    expect(dragged()).toEqual({ kind: "note", path: "a.md" });
    drag(item, "dragend");
    expect(dragged()).toBeNull();
    stopDragging();
  });
});

describe("renommer une note de la liste", () => {
  const menuNames = () =>
    [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")].map(
      (b) => b.textContent,
    );
  const rightClick = (target: Element) =>
    target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

  it("le clic droit propose « Renommer… » juste après « Fermer », pour la note cliquée", async () => {
    const container = list();
    const { actions } = recorded();
    const started: string[] = [];
    renderNotesList(container, notes, null, {
      ...actions,
      renaming: { available: async () => true, start: (path) => started.push(path) },
    });
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    await vi.waitFor(() => expect(menuNames()).toContain("Renommer…"));
    expect(menuNames().slice(3, 6)).toEqual(["Fermer", "Renommer…", "Épingler"]);
    [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")][4]?.click();
    expect(started).toEqual(["a.md"]);
  });

  it("sans « Renommer… » quand la note ne s'y prête pas, le reste du menu est le même", async () => {
    const container = list();
    const { actions } = recorded();
    renderNotesList(container, notes, null, {
      ...actions,
      renaming: { available: async () => false, start: () => {} },
    });
    rightClick(container.querySelectorAll(".note-item")[1] as Element);
    await vi.waitFor(() => expect(menuNames()).toContain("Placer dans la corbeille"));
    expect(menuNames()).not.toContain("Renommer…");
  });

  it("donne à chaque élément l'icône et la couleur de son type, ceux de la note par défaut", () => {
    const container = list();
    const { actions } = recorded();
    const base = { title: "T", modified: 0, pinned: false, tags: [] };
    const typed: NoteListItem[] = [
      { ...base, path: "a.md", contentType: "researchNotebook" },
      { ...base, path: "b.md", contentType: "crmPerson" },
      { ...base, path: "c.md", contentType: "note" },
      { ...base, path: "d.md", contentType: "mindMap" },
      { ...base, path: "e.md", contentType: "canvas" },
      { ...base, path: "f.md", contentType: "agenda12Event" },
    ];
    renderNotesList(container, typed, null, actions);
    const icons = [...container.querySelectorAll<SVGElement>(".note-type-icon")];
    expect(icons.map((icon) => icon.style.getPropertyValue("--type-icon-color"))).toEqual([
      "var(--palette-bleu)",
      "var(--palette-rose)",
      "var(--palette-ardoise)",
      "var(--palette-vert)",
      "var(--palette-orange)",
      "var(--palette-turquoise)",
    ]);
    const drawn = (type: Parameters<typeof appIcon>[0]) => appIcon(type).innerHTML;
    expect(icons.map((icon) => icon.innerHTML)).toEqual([
      drawn("notebook"),
      drawn("crm"),
      drawn("note"),
      drawn("mind-map"),
      drawn("canvas"),
      drawn("agenda-12"),
    ]);
  });

  it("épingle : la punaise précède le titre, après l'icône", () => {
    const container = list();
    renderNotesList(
      container,
      [{ ...notes[0], pinned: true } as (typeof notes)[0]],
      null,
      noActions,
    );
    const heading = container.querySelector(".note-heading") as HTMLElement;
    expect([...heading.children].map((child) => child.className)).toEqual([
      "note-pin",
      "note-title",
    ]);
    expect((container.querySelector(".note-item") as HTMLElement).firstElementChild?.tagName).toBe(
      "svg",
    );
  });
});
