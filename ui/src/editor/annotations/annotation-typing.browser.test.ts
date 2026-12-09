import { undo } from "@codemirror/commands";
import { ChangeSet } from "@codemirror/state";
import { EditorView, runScopeHandlers } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { annotationsOf, annotationsShown } from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import "../../theme.css";
import "../../style.css";

const NOTE =
  "Le client a refusé ==le devis==[^a-2222] hier.\n\nUne autre ligne.\n\n[^a-2222]: Prix ?\n";
const OPENING = NOTE.indexOf("==le devis");
const TEXT = OPENING + 2;
const TEXT_END = TEXT + "le devis".length;
const CLOSING_END = NOTE.indexOf(" hier.");
const LAST_LINE_END = NOTE.indexOf("\n\n[^a-2222]:");
const DEFINITION = NOTE.indexOf("[^a-2222]:");

async function mount(content = NOTE) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, { readAnnotations: annotationsOf });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  await annotationsShown();
  return { parent, editor, view };
}

/** Tape `text` à la position `at`, comme au clavier. */
function type(view: EditorView, at: number, text: string) {
  view.dispatch({ selection: { anchor: at } });
  view.dispatch(view.state.replaceSelection(text), { userEvent: "input.type" });
}

/** Appuie sur `key` dans l'éditeur, curseur à `at` ; vrai si une commande l'a pris. */
function press(view: EditorView, at: number, key: string) {
  view.dispatch({ selection: { anchor: at } });
  return runScopeHandlers(view, new KeyboardEvent("keydown", { key }), "editor");
}

const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);
const lines = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-line")].map((line) => line.textContent);
const head = (view: EditorView) => view.state.selection.main.head;

describe("taper autour d'un passage annoté", () => {
  it("met dans le passage une lettre tapée au milieu, la définition inchangée", async () => {
    const { editor, view } = await mount();
    type(view, TEXT + 4, "X");
    expect(editor.content()).toContain("==le dXevis==[^a-2222] hier.");
    expect(editor.content()).toContain("[^a-2222]: Prix ?\n");
  });

  it("écrit avant le `==` d'ouverture une lettre tapée au début du passage, hors du passage", async () => {
    const { parent, editor, view } = await mount();
    type(view, TEXT, "X");
    expect(editor.content()).toContain("refusé X==le devis==[^a-2222]");
    expect(head(view)).toBe(OPENING + 1);
    await annotationsShown();
    expect(passages(parent)).toEqual(["le devis"]);
  });

  it("écrit avant le `==` d'ouverture une lettre tapée dans l'ouverture masquée", async () => {
    const { editor, view } = await mount();
    type(view, OPENING + 1, "X");
    expect(editor.content()).toContain("refusé X==le devis==[^a-2222]");
  });

  it("laisse où elle est une lettre tapée juste avant le `==` d'ouverture", async () => {
    const { editor, view } = await mount();
    type(view, OPENING, "X");
    expect(editor.content()).toContain("refusé X==le devis==[^a-2222]");
    expect(head(view)).toBe(OPENING + 1);
  });

  it("écrit après le renvoi une lettre tapée à la fin du passage, hors du passage", async () => {
    const { parent, editor, view } = await mount();
    type(view, TEXT_END, "X");
    expect(editor.content()).toContain("==le devis==[^a-2222]X hier.");
    expect(head(view)).toBe(CLOSING_END + 1);
    await annotationsShown();
    expect(passages(parent)).toEqual(["le devis"]);
  });

  it("écrit après le renvoi une lettre tapée dans la fermeture masquée", async () => {
    const { editor, view } = await mount();
    for (const at of [TEXT_END + 1, TEXT_END + 5, CLOSING_END - 1]) {
      const before = editor.content();
      type(view, at, "X");
      expect(editor.content()).toBe(`${before.slice(0, CLOSING_END)}X${before.slice(CLOSING_END)}`);
      undo(view);
    }
  });

  it("garde en un seul pas d'annulation une lettre déplacée hors des marques", async () => {
    const { editor, view } = await mount();
    type(view, TEXT, "X");
    undo(view);
    expect(editor.content()).toBe(NOTE);
  });

  it("écrit plusieurs lettres collées au début du passage, toutes avant l'ouverture et dans l'ordre", async () => {
    const { editor, view } = await mount();
    type(view, TEXT, "Un ");
    expect(editor.content()).toContain("refusé Un ==le devis==");
    expect(head(view)).toBe(OPENING + 3);
  });

  it("laisse en place un curseur qui ne suivait pas l'insertion déplacée", async () => {
    const { editor, view } = await mount();
    view.dispatch({ selection: { anchor: 2 } });
    view.dispatch({ changes: { from: TEXT, insert: "X" }, userEvent: "input.paste" });
    expect(editor.content()).toContain("refusé X==le devis==");
    expect(head(view)).toBe(2);
  });

  it("ne déplace rien tant que Rust n'a pas lu les annotations", async () => {
    const parent = document.createElement("div");
    document.body.replaceChildren(parent);
    const editor = createEditor(parent, () => undefined, { readAnnotations: annotationsOf });
    editor.show(NOTE);
    const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
    type(view as EditorView, TEXT, "X");
    expect(editor.content()).toContain("==Xle devis==");
  });

  it("ne déplace pas un texte venu d'une autre colonne", async () => {
    const { editor } = await mount();
    const next = `${NOTE.slice(0, TEXT)}X${NOTE.slice(TEXT)}`;
    editor.follow(ChangeSet.of({ from: TEXT, insert: "X" }, NOTE.length), next);
    expect(editor.content()).toBe(next);
  });
});

