import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeColumns,
  fakePane,
  workspaceScreen,
  recordedScreen,
  settle,
} from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { activeNote, columnsStarted, noteOpened, notePlaced } from "../state/columns";
import { chooseShortcut, COMMANDS } from "../state/commands";
import { SHORTCUT_ONCE_MS } from "../state/shortcut-landing";
import { welcome } from "../state/screen";
import { commandActions, connectCommands, type CommandsDeps } from "./commands";

const root = document.createElement("div");
const layout = createLayout(root);
const log: string[] = [];
const { screen } = recordedScreen(workspaceScreen());
let columns = fakeColumns();
let [fullScreen, tagFilter] = [false, false];
let [listening, inField] = [false, false];
let recentPaths: string[] = [];

/** Ce que les commandes pilotent, chaque demande notée dans `log`. */
const deps: CommandsDeps = {
  backend: {
    listAllNotes: async () => [
      { path: "rome.md", title: "Rome", folder: "voyages" },
      { path: "lyon.md", title: "Lyon", folder: "" },
    ],
    openWebAddress: async (address) => (log.push(`navigateur ${address}`), null),
  },
  screen,
  columns: {
    update: (next) => columns.open.update(next),
    split: async () => void log.push("diviser"),
    activePane: () => columns.open.activePane(),
  },
  writing: {
    toggleFocus: () => log.push("focus"),
    toggleTypewriter: () => log.push("machine à écrire"),
    toggleOutline: () => log.push("plan"),
  },
  window: {
    toggleFullScreen: async () => void log.push("plein écran"),
    leaveFullScreen: () => (log.push("quitter le plein écran"), fullScreen),
    toggleSidePanels: () => log.push("panneaux"),
  },
  picker: layout.picker,
  searchField: layout.searchField,
  workspace: {
    openPath: async (path, placement) => (
      placement === undefined
        ? log.push(`ouvrir ${path}`)
        : await columns.open.update((now) => notePlaced(now, path, placement)),
      false
    ),
    createNote: async () => void log.push("nouvelle note"),
    sortBy: async (order) => void log.push(`trier par ${order}`),
    rebuildIndex: async () => void log.push("reconstruire l'index"),
  },
  workspaces: {
    choose: async () => void log.push("changer d'espace de travail"),
    add: async () => void log.push("ajouter un espace de travail"),
    rename: async () => void log.push("renommer l'espace de travail"),
    chooseRemoval: async () => void log.push("retirer un espace de travail"),
  },
  templates: { newNote: async () => void log.push("depuis un modèle") },
  journal: { open: async () => void log.push("note du jour") },
  reporting: { open: async () => void log.push("reporting de la semaine") },
  notebooks: {
    create: async () => void log.push("nouveau cahier"),
    createMindMap: async () => void log.push("nouvelle carte mentale"),
    createCanvas: async () => void log.push("nouveau canvas"),
    createCrm: async () => void log.push("nouveau CRM"),
    createAgenda12: async () => void log.push("nouvel agenda 12"),
  },
  folders: { startCreation: () => log.push("nouveau dossier") },
  trash: { show: async () => void log.push("corbeille") },
  settings: { open: () => log.push("réglages") },
  tags: { clear: () => (log.push("retirer le filtre"), tagFilter) },
  recent: { paths: () => recentPaths },
  exporting: {
    exportNote: (path) => void log.push(`exporter ${path}`),
    printNote: (path) => void log.push(`imprimer ${path}`),
    copyNote: (path) => void log.push(`copier ${path}`),
    copyMarkdown: (path) => void log.push(`copier en Markdown ${path}`),
  },
  history: { show: (path) => void log.push(`historique ${path}`) },
  assistant: { propose: (action) => void log.push(`aide à l'écriture ${action}`) },
  annotating: { annotate: () => void log.push("annoter"), unavailable: () => null },
  ...{ claude: { toggle: () => log.push("colonne Claude Code") } },
  ...{ codex: { toggle: () => log.push("colonne Codex") } },
  voice: {
    toggle: () => log.push("saisie vocale"),
    escape: () => (log.push("arrêter la saisie vocale"), listening),
    inField: () => inField,
  },
  meaning: { toggleRelated: () => void log.push("notes proches") },
  run: (action) => void action.catch((error: unknown) => log.push(`erreur ${String(error)}`)),
};
const connected = connectCommands(deps);

