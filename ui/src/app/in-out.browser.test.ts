// L'IN/OUT de l'application (spécification `doc/specs/in-out.md`) : l'entrée ouvre l'écran ou les réglages, l'écran se
// ferme quand une note s'ouvre, ajouter, modifier et supprimer passent par Rust puis relisent ; une réponse arrivée
// après un autre choix, une fermeture ou un changement d'espace de travail est ignorée.
import { describe, expect, it } from "vitest";
import { recordedScreen, settle, workspaceScreen } from "../../test-support/app-fixture";
import { inOrOut, inOutOf } from "../../test-support/in-out-fixture";
import type { InOutItem, InOutPeriodItem, InOutSettingsItem } from "../bridge";
import { type Columns, columnsStarted, noteOpened } from "../state/columns";
import { welcome, workspaceOpened } from "../state/screen";
import { createInOut } from "./in-out";
import "../theme.css";
import "../style.css";

interface Options {
  active?: boolean;
  failing?: string;
  /** Les lectures attendent qu'on les libère, dans l'ordre choisi. */
  held?: boolean;
}

function setup(options: Options = {}) {
  const log: string[] = [];
  const errors: string[] = [];
  const messages: { text: string; run?: () => Promise<unknown> }[] = [];
  let settings: InOutSettingsItem = {
    active: options.active ?? true,
    weights: { small: 1, medium: 3, large: 10 },
  };
  const pending: { period: InOutPeriodItem | null; answer: (item: InOutItem) => void }[] = [];
  const { screen } = recordedScreen(workspaceScreen());
  const area = document.createElement("section");
  const editor = document.createElement("div");
  const folders = document.createElement("aside");
  folders.innerHTML = `<button data-in-out></button><button data-favorites></button>
    <button data-recent></button><nav class="folders-list"><button class="folder-item"></button></nav>
    <nav class="tags-list"><button class="tag-item"></button></nav><button data-trash></button>
    <button data-settings></button>`;
  const entry = folders.querySelector("[data-in-out]") as HTMLButtonElement;
  const picker = document.createElement("dialog");
  area.append(folders, editor);
  document.body.replaceChildren(area, picker);
  const columns = { now: noteOpened(columnsStarted, "Lecture.md") as Columns };
  const kept = new Map<string, string>();
  const fail = (name: string) => {
    if (options.failing === name) throw { message: `${name} refusé` };
  };
  const inOut = createInOut({
    backend: {
      inOutSettings: async () => (fail("réglages"), settings),
      setInOutSettings: async (next) => {
        fail("régler");
        log.push(`régler ${next.active}`);
        settings = next;
        return null;
      },
      readInOut: (period) => {
        log.push(`lire ${JSON.stringify(period)}`);
        if (!options.held) return Promise.resolve(inOutOf());
        return new Promise((answer) => pending.push({ period, answer }));
      },
      addInOrOut: async (draft) => {
        fail("ajouter");
        log.push(`ajouter ${draft.title}`);
        return { path: `IN-OUT/${draft.title}.md`, title: draft.title } as never;
      },
      changeInOrOut: async (path) => (log.push(`modifier ${path}`), null),
      deleteInOrOut: async (path) => (log.push(`supprimer ${path}`), `.trash/${path}`),
      restoreNote: async (path) => (log.push(`restaurer ${path}`), null as never),
      listLinkable: async () => [
        { path: "Serveur.md", title: "Serveur", folder: "", contentType: "note", link: "Serveur" },
      ],
    },
    screen,
    settings: { openCategory: (name) => log.push(`réglages ${name}`) },
    columns: { current: () => columns.now },
    ...{ area, folders, editor, entry, picker },
    storage: {
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, value) => void kept.set(key, value),
      removeItem: () => undefined,
    },
    open: (path) => log.push(`ouvrir ${path}`),
    show: (text, _kind, action) => messages.push({ text, run: action && (() => action.run()) }),
    error: (error) => errors.push((error as { message: string }).message),
    run: (action) => void action.catch((error: { message: string }) => errors.push(error.message)),
  });
  const shown = () => editor.querySelector<HTMLElement>(".in-out-screen");
  const button = (name: string) =>
    [...document.querySelectorAll("button")].find((b) =>
      b.textContent?.trim().startsWith(name),
    ) as HTMLButtonElement;
  const choice = (name: string) =>
    [...document.querySelectorAll(".segmented-option")]
      .find((label) => label.textContent?.trim() === name)
      ?.querySelector("input") as HTMLInputElement;
  return {
    inOut,
    log,
    errors,
    messages,
    pending,
    screen,
    area,
    folders,
    columns,
    editor,
    entry,
    picker,
    kept,
    shown,
    button,
    choice,
  };
}

