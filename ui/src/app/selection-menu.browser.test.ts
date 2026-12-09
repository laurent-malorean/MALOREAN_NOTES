// Le menu de la sélection (clic droit sur du texte sélectionné) : les choix de l'aide à l'écriture, puis « Annoter ».
// Il ne s'ouvre qu'avec une sélection (sans sélection, avec Alt ou hors de l'éditeur : menu du Mac) ; le choix
// « Annoter » attend la cible que Rust donne et se grise, avec sa raison en bulle et au pied du menu, quand Rust refuse.
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { detailText } from "../bridge/error-message";
import type { AnnotationTargetItem, AssistantStatus } from "../bridge";
import { closeContextMenu } from "../components/assembled/context-menu";
import { createEditor } from "../editor/editor";
import type { Pane } from "../screens/note-pane";
import { selectionMenu } from "./selection-menu";

const MAC_MENU_HINT = "Alt+clic droit : menu du Mac (outils d'écriture d'Apple)";
const CHECKING = "Recherche de l'assistant d'écriture…";
const TEXT = "# Note\nUne fote ici.\nFin.";

interface Options {
  /** La réponse de Rust sur l'assistant ; jamais si `null`. */
  status?: AssistantStatus | null;
  /** La colonne ne s'annote pas (cahier, carte mentale, canvas, CRM). */
  available?: boolean;
}

/** Une colonne et son vrai éditeur ; Rust répond à la cible de la sélection quand on le décide. */
function setup({ status = { kind: "available" }, available = true }: Options = {}) {
  const columns = document.createElement("div");
  const dialog = document.createElement("dialog");
  const parent = document.createElement("div");
  columns.append(parent);
  document.body.replaceChildren(columns, dialog);
  const editor = createEditor(parent, () => {});
  editor.show(TEXT);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  const heard: string[] = [];
  const pane = {
    editor,
    note: () => "a.md",
    annotations: {
      available: () => available,
      begin: (from: number, to: number) => (heard.push(`début ${from} ${to}`), true),
      open: (id: string) => (heard.push(`ouvrir ${id}`), true),
      openAtCursor: () => false,
    },
  } as unknown as Pane;
  const targets: ((target: AnnotationTargetItem) => void)[] = [];
  const { assistant } = selectionMenu({
    backend: {
      assistantStatus: () => (status === null ? new Promise(() => {}) : Promise.resolve(status)),
      proposeRewriting: (action, selection) => {
        heard.push(`demander ${action} « ${selection} »`);
        return new Promise(() => {});
      },
      annotationTarget: () => new Promise((resolve) => targets.push(resolve)),
    },
    columns: { activePane: () => pane, panes: () => new Map([[0, pane]]) },
    layout: { columns, confirmation: dialog },
    show: (message, kind) => heard.push(`message${kind ? ` [${kind}]` : ""} ${message}`),
    error: (error) => heard.push(`erreur ${(error as Error).message}`),
  });
  const select = (from: number, to: number) =>
    view?.dispatch({ selection: { anchor: from, head: to } });
  const rightClick = (target: Element, init: MouseEventInit = {}) => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };
  const content = parent.querySelector(".cm-content") as HTMLElement;
  return {
    ...{ assistant, editor, heard, select, rightClick, content, columns },
    /** Rust répond à la cible demandée, la plus ancienne par défaut. */
    answer: (target: AnnotationTargetItem = { kind: "new", from: 7, to: 20 }, index = 0) =>
      targets[index]?.(target),
    asked: () => targets.length,
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];
const menuEntries = () => buttons().map((b) => [b.textContent, b.disabled]);
const menuNote = () => document.querySelector(".context-menu-note")?.textContent;

afterEach(() => closeContextMenu());

