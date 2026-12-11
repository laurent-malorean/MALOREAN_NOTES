// L'écran sur la zone de contenu (design system § 5.1) : ouvrir ou mener aux réglages, marquer l'entrée, se fermer sur
// une autre note ou un clic d'une autre entrée, et ignorer une réponse tardive (réglages ou lecture dépassés, fermeture,
// autre espace de travail).
import { describe, expect, it } from "vitest";
import { recordedScreen, settle, workspaceScreen } from "../../test-support/app-fixture";
import { type Columns, columnsStarted, noteOpened } from "../state/columns";
import { welcome, workspaceOpened } from "../state/screen";
import { ContentScreen, workspaceOf } from "./content-screen";
import "../theme.css";
import "../style.css";

interface Options {
  active?: boolean;
  /** Les réglages attendent qu'on les libère. */
  heldSettings?: boolean;
}

/** Une réponse retenue, libérée par le test. */
function held<T>() {
  const answers: ((value: T) => void)[] = [];
  const ask = () => new Promise<T>((answer) => answers.push(answer));
  return { ask, answers };
}

function setup(options: Options = {}) {
  const log: string[] = [];
  const { screen } = recordedScreen(workspaceScreen());
  const area = document.createElement("section");
  area.className = "main-area";
  const editor = document.createElement("div");
  const folders = document.createElement("aside");
  folders.className = "folders";
  folders.innerHTML = `<button data-inbox></button><button data-in-out></button><button data-favorites></button>
    <button data-recent></button><nav class="folders-list"><button class="folder-item"></button></nav>
    <nav class="tags-list"><button class="tag-item"></button></nav><button data-trash></button>
    <button data-settings></button>`;
  const entry = folders.querySelector("[data-inbox]") as HTMLButtonElement;
  area.append(folders, editor);
  document.body.replaceChildren(area);
  const columns = { now: noteOpened(columnsStarted, "Lecture.md") as Columns };
  const settings = held<boolean>();
  const element = document.createElement("section");
  const contentScreen: ContentScreen = new ContentScreen(
    {
      screen,
      settings: { openCategory: (name) => log.push(`réglages ${name}`) },
      columns: { current: () => columns.now },
      ...{ area, folders, editor, entry },
    },
    {
      category: "Inbox",
      active: () =>
        options.heldSettings ? settings.ask() : Promise.resolve(options.active ?? true),
      reload: async () => {
        log.push("relire");
        contentScreen.show(element);
      },
      closed: () => log.push("fermé"),
    },
  );
  return { contentScreen, log, screen, area, folders, editor, entry, columns, element, settings };
}

const otherWorkspace = () => workspaceOpened({ name: "Autre", path: "/autre" }, [], []);

describe("écran sur la zone de contenu : ouvrir", () => {
  it("activé : l'écran se pose une fois sur la zone de contenu, l'entrée est marquée", async () => {
    const t = setup();
    expect(await t.contentScreen.open()).toBe(true);
    expect(await t.contentScreen.open()).toBe(true);
    expect(t.log).toEqual(["relire", "relire"]);
    expect(t.editor.querySelectorAll(".content-screen")).toHaveLength(1);
    expect(t.element.hidden).toBe(false);
    expect(t.contentScreen.isShown()).toBe(true);
    expect(t.contentScreen.shownIn()).toBe("Notes");
    expect(t.entry.classList.contains("selected")).toBe(true);
    expect(t.entry.getAttribute("aria-current")).toBe("page");
    expect(t.area.classList.contains("content-screen-shown")).toBe(true);
    expect(getComputedStyle(t.element).position).toBe("absolute");
  });

  it("pas activé : les réglages s'ouvrent sur sa catégorie, sans écran", async () => {
    const t = setup({ active: false });
    expect(await t.contentScreen.open()).toBe(false);
    expect(t.log).toEqual(["réglages Inbox"]);
    expect(t.contentScreen.isShown()).toBe(false);
    expect(t.contentScreen.shownIn()).toBeNull();
  });

  it("sans espace de travail, rien ne se passe", async () => {
    const t = setup();
    t.screen.show(welcome);
    expect(await t.contentScreen.open()).toBe(false);
    expect(t.log).toEqual([]);
    expect(workspaceOf(t.screen)).toBeNull();
  });

  it("des réglages arrivés après une fermeture, une autre ouverture ou un autre espace sont ignorés", async () => {
    const t = setup({ heldSettings: true });
    const closed = t.contentScreen.open();
    t.contentScreen.close();
    t.settings.answers[0]?.(true);
    expect(await closed).toBe(false);
    const first = t.contentScreen.open();
    const second = t.contentScreen.open();
    t.settings.answers[2]?.(true);
    t.settings.answers[1]?.(true);
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(t.log).toEqual(["fermé", "relire"]);
    const u = setup({ heldSettings: true });
    const moved = u.contentScreen.open();
    u.screen.show(otherWorkspace());
    u.settings.answers[0]?.(false);
    expect(await moved).toBe(false);
    expect(u.log).toEqual([]);
  });
});