describe("l'IN/OUT : l'entrée de la barre latérale", () => {
  it("activé : l'écran se pose sur la zone de contenu, l'entrée est marquée", async () => {
    const t = setup();
    await t.inOut.open();
    expect(t.log).toEqual(["lire null"]);
    expect(t.shown()?.hidden).toBe(false);
    expect(t.shown()?.getAttribute("aria-label")).toBe("IN/OUT");
    expect(t.entry.getAttribute("aria-current")).toBe("page");
  });

  it("pas activé : les réglages s'ouvrent sur la catégorie « IN/OUT », sans écran", async () => {
    const t = setup({ active: false });
    await t.inOut.open();
    expect(t.log).toEqual(["réglages IN/OUT"]);
    expect(t.shown()).toBeNull();
  });

  it("sans espace de travail, rien ne se passe", async () => {
    const t = setup();
    t.screen.show(welcome);
    await t.inOut.open();
    expect(t.log).toEqual([]);
    expect(t.inOut.settingsGroups()).toEqual([]);
  });

  it("une note qui s'ouvre ferme l'écran ; sans écran, rien ne change", async () => {
    const t = setup();
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    await t.inOut.open();
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(t.shown()?.hidden).toBe(true);
    expect(t.entry.hasAttribute("aria-current")).toBe(false);
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
  });

  it("écran montré : la liste des notes s'efface et seule l'entrée « IN/OUT » est en évidence", async () => {
    const t = setup();
    await t.inOut.open();
    expect(t.area.classList.contains("content-screen-shown")).toBe(true);
    expect(t.entry.classList.contains("selected")).toBe(true);
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(t.area.classList.contains("content-screen-shown")).toBe(false);
    expect(t.entry.classList.contains("selected")).toBe(false);
  });

  it("les colonnes relues sans autre note montrée (un fichier écrit, relu du disque) gardent l'écran", async () => {
    const t = setup();
    await t.inOut.open();
    t.inOut.follow({ ...t.columns.now });
    t.button("+ IN").click();
    expect(document.querySelector(".action-window")).not.toBeNull();
    t.inOut.follow({ ...t.columns.now });
    expect(t.shown()?.hidden).toBe(false);
    expect(document.querySelector(".action-window")).not.toBeNull();
    t.inOut.follow({ ...t.columns.now, active: 99 });
    expect(t.shown()?.hidden).toBe(true);
  });

  it("la note déjà montrée sous l'écran, demandée de nouveau (recherche, lien), ferme l'écran", async () => {
    const t = setup();
    await t.inOut.open();
    t.inOut.noteOpened();
    expect(t.shown()?.hidden).toBe(true);
  });

  it("un clic sur Favoris, Récentes, un dossier, une étiquette ou la corbeille ferme l'écran ; pas les réglages", async () => {
    const t = setup();
    const click = (selector: string) =>
      (t.folders.querySelector(selector) as HTMLButtonElement).click();
    await t.inOut.open();
    click("[data-settings]");
    click("[data-in-out]");
    expect(t.shown()?.hidden).toBe(false);
    for (const selector of [
      "[data-favorites]",
      "[data-recent]",
      ".folder-item",
      ".tag-item",
      "[data-trash]",
    ]) {
      await t.inOut.open();
      expect(t.shown()?.hidden, selector).toBe(false);
      click(selector);
      expect(t.shown()?.hidden, selector).toBe(true);
    }
  });

  it("une lecture arrivée après la fermeture n'est pas montrée", async () => {
    const t = setup({ held: true });
    const opening = t.inOut.open();
    await settle();
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    t.pending[0]?.answer(inOutOf());
    await opening;
    expect(t.shown()).toBeNull();
  });

  it("un autre espace de travail ouvert pendant la lecture : l'écran ne s'ouvre pas", async () => {
    const t = setup({ held: true });
    const opening = t.inOut.open();
    await settle();
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    t.pending[0]?.answer(inOutOf());
    await opening;
    expect(t.shown()).toBeNull();
  });

  it("un autre espace de travail ouvert pendant la lecture des réglages : rien ne s'ouvre", async () => {
    const t = setup();
    const opening = t.inOut.open();
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    await opening;
    expect(t.log).toEqual([]);
  });
});