describe("menu de la sélection : l'aide à l'écriture", () => {
  it("le clic droit sur une sélection propose les trois actions puis Annoter, et comment retrouver le menu du Mac", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    const event = t.rightClick(t.content, { clientX: 30, clientY: 40 });
    expect(event.defaultPrevented).toBe(true);
    t.answer();
    await settle();
    expect(menuEntries()).toEqual([
      ["Corriger", false],
      ["Reformuler", false],
      ["Résumer", false],
      ["AnnoterCmd+Maj+M", false],
    ]);
    expect(menuNote()).toBe(MAC_MENU_HINT);
    expect(document.querySelector<HTMLElement>(".context-menu")?.style.left).toBe("30px");
  });

  it("chaque choix a son icône, dans une colonne alignée, toutes différentes", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer();
    await settle();
    const columns = [...document.querySelectorAll(".context-menu button .context-menu-icon")];
    expect(columns.map((column) => column.querySelectorAll("svg").length)).toEqual([1, 1, 1, 1]);
    const paths = columns.map((column) => column.querySelector("path")?.getAttribute("d"));
    expect(new Set(paths).size).toBe(4);
  });

  it("le choix d'une action de l'aide à l'écriture la lance sur la sélection", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer();
    await settle();
    buttons()[1]?.click();
    expect(t.heard).toEqual(["demander rephrase « Une fote ici. »"]);
  });

  it("sans sélection, Alt enfoncée, ou hors d'un éditeur, laisse le menu du Mac sans rien demander à Rust", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(3, 3);
    expect(t.rightClick(t.content).defaultPrevented).toBe(false);
    t.select(7, 20);
    expect(t.rightClick(t.content, { altKey: true }).defaultPrevented).toBe(false);
    expect(t.rightClick(t.columns).defaultPrevented).toBe(false);
    await settle();
    expect(menuEntries()).toEqual([]);
    expect(t.asked()).toBe(0);
  });

  it("grise les actions tant qu'on ne sait pas si l'assistant peut répondre", async () => {
    const t = setup({ status: null });
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer();
    await settle();
    expect(menuEntries().map(([, disabled]) => disabled)).toEqual([true, true, true, false]);
    expect(menuNote()).toBe(`${CHECKING}\n${MAC_MENU_HINT}`);
  });

  it("grise les actions et dit pourquoi sur un Mac où l'assistant ne peut pas répondre, Annoter restant libre", async () => {
    const t = setup({ status: { kind: "unavailable", text: detailText("Mac non compatible") } });
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer();
    await settle();
    expect(menuEntries().map(([, disabled]) => disabled)).toEqual([true, true, true, false]);
    expect(menuNote()).toBe(`Mac non compatible\n${MAC_MENU_HINT}`);
  });
});

describe("menu de la sélection : Annoter", () => {
  it("la cible neuve rendue par Rust ouvre la carte neuve sur son passage", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer({ kind: "new", from: 8, to: 19 });
    await settle();
    buttons()[3]?.click();
    expect(t.heard).toEqual(["début 8 19"]);
  });

  it("une sélection qui est un passage annoté ouvre la carte de son annotation", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer({ kind: "annotated", id: "a-1111" });
    await settle();
    buttons()[3]?.click();
    expect(t.heard).toEqual(["ouvrir a-1111"]);
  });

  it("un refus grise Annoter, sa raison en bulle d'aide et au pied du menu, avant l'indication du menu du Mac", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer({ kind: "refused", reason: "notInOneBlock" });
    await settle();
    const annotate = buttons()[3] as HTMLButtonElement;
    expect(annotate.disabled).toBe(true);
    expect(annotate.title).toBe("Sélectionnez un passage dans un seul paragraphe");
    expect(menuNote()).toBe(`Sélectionnez un passage dans un seul paragraphe\n${MAC_MENU_HINT}`);
  });

  it("le pied du menu dit la raison de l'aide à l'écriture, puis celle d'Annoter, puis le menu du Mac", async () => {
    const t = setup({ status: { kind: "unavailable", text: detailText("Mac non compatible") } });
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.answer({ kind: "refused", reason: "code" });
    await settle();
    expect(menuNote()).toBe(`Mac non compatible\nLe code ne s'annote pas\n${MAC_MENU_HINT}`);
  });

  it("dans un contenu qui ne s'annote pas, le menu n'a pas Annoter et Rust n'est pas interrogé", async () => {
    const t = setup({ available: false });
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    await settle();
    expect(menuEntries()).toEqual([
      ["Corriger", false],
      ["Reformuler", false],
      ["Résumer", false],
    ]);
    expect(menuNote()).toBe(MAC_MENU_HINT);
    expect(t.asked()).toBe(0);
  });

  it("le menu ne s'ouvre pas si la sélection a changé avant la réponse de Rust : un message le dit", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content);
    t.select(2, 5);
    t.answer();
    await settle();
    expect(menuEntries()).toEqual([]);
    expect(t.heard).toEqual([
      "message [info] La sélection a changé : sélectionnez de nouveau le passage",
    ]);
  });

  it("un second clic droit avant la réponse : seul le menu de la dernière demande s'ouvre", async () => {
    const t = setup();
    await t.assistant.status;
    t.select(7, 20);
    t.rightClick(t.content, { clientX: 10, clientY: 10 });
    t.rightClick(t.content, { clientX: 50, clientY: 60 });
    t.answer({ kind: "new", from: 1, to: 2 }, 0);
    await settle();
    expect(menuEntries()).toEqual([]);
    // La première demande est remplacée par la seconde, qui ouvre son menu : rien à dire.
    expect(t.heard).toEqual([]);
    t.answer(undefined, 1);
    await settle();
    expect(document.querySelectorAll(".context-menu")).toHaveLength(1);
    expect(document.querySelector<HTMLElement>(".context-menu")?.style.left).toBe("50px");
  });
});
