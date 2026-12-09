import { redo, undo } from "@codemirror/commands";
import { ChangeSet } from "@codemirror/state";
import { EditorView, runScopeHandlers } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  annotationsOf,
  annotationsShown,
  delayedAnnotations,
  type PendingRead,
} from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import { type AnnotationsOf, annotationChange } from ".";
import "../../theme.css";
import "../../style.css";

const BULLET = "- Le ==client a refusé==[^a-1111] hier.\n\nSuite.\n\n[^a-1111]: Prix ?\n";
const PARAGRAPH = "Le ==client a refusé==[^a-1111] hier.\n\nSuite.\n\n[^a-1111]: Prix ?\n";
/** Juste après « client », au milieu du passage. */
const MIDDLE = BULLET.indexOf(" a refusé");
const MIDDLE_PARAGRAPH = PARAGRAPH.indexOf(" a refusé");

async function mount(content: string, readAnnotations: AnnotationsOf = annotationsOf) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, { readAnnotations });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  await annotationsShown();
  return { parent, editor, view };
}

/** Un éditeur dont la lecture ne répond que sur demande ; la première lecture de la note est rendue. */
async function mountDelayed(content: string) {
  const { read, requests } = delayedAnnotations();
  const mounted = await mount(content, read);
  for (const pending of requests.splice(0)) pending.respond();
  await annotationsShown();
  return { ...mounted, requests };
}

function enter(view: EditorView, at: number) {
  view.dispatch({ selection: { anchor: at } });
  return runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor");
}

/** Colle `text` au curseur placé en `at`, comme Cmd+V. */
function paste(view: EditorView, at: number, text: string) {
  view.dispatch({ selection: { anchor: at } });
  const transfer = new DataTransfer();
  transfer.setData("text/plain", text);
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: transfer });
  view.contentDOM.dispatchEvent(event);
}

const ids = (editor: { annotations: { read(): { annotations: { id: string }[] } | null } }) =>
  editor.annotations.read()?.annotations.map((annotation) => annotation.id);
const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);
const last = (requests: PendingRead[]) => requests.at(-1) as PendingRead;

describe("un passage devenu invalide par la frappe", () => {
  it("retire, après la lecture de Rust, l'annotation d'une puce coupée en deux par Entrée", async () => {
    const { parent, editor, view } = await mount(BULLET);
    enter(view, MIDDLE);
    await annotationsShown();
    expect(editor.content()).toBe("- Le client\n-  a refusé hier.\n\nSuite.\n");
    expect(ids(editor)).toEqual([]);
    expect(passages(parent)).toEqual([]);
  });

  it("garde l'annotation d'un paragraphe où Entrée ne fait qu'un retour à la ligne", async () => {
    const { parent, editor, view } = await mount(PARAGRAPH);
    enter(view, MIDDLE_PARAGRAPH);
    await annotationsShown();
    expect(editor.content()).toContain("==client\na refusé==[^a-1111]");
    expect(editor.content()).toContain("[^a-1111]: Prix ?");
    expect(ids(editor)).toEqual(["a-1111"]);
    expect(passages(parent)).toEqual(["client", "a refusé"]);
  });

  it("garde l'annotation d'une citation qu'Entrée continue : chaque ligne garde son chevron, Rust la lit encore", async () => {
    const note = `> ${PARAGRAPH}`;
    const { editor, view } = await mount(note);
    enter(view, note.indexOf(" a refusé"));
    await annotationsShown();
    expect(editor.content()).toContain("> Le ==client\n>  a refusé==[^a-1111]");
    expect(ids(editor)).toEqual(["a-1111"]);
  });

  it("retire l'annotation d'un paragraphe coupé en deux par une ligne vide", async () => {
    const { editor, view } = await mount(PARAGRAPH);
    enter(view, MIDDLE_PARAGRAPH);
    await annotationsShown();
    enter(view, MIDDLE_PARAGRAPH + 1);
    await annotationsShown();
    expect(editor.content()).toBe("Le client\n\na refusé hier.\n\nSuite.\n");
    expect(ids(editor)).toEqual([]);
  });

  it("retire l'annotation d'un passage où l'on colle `==`, et garde le texte collé", async () => {
    const { editor, view } = await mount(PARAGRAPH);
    paste(view, MIDDLE_PARAGRAPH, " ==x== ");
    await annotationsShown();
    expect(editor.content()).toBe("Le client ==x==  a refusé hier.\n\nSuite.\n");
    expect(ids(editor)).toEqual([]);
  });

  it("retire l'annotation d'un passage coupé par un collage de deux paragraphes", async () => {
    const { editor, view } = await mount(PARAGRAPH);
    paste(view, MIDDLE_PARAGRAPH, "\n\n");
    await annotationsShown();
    expect(editor.content()).toBe("Le client\n\n a refusé hier.\n\nSuite.\n");
  });

  it("ne touche pas aux autres annotations de la note", async () => {
    const note =
      "- Un ==client a refusé==[^a-1111] hier.\n\nLa ==suite==[^a-2222].\n\n[^a-1111]: Prix ?\n[^a-2222]: Plus tard.\n";
    const { editor, view } = await mount(note);
    enter(view, note.indexOf(" a refusé"));
    await annotationsShown();
    expect(editor.content()).toBe(
      "- Un client\n-  a refusé hier.\n\nLa ==suite==[^a-2222].\n\n[^a-2222]: Plus tard.\n",
    );
    expect(ids(editor)).toEqual(["a-2222"]);
  });

  it("garde une annotation dont Rust lit l'identifiant à un passage collé plus haut", async () => {
    const { editor, view } = await mount(PARAGRAPH);
    paste(view, 0, "==Avant==[^a-1111] ");
    await annotationsShown();
    expect(editor.content()).toBe(`==Avant==[^a-1111] ${PARAGRAPH}`);
    expect(editor.annotations.read()?.annotations.map((a) => a.id)).toEqual(["a-1111"]);
  });

  it("garde une annotation dont Rust lit l'identifiant à un passage plus bas, quand le sien devient invalide", async () => {
    const note =
      "- Le ==client a refusé==[^a-1111] hier.\n\nPlus bas ==autre==[^a-1111].\n\n[^a-1111]: Prix ?\n";
    const { parent, editor, view } = await mount(note);
    enter(view, note.indexOf(" a refusé"));
    const typed = editor.content();
    await annotationsShown();
    expect(editor.content()).toBe(typed);
    expect(passages(parent)).toEqual(["autre"]);
  });

  it("rend l'état d'avant en deux pas de Cmd+Z : le retrait, puis la frappe", async () => {
    const { editor, view } = await mount(BULLET);
    enter(view, MIDDLE);
    const typed = editor.content();
    await annotationsShown();
    undo(view);
    expect(editor.content()).toBe(typed);
    await annotationsShown();
    // Annuler ne relance pas de retrait : le passage invalide garde ses marques.
    expect(editor.content()).toBe(typed);
    undo(view);
    expect(editor.content()).toBe(BULLET);
    await annotationsShown();
    expect(ids(editor)).toEqual(["a-1111"]);
  });

  it("ne relance pas de retrait en rétablissant", async () => {
    const { editor, view } = await mount(BULLET);
    enter(view, MIDDLE);
    const typed = editor.content();
    await annotationsShown();
    const removed = editor.content();
    undo(view);
    undo(view);
    await annotationsShown();
    redo(view);
    await annotationsShown();
    expect(editor.content()).toBe(typed);
    redo(view);
    expect(editor.content()).toBe(removed);
  });
});