describe("l'IN/OUT : l'écran", () => {
  it("la période choisie est gardée et relue ; seule la dernière réponse est montrée", async () => {
    const t = setup({ held: true });
    const opening = t.inOut.open();
    await settle();
    t.pending[0]?.answer(inOutOf());
    await opening;
    t.choice("3 mois").click();
    t.choice("6 mois").click();
    expect(t.kept.get("malorean.in-out-period")).toBe("rolling:6");
    t.pending[2]?.answer(inOutOf({ years: [2026, 2025, 2024] }));
    t.pending[1]?.answer(inOutOf({ years: [2026] }));
    await settle();
    expect(t.editor.querySelectorAll(".in-out-years option")).toHaveLength(3);
    expect(t.log.slice(1)).toEqual([
      'lire {"kind":"rolling","months":3}',
      'lire {"kind":"rolling","months":6}',
    ]);
  });

  it("la période gardée revient à l'ouverture suivante", async () => {
    const t = setup();
    t.kept.set("malorean.in-out-period", "year:2025");
    const again = createInOutFrom(t);
    await again.open();
    expect(t.log).toEqual(['lire {"kind":"year","year":2025}']);
  });

  it("le filtre ne relit rien ; un fichier illisible s'ouvre comme une note", async () => {
    const t = setup();
    await t.inOut.open();
    t.choice("OUT").click();
    expect(t.editor.querySelectorAll(".in-out-row")).toHaveLength(1);
    expect(t.log).toEqual(["lire null"]);
  });

  it("ajouter : la fenêtre, l'écriture, puis une relecture", async () => {
    const t = setup();
    await t.inOut.open();
    t.button("+ IN").click();
    t.button("+ OUT").click();
    expect(document.querySelectorAll(".action-window")).toHaveLength(1);
    const title = document.querySelector<HTMLInputElement>("#in-out-title") as HTMLInputElement;
    title.value = "Panne";
    t.button("Choisir une note").click();
    await settle();
    await settle();
    const choice = t.picker.querySelector<HTMLElement>('[role="option"]');
    choice?.click();
    await settle();
    t.button("Ajouter").click();
    await settle();
    await settle();
    expect(t.log).toEqual(["lire null", "ajouter Panne", "lire null"]);
    expect(document.querySelector(".action-window")).toBeNull();
  });

  it("une écriture refusée est montrée, la fenêtre reste ouverte", async () => {
    const t = setup({ failing: "ajouter" });
    await t.inOut.open();
    t.button("+ IN").click();
    (document.querySelector("#in-out-title") as HTMLInputElement).value = "Panne";
    t.button("Ajouter").click();
    await settle();
    expect(t.errors).toEqual(["ajouter refusé"]);
    expect(document.querySelector(".action-window")).not.toBeNull();
  });

  it("modifier passe le chemin ; une note qui s'ouvre ferme aussi la fenêtre", async () => {
    const t = setup();
    await t.inOut.open();
    (t.editor.querySelector(".in-out-row") as HTMLButtonElement).click();
    t.button("Enregistrer").click();
    await settle();
    expect(t.log).toContain(`modifier ${inOrOut().path}`);
    (t.editor.querySelector(".in-out-row") as HTMLButtonElement).click();
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(document.querySelector(".action-window")).toBeNull();
  });

  it("supprimer met à la corbeille, le dit, et « Annuler » le remet puis relit", async () => {
    const t = setup();
    await t.inOut.open();
    (t.editor.querySelector(".in-out-row") as HTMLButtonElement).click();
    t.button("Supprimer").click();
    await settle();
    expect(t.messages.map((m) => m.text)).toEqual(["« Signé » mis à la corbeille"]);
    await t.messages[0]?.run?.();
    expect(t.log).toEqual([
      "lire null",
      `supprimer ${inOrOut().path}`,
      "lire null",
      `restaurer .trash/${inOrOut().path}`,
      "lire null",
    ]);
  });

  it("une suppression qui répond après la fermeture ne dit rien", async () => {
    const t = setup();
    await t.inOut.open();
    (t.editor.querySelector(".in-out-row") as HTMLButtonElement).click();
    t.button("Supprimer").click();
    t.inOut.follow(noteOpened(t.columns.now, "Autre.md"));
    await settle();
    expect(t.messages).toEqual([]);
  });
});