describe("écran sur la zone de contenu : lire", () => {
  it("seule la dernière lecture est rendue ; une lecture sans écran n'est pas faite", async () => {
    const t = setup();
    expect(await t.contentScreen.read(async () => 1)).toBeNull();
    await t.contentScreen.open();
    const answers = held<number>();
    const first = t.contentScreen.read(answers.ask);
    const second = t.contentScreen.read(answers.ask);
    answers.answers[1]?.(2);
    answers.answers[0]?.(1);
    expect(await first).toBeNull();
    expect(await second).toBe(2);
  });

  it("une lecture arrivée après la fermeture est ignorée", async () => {
    const t = setup();
    await t.contentScreen.open();
    const answers = held<number>();
    const reading = t.contentScreen.read(answers.ask);
    t.contentScreen.close();
    answers.answers[0]?.(1);
    expect(await reading).toBeNull();
  });

  it("une lecture arrivée après un changement d'espace de travail ferme l'écran", async () => {
    const t = setup();
    await t.contentScreen.open();
    const answers = held<number>();
    const reading = t.contentScreen.read(answers.ask);
    t.screen.show(otherWorkspace());
    answers.answers[0]?.(1);
    expect(await reading).toBeNull();
    expect(t.element.hidden).toBe(true);
    expect(t.entry.hasAttribute("aria-current")).toBe(false);
    expect(t.log).toEqual(["relire", "fermé"]);
  });
});

describe("écran sur la zone de contenu : fermer", () => {
  it("une autre note montrée ferme l'écran ; les mêmes colonnes le laissent", async () => {
    const t = setup();
    await t.contentScreen.open();
    t.contentScreen.follow(t.columns.now);
    expect(t.element.hidden).toBe(false);
    t.contentScreen.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(t.element.hidden).toBe(true);
    expect(t.contentScreen.isShown()).toBe(false);
    expect(t.contentScreen.shownIn()).toBeNull();
    expect(t.entry.classList.contains("selected")).toBe(false);
    expect(t.area.classList.contains("content-screen-shown")).toBe(false);
    expect(t.log).toEqual(["relire", "fermé"]);
  });

  it("un clic sur une autre entrée de la barre latérale ferme l'écran ; sur la sienne ou les réglages, non", async () => {
    const closing = [
      "[data-in-out]",
      "[data-favorites]",
      "[data-recent]",
      "[data-trash]",
      ".folder-item",
      ".tag-item",
    ];
    for (const selector of closing) {
      const t = setup();
      await t.contentScreen.open();
      t.entry.click();
      t.folders.querySelector<HTMLElement>("[data-settings]")?.click();
      expect(t.element.hidden, selector).toBe(false);
      t.folders.querySelector<HTMLElement>(selector)?.click();
      expect(t.element.hidden, selector).toBe(true);
    }
  });

  it("fermer un autre écran qui n'est pas montré laisse la marque de celui qui l'est", async () => {
    const t = setup();
    const other = new ContentScreen(
      {
        screen: t.screen,
        settings: { openCategory: () => undefined },
        columns: { current: () => t.columns.now },
        ...{ area: t.area, folders: t.folders, editor: t.editor },
        entry: t.folders.querySelector("[data-in-out]") as HTMLElement,
      },
      {
        category: "IN/OUT",
        active: async () => true,
        reload: async () => undefined,
        closed: () => undefined,
      },
    );
    await t.contentScreen.open();
    other.close();
    other.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(t.area.classList.contains("content-screen-shown")).toBe(true);
    expect(t.entry.getAttribute("aria-current")).toBe("page");
  });

  it("une ouverture en route est abandonnée par une note qui s'ouvre", async () => {
    const t = setup({ heldSettings: true });
    const opening = t.contentScreen.open();
    await settle();
    t.contentScreen.follow(noteOpened(t.columns.now, "Autre.md"));
    t.settings.answers[0]?.(true);
    expect(await opening).toBe(false);
    expect(t.editor.querySelector(".content-screen")).toBeNull();
  });
});