describe("le retrait d'un passage devenu invalide n'a lieu que pour la frappe de l'utilisateur", () => {
  it("ne retire rien pour un passage coupé par une autre colonne ou par le disque", async () => {
    const { editor } = await mount(BULLET);
    const split = `${BULLET.slice(0, MIDDLE)}\n- ${BULLET.slice(MIDDLE)}`;
    editor.follow(ChangeSet.of({ from: MIDDLE, insert: "\n- " }, BULLET.length), split);
    await annotationsShown();
    expect(editor.content()).toBe(split);
    editor.reload(BULLET);
    await annotationsShown();
    editor.reload(split);
    await annotationsShown();
    expect(editor.content()).toBe(split);
  });

  it("ne retire rien quand un changement venu d'ailleurs a suivi la frappe avant la lecture", async () => {
    const { editor, view, requests } = await mountDelayed(BULLET);
    enter(view, MIDDLE);
    const typed = editor.content();
    editor.follow(ChangeSet.of({ from: typed.length, insert: "X" }, typed.length), `${typed}X`);
    last(requests).respond();
    await annotationsShown();
    expect(editor.content()).toBe(`${typed}X`);
  });

  it("ne retire rien pour un passage coupé par annuler", async () => {
    const { editor, view } = await mount(BULLET);
    view.dispatch({ changes: { from: MIDDLE, insert: "\n- " }, userEvent: "undo" });
    await annotationsShown();
    expect(editor.content()).toContain("==[^a-1111]");
  });

  it("laisse passer telle quelle une transaction marquée comme changement d'annotation", async () => {
    const { editor, view } = await mount(PARAGRAPH);
    const opening = PARAGRAPH.indexOf("==");
    view.dispatch({
      changes: { from: opening, to: opening + 2 },
      annotations: annotationChange.of(true),
    });
    expect(editor.content()).toBe(PARAGRAPH.replace("==client", "client"));
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });
});

describe("la lecture qui décide du retrait arrive en retard", () => {
  it("ne retire rien d'une lecture plus ancienne que la frappe ; la plus récente retire", async () => {
    const { editor, view, requests } = await mountDelayed(BULLET);
    enter(view, MIDDLE);
    const stale = last(requests);
    view.dispatch({ changes: { from: 0, insert: "Hop " }, userEvent: "input.type" });
    const typed = editor.content();
    last(requests).respond();
    await annotationsShown();
    const removed = editor.content();
    expect(removed).toBe("Hop - Le client\n-  a refusé hier.\n\nSuite.\n");
    stale.respond();
    await annotationsShown();
    expect(editor.content()).toBe(removed);
    expect(typed).toContain("==[^a-1111]");
  });

  it("ne retire rien quand la lecture répond après qu'une autre note est montrée", async () => {
    const { editor, view, requests } = await mountDelayed(BULLET);
    enter(view, MIDDLE);
    const pending = last(requests);
    editor.show(PARAGRAPH);
    pending.respond();
    await annotationsShown();
    expect(editor.content()).toBe(PARAGRAPH);
  });

  it("retire à la lecture de la dernière frappe ce que plusieurs frappes ont rendu invalide", async () => {
    const { editor, view, requests } = await mountDelayed(BULLET);
    enter(view, MIDDLE);
    view.dispatch({
      changes: { from: editor.content().indexOf("Suite."), insert: "Ma " },
      userEvent: "input.type",
    });
    expect(requests).toHaveLength(2);
    last(requests).respond();
    await annotationsShown();
    expect(editor.content()).toBe("- Le client\n-  a refusé hier.\n\nMa Suite.\n");
  });
});