describe("l'IN/OUT : ses réglages", () => {
  it("activer pendant que l'écran est montré le relit ; désactiver le ferme", async () => {
    const t = setup();
    await t.inOut.open();
    const [group] = t.inOut.settingsGroups();
    document.body.append(group as HTMLElement);
    await settle();
    const box = group?.querySelector<HTMLInputElement>("#setting-inOutActive") as HTMLInputElement;
    box.click();
    await settle();
    expect(t.shown()?.hidden).toBe(true);
    box.click();
    await settle();
    expect(t.log).toEqual(["lire null", "régler false", "régler true"]);
  });

  it("un réglage refusé par Rust n'est pas gardé", async () => {
    const t = setup({ failing: "régler" });
    const [group] = t.inOut.settingsGroups();
    document.body.append(group as HTMLElement);
    await settle();
    const box = group?.querySelector<HTMLInputElement>("#setting-inOutActive") as HTMLInputElement;
    box.click();
    await settle();
    expect(box.checked).toBe(true);
    const other = setup({ failing: "régler", active: false });
    await other.inOut.open();
  });
});

/** Un second IN/OUT sur le même décor, pour lire la période gardée par le premier. */
function createInOutFrom(t: ReturnType<typeof setup>) {
  return createInOut({
    backend: {
      inOutSettings: async () => ({ active: true, weights: { small: 1, medium: 3, large: 10 } }),
      setInOutSettings: async () => null,
      readInOut: async (period) => (t.log.push(`lire ${JSON.stringify(period)}`), inOutOf()),
      addInOrOut: async () => ({}) as never,
      changeInOrOut: async () => null,
      deleteInOrOut: async () => "",
      restoreNote: async () => null as never,
      listLinkable: async () => [],
    },
    screen: t.screen,
    settings: { openCategory: () => undefined },
    columns: { current: () => t.columns.now },
    ...{ area: t.area, folders: t.folders, editor: t.editor, entry: t.entry, picker: t.picker },
    storage: {
      getItem: (key) => t.kept.get(key) ?? null,
      setItem: () => undefined,
      removeItem: () => undefined,
    },
    ...{
      open: () => undefined,
      show: () => undefined,
      error: () => undefined,
      run: () => undefined,
    },
  });
}