describe("taper à la fin d'une note annotée", () => {
  it("écrit avant la définition masquée, sur la dernière ligne de l'écran, une lettre tapée à la fin de la note", async () => {
    const { parent, editor, view } = await mount();
    type(view, NOTE.length, "X");
    expect(editor.content()).toBe(
      "Le client a refusé ==le devis==[^a-2222] hier.\n\nUne autre ligne.\nX\n[^a-2222]: Prix ?\n",
    );
    expect(head(view)).toBe(LAST_LINE_END + 2);
    await annotationsShown();
    expect(lines(parent)).toEqual([
      "Le client a refusé le devis hier.",
      "",
      "Une autre ligne.",
      "X",
    ]);
  });

  it("écrit au même endroit une lettre tapée dans la définition masquée ou juste après elle", async () => {
    const { editor, view } = await mount();
    for (const at of [DEFINITION, DEFINITION + 4, NOTE.length - 1]) {
      type(view, at, "X");
      expect(editor.content()).toContain("Une autre ligne.\nX\n[^a-2222]: Prix ?\n");
      undo(view);
    }
  });

  it("laisse sur une ligne à elle ce qu'on tape après Entrée à la fin du texte visible", async () => {
    const { parent, editor, view } = await mount();
    type(view, LAST_LINE_END, "\n");
    type(view, head(view), "Y");
    expect(editor.content()).toContain("Une autre ligne.\nY\n\n[^a-2222]: Prix ?\n");
    await annotationsShown();
    expect(lines(parent)).toEqual([
      "Le client a refusé le devis hier.",
      "",
      "Une autre ligne.",
      "Y",
      "",
    ]);
  });

  it("écrit après la ligne d'une définition au tout début de la note, jamais devant elle", async () => {
    const note = "[^a-1111]: texte\n\nUn ==mot==[^a-1111] ici.\n";
    const { editor, view } = await mount(note);
    type(view, 0, "X");
    expect(editor.content()).toBe("[^a-1111]: texte\nX\nUn ==mot==[^a-1111] ici.\n");
  });
});