const picker = () => layout.picker;
const options = () => [...picker().querySelectorAll(".picker-option")].map((o) => o.textContent);
const press = (key: string, modifiers: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
  document.body.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  document.body.replaceChildren(root);
  if (picker().open) picker().close();
  log.length = 0;
  fullScreen = false;
  listening = false;
  inField = false;
  recentPaths = [];
  screen.show(workspaceScreen());
  columns = fakeColumns(["a.md", "b.md", "c.md"].reduce(noteOpened, columnsStarted));
  columns.panes.set(columns.columns().active, fakePane("c.md"));
});

describe("commandes de la palette", () => {
  it("chaque commande lance son action", async () => {
    const actions = commandActions(deps);
    for (const id of [
      "new-note",
      "new-note-from-template",
      "daily-note",
      "weekly-reporting",
      "new-research-notebook",
      "new-mind-map",
      "new-crm",
      "new-agenda-12",
      "new-folder",
      "toggle-focus",
      "toggle-typewriter",
      "toggle-outline",
      "toggle-related-notes",
      "toggle-claude-column",
      "toggle-codex-column",
      "toggle-full-screen",
      "toggle-side-panels",
      "split-column",
      "export-note",
      "print-note",
      "copy-note",
      "copy-markdown",
      "note-history",
      "voice-input",
      "correct-selection",
      "rephrase-selection",
      "summarize-selection",
      "show-trash",
      "open-settings",
      "switch-workspace",
      "add-workspace",
      "rename-workspace",
      "remove-workspace",
      "rebuild-index",
    ] as const)
      actions[id]();
    await settle();
    expect(log).toEqual([
      "nouvelle note",
      "depuis un modèle",
      "note du jour",
      "reporting de la semaine",
      "nouveau cahier",
      "nouvelle carte mentale",
      "nouveau CRM",
      "nouvel agenda 12",
      "nouveau dossier",
      "focus",
      "machine à écrire",
      "plan",
      "notes proches",
      "colonne Claude Code",
      "colonne Codex",
      "plein écran",
      "panneaux",
      "diviser",
      "exporter undefined",
      "imprimer undefined",
      "copier undefined",
      "copier en Markdown undefined",
      "historique undefined",
      "saisie vocale",
      "aide à l'écriture correct",
      "aide à l'écriture rephrase",
      "aide à l'écriture summarize",
      "corbeille",
      "réglages",
      "changer d'espace de travail",
      "ajouter un espace de travail",
      "renommer l'espace de travail",
      "retirer un espace de travail",
      "reconstruire l'index",
    ]);
  });

  it("« À propos » s'ouvre dans la fenêtre de choix ; son site s'ouvre dans le navigateur", async () => {
    commandActions(deps).about();
    expect(picker().open).toBe(true);
    expect(picker().className).toBe("about");
    picker().querySelector<HTMLAnchorElement>(".about-site")?.click();
    await settle();
    expect(log).toEqual(["navigateur https://malorean.net"]);
  });

  it("chercher met le curseur dans la recherche, ou dans la note", () => {
    const actions = commandActions(deps);
    const focus = vi.spyOn(layout.searchField, "focus");
    actions["search-workspace"]();
    expect(focus).toHaveBeenCalled();
    actions["find-in-note"]();
    expect(columns.open.activePane().editor.openFind).toHaveBeenCalled();
    const openReplace = vi.fn();
    Object.assign(columns.open.activePane().editor, { openReplace });
    actions["find-and-replace"]();
    expect(openReplace).toHaveBeenCalled();
  });

  it("rend aussi la palette, pour la barre des menus", () => {
    connected["command-palette"]();
    expect(picker().getAttribute("aria-label")).toBe("Palette de commandes");
    connected["show-trash"]();
    expect(log).toEqual(["corbeille"]);
  });

  it("les onglets se ferment et se parcourent dans la colonne active", async () => {
    const actions = commandActions(deps);
    actions["previous-tab"]();
    await settle();
    expect(activeNote(columns.columns())).toBe("b.md");
    actions["next-tab"]();
    await settle();
    expect(activeNote(columns.columns())).toBe("c.md");
    actions["close-tab"]();
    await settle();
    expect(columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual(["a.md", "b.md"]);
  });

  it("l'ouverture rapide propose les notes de tout l'espace de travail et ouvre la choisie", async () => {
    commandActions(deps)["quick-open"]();
    await settle();
    expect(picker().open).toBe(true);
    expect(picker().getAttribute("aria-label")).toBe("Ouvrir une note");
    const input = picker().querySelector("input") as HTMLInputElement;
    expect(input.placeholder).toBe("Titre de la note");
    expect(options()).toEqual(["Romevoyages", "Lyon"]);
    input.value = "zzz";
    input.dispatchEvent(new Event("input"));
    expect(picker().textContent).toContain("Aucune note ne correspond");
    input.value = "lyo";
    input.dispatchEvent(new Event("input"));
    picker().querySelector<HTMLElement>(".picker-option")?.click();
    await settle();
    expect(log).toEqual(["ouvrir lyon.md"]);
  });

  it("un nouvel onglet montre la note choisie après l'onglet actif, même déjà ouverte", async () => {
    commandActions(deps)["new-tab"]();
    await settle();
    expect(picker().getAttribute("aria-label")).toBe("Nouvel onglet");
    picker().querySelector<HTMLElement>(".picker-option")?.click();
    await settle();
    expect(columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual([
      "a.md",
      "b.md",
      "c.md",
      "rome.md",
    ]);
  });

  it("trier la liste propose les deux tris, marque celui en cours et applique le choisi", async () => {
    screen.show(workspaceScreen([], (now) => ({ ...now, order: "title" })));
    commandActions(deps)["sort-notes"]();
    expect(picker().getAttribute("aria-label")).toBe("Trier la liste");
    expect(options()).toEqual(["Date de modification", "Titreactuel"]);
    const input = picker().querySelector("input") as HTMLInputElement;
    expect(input.placeholder).toBe("Trier par");
    input.value = "zzz";
    input.dispatchEvent(new Event("input"));
    expect(picker().textContent).toContain("Aucun tri ne correspond");
    input.value = "modif";
    input.dispatchEvent(new Event("input"));
    picker().querySelector<HTMLElement>(".picker-option")?.click();
    await settle();
    expect(log).toEqual(["trier par modified"]);
  });

  it("l'ouverture rapide propose d'abord les notes récentes, tant que rien n'est tapé", async () => {
    recentPaths = ["lyon.md"];
    commandActions(deps)["quick-open"]();
    await settle();
    expect(options()).toEqual(["Lyon", "Romevoyages"]);
    const input = picker().querySelector("input") as HTMLInputElement;
    input.value = "o";
    input.dispatchEvent(new Event("input"));
    expect(options()).toEqual(["Romevoyages", "Lyon"]);
  });

  it("sur l'accueil, ni ouverture rapide ni palette", async () => {
    screen.show(welcome);
    commandActions(deps)["quick-open"]();
    press("p", { metaKey: true, shiftKey: true });
    await settle();
    expect(picker().open).toBe(false);
  });
});

describe("raccourcis clavier", () => {
  it("chaque raccourci lance sa commande et garde la touche", async () => {
    const keys: [string, KeyboardEventInit][] = [
      ["f", { metaKey: true, shiftKey: true }],
      ["t", { metaKey: true, shiftKey: true }],
      ["o", { metaKey: true, shiftKey: true }],
      ["f", { metaKey: true, ctrlKey: true }],
      ["0", { metaKey: true }],
      [",", { metaKey: true }],
      ["t", { metaKey: true, ctrlKey: true }],
      ["N", { metaKey: true, shiftKey: true }],
      ["J", { metaKey: true, shiftKey: true }],
      ["E", { metaKey: true, shiftKey: true }],
      ["n", { metaKey: true }],
    ];
    for (const [key, modifiers] of keys) expect(press(key, modifiers).defaultPrevented).toBe(true);
    await settle();
    expect(log).toEqual([
      "focus",
      "machine à écrire",
      "plan",
      "plein écran",
      "panneaux",
      "réglages",
      "diviser",
      "depuis un modèle",
      "note du jour",
      "changer d'espace de travail",
      "nouvelle note",
    ]);
  });

  it("Cmd+F ouvre la recherche de la note quand l'éditeur ne l'a pas prise", () => {
    expect(press("f", { metaKey: true }).defaultPrevented).toBe(true);
    expect(columns.open.activePane().editor.openFind).toHaveBeenCalled();
  });

  it("les raccourcis des onglets", async () => {
    press("Tab", { ctrlKey: true, shiftKey: true });
    await settle();
    expect(activeNote(columns.columns())).toBe("b.md");
    press("Tab", { ctrlKey: true });
    await settle();
    expect(activeNote(columns.columns())).toBe("c.md");
    expect(press("w", { metaKey: true }).defaultPrevented).toBe(true);
    await settle();
    expect(columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual(["a.md", "b.md"]);
    press("t", { metaKey: true });
    await settle();
    expect(picker().getAttribute("aria-label")).toBe("Nouvel onglet");
  });

  it("Cmd+E exporte la note de la colonne active", () => {
    expect(press("e", { metaKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["exporter undefined"]);
  });

  it("Cmd+P imprime la note de la colonne active", () => {
    expect(press("p", { metaKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["imprimer undefined"]);
  });

  it("Cmd+Maj+C copie en texte mis en forme la sélection ou la note de la colonne active", () => {
    expect(press("C", { metaKey: true, shiftKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["copier undefined"]);
  });

  it("Ctrl+Cmd+C copie en Markdown la sélection ou la note de la colonne active", () => {
    expect(press("c", { metaKey: true, ctrlKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["copier en Markdown undefined"]);
  });

  it("Cmd+Y ouvre l'historique de la note de la colonne active", () => {
    expect(press("y", { metaKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["historique undefined"]);
  });

  it("Ctrl+Cmd+K, R et U corrigent, reformulent et résument la sélection", () => {
    expect(press("k", { metaKey: true, ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press("r", { metaKey: true, ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press("u", { metaKey: true, ctrlKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual([
      "aide à l'écriture correct",
      "aide à l'écriture rephrase",
      "aide à l'écriture summarize",
    ]);
  });

  it("la mise en forme, la date du jour et l'ouverture du lien visent l'éditeur de la colonne active", () => {
    const actions = commandActions(deps);
    const { editor } = columns.open.activePane();
    for (const id of [
      "bold",
      "italic",
      "insert-link",
      "heading-1",
      "heading-2",
      "heading-3",
      "bullet-list",
      "numbered-list",
    ] as const) {
      actions[id]();
      expect(editor.format).toHaveBeenLastCalledWith(id);
    }
    expect(editor.format).toHaveBeenCalledTimes(8);
    actions["insert-date"]();
    expect(editor.insertToday).toHaveBeenCalledOnce();
    actions["open-link"]();
    expect(editor.openLinkAtCursor).toHaveBeenCalledOnce();
  });

  it("sans note montrée, la mise en forme, la date du jour et l'ouverture du lien ne font rien", () => {
    columns.panes.set(columns.columns().active, fakePane(null));
    const actions = commandActions(deps);
    const { editor } = columns.open.activePane();
    for (const id of ["bold", "heading-1", "numbered-list", "insert-date", "open-link"] as const)
      actions[id]();
    expect(editor.format).not.toHaveBeenCalled();
    expect(editor.insertToday).not.toHaveBeenCalled();
    expect(editor.openLinkAtCursor).not.toHaveBeenCalled();
  });

  it("Cmd+B met en gras dans la colonne active, même hors de l'éditeur", () => {
    expect(press("b", { metaKey: true }).defaultPrevented).toBe(true);
    expect(columns.open.activePane().editor.format).toHaveBeenCalledWith("bold");
  });

  it("dans un autre champ de saisie, la mise en forme ne touche pas la note, ni par le menu", () => {
    const fields = [
      document.createElement("input"),
      document.createElement("textarea"),
      Object.assign(document.createElement("div"), { contentEditable: "true" }),
    ];
    const keys: [string, KeyboardEventInit][] = [
      ["b", { metaKey: true }],
      ["i", { metaKey: true }],
      ["k", { metaKey: true }],
      ["1", { metaKey: true }],
      ["D", { metaKey: true, shiftKey: true }],
    ];
    for (const field of fields) {
      root.append(field);
      for (const [key, modifiers] of keys) {
        const event = new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...modifiers,
        });
        field.dispatchEvent(event);
        // Prise par l'interface, la touche ne passe pas non plus à la barre des menus.
        expect(event.defaultPrevented).toBe(true);
      }
    }
    const { editor } = columns.open.activePane();
    expect(editor.format).not.toHaveBeenCalled();
    expect(editor.insertToday).not.toHaveBeenCalled();
  });

  it("dans un autre champ de saisie, les autres raccourcis restent valables", () => {
    const field = document.createElement("input");
    root.append(field);
    field.dispatchEvent(
      new KeyboardEvent("keydown", { key: "e", metaKey: true, bubbles: true, cancelable: true }),
    );
    expect(log).toEqual(["exporter undefined"]);
  });

  it("dans l'éditeur, une touche de mise en forme qu'il n'a pas prise vise la note", () => {
    const editorArea = document.createElement("div");
    editorArea.className = "cm-editor";
    const content = Object.assign(document.createElement("div"), { contentEditable: "true" });
    editorArea.append(content);
    root.append(editorArea);
    content.dispatchEvent(
      new KeyboardEvent("keydown", { key: "b", metaKey: true, bubbles: true, cancelable: true }),
    );
    expect(columns.open.activePane().editor.format).toHaveBeenCalledWith("bold");
  });

  it("Cmd+O ouvre l'ouverture rapide", async () => {
    press("o", { metaKey: true });
    await settle();
    expect(picker().getAttribute("aria-label")).toBe("Ouvrir une note");
  });

  it("Ctrl+Maj+D lance la saisie vocale, où que soit le curseur", () => {
    expect(press("D", { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual(["saisie vocale"]);
    // Cmd+Maj+D reste la date du jour.
    log.length = 0;
    press("d", { metaKey: true, shiftKey: true });
    expect(log).toEqual([]);
    expect(columns.open.activePane().editor.insertToday).toHaveBeenCalled();
  });

  it("le raccourci choisi pour la saisie vocale la lance, l'ancien non, et la palette le montre", async () => {
    // Une bascule ne bascule qu'une fois par pression : la pression du test précédent doit être loin.
    await new Promise((resolve) => setTimeout(resolve, SHORTCUT_ONCE_MS + 20));
    chooseShortcut("voice-input", "Ctrl+Maj+E");
    try {
      expect(press("E", { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true);
      expect(log).toEqual(["saisie vocale"]);
      log.length = 0;
      expect(press("D", { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
      expect(log).toEqual([]);
      press("p", { metaKey: true, shiftKey: true });
      expect(options()).toContain("Saisie vocaleCtrl+Maj+E");
    } finally {
      chooseShortcut("voice-input", null);
    }
  });

  it("Échap arrête d'abord la saisie vocale en cours, sans toucher au plein écran ni au filtre", () => {
    listening = true;
    fullScreen = true;
    tagFilter = true;
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(log).toEqual(["arrêter la saisie vocale"]);
    fullScreen = false;
    tagFilter = false;
  });

  it("Échap quitte le plein écran, sinon retire le filtre par étiquette, sinon ne sert pas", () => {
    expect(press("Escape").defaultPrevented).toBe(false);
    expect(log).toEqual([
      "arrêter la saisie vocale",
      "quitter le plein écran",
      "retirer le filtre",
    ]);
    log.length = 0;
    tagFilter = true;
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(log).toEqual([
      "arrêter la saisie vocale",
      "quitter le plein écran",
      "retirer le filtre",
    ]);
    log.length = 0;
    fullScreen = true;
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(log).toEqual(["arrêter la saisie vocale", "quitter le plein écran"]);
    fullScreen = false;
    tagFilter = false;
  });

  it("une touche déjà prise, ou une fenêtre ouverte, n'est pas servie une seconde fois", () => {
    const taken = new KeyboardEvent("keydown", {
      key: "f",
      metaKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    taken.preventDefault();
    document.body.dispatchEvent(taken);
    layout.settings.showModal();
    press("f", { metaKey: true, shiftKey: true });
    layout.settings.close();
    expect(press("x", { metaKey: true }).defaultPrevented).toBe(false);
    expect(log).toEqual([]);
  });

  it("la palette propose chaque commande et lance la choisie", async () => {
    press("p", { metaKey: true, shiftKey: true });
    expect(picker().getAttribute("aria-label")).toBe("Palette de commandes");
    const input = picker().querySelector("input") as HTMLInputElement;
    expect(input.placeholder).toBe("Nom de la commande");
    expect(options()).toHaveLength(COMMANDS.length);
    expect(options()[0]).toBe("Ouvrir une noteCmd+O");
    input.value = "zzz";
    input.dispatchEvent(new Event("input"));
    expect(picker().textContent).toContain("Aucune commande ne correspond");
    input.value = "Corbeille";
    input.dispatchEvent(new Event("input"));
    picker().querySelector<HTMLElement>(".picker-option")?.click();
    await settle();
    expect(log).toEqual(["corbeille"]);
  });
});