describe("Retour arrière et Suppr. contre les marques", () => {
  it("efface la dernière lettre du passage par Retour arrière juste après le renvoi", async () => {
    const { parent, editor, view } = await mount();
    expect(press(view, CLOSING_END, "Backspace")).toBe(true);
    expect(editor.content()).toContain("==le devi==[^a-2222] hier.");
    expect(head(view)).toBe(TEXT_END - 1);
    await annotationsShown();
    expect(passages(parent)).toEqual(["le devi"]);
  });

  it("efface la première lettre du passage par Suppr. juste avant l'ouverture", async () => {
    const { editor, view } = await mount();
    expect(press(view, OPENING, "Delete")).toBe(true);
    expect(editor.content()).toContain("refusé ==e devis==[^a-2222]");
    expect(head(view)).toBe(OPENING);
  });

  it("efface la lettre d'avant l'ouverture par Retour arrière au début du passage", async () => {
    const { editor, view } = await mount();
    press(view, TEXT, "Backspace");
    expect(editor.content()).toContain("refusé==le devis==[^a-2222]");
    expect(head(view)).toBe(OPENING - 1);
  });

  it("efface la lettre d'après le renvoi par Suppr. à la fin du passage", async () => {
    const { editor, view } = await mount();
    press(view, TEXT_END, "Delete");
    expect(editor.content()).toContain("==le devis==[^a-2222]hier.");
    expect(head(view)).toBe(TEXT_END);
  });

  it("efface la fin de ligne d'après le renvoi par Suppr. à la fin d'un passage qui finit sa ligne", async () => {
    const note = "Un ==mot==[^a-1111]\nsuite\n\n[^a-1111]: x\n";
    const { editor, view } = await mount(note);
    press(view, note.indexOf("=="), "Delete");
    press(view, note.indexOf("t=="), "Delete");
    expect(editor.content()).toBe("Un ==ot==[^a-1111]suite\n\n[^a-1111]: x\n");
  });

  it("efface une lettre faite de deux unités en entier", async () => {
    const note = "Un ==mot 😀==[^a-1111] ici.\n\n[^a-1111]: x\n";
    const { editor, view } = await mount(note);
    press(view, note.indexOf(" ici."), "Backspace");
    expect(editor.content()).toContain("==mot ==[^a-1111] ici.");
  });

  it("réunit la dernière ligne à la précédente par Retour arrière à la fin de la note, définition gardée", async () => {
    const { parent, editor, view } = await mount();
    press(view, NOTE.length, "Backspace");
    expect(editor.content()).toContain("Une autre ligne.\n[^a-2222]: Prix ?\n");
    await annotationsShown();
    expect(lines(parent)).toEqual(["Le client a refusé le devis hier.", "", "Une autre ligne."]);
  });

  it("efface la fin de ligne d'avant par Retour arrière au début d'une ligne qui commence par un passage", async () => {
    const note = "Avant\n==mot==[^a-1111] ici.\n\n[^a-1111]: x\n";
    const { editor, view } = await mount(note);
    press(view, note.indexOf("mot"), "Backspace");
    expect(editor.content()).toBe("Avant==mot==[^a-1111] ici.\n\n[^a-1111]: x\n");
  });

  it("ne fait rien par Suppr. à la fin de la note, ni par Retour arrière au début d'une note qui commence par un passage", async () => {
    const { editor, view } = await mount();
    expect(press(view, NOTE.length, "Delete")).toBe(true);
    expect(editor.content()).toBe(NOTE);
    const note = "==mot==[^a-1111] ici.\n\n[^a-1111]: x\n";
    const other = await mount(note);
    expect(press(other.view, 2, "Backspace")).toBe(true);
    expect(other.editor.content()).toBe(note);
  });

  it("laisse les touches à l'éditeur loin des marques, ou avec une sélection", async () => {
    const { editor, view } = await mount();
    press(view, TEXT + 4, "Backspace");
    expect(editor.content()).toContain("==le evis==");
    view.dispatch({ selection: { anchor: TEXT + 1, head: TEXT + 3 } });
    runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Delete" }), "editor");
    expect(editor.content()).toContain("==levis==");
  });
});
