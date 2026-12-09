import { describe, expect, it } from "vitest";
import { annotationsShown } from "../../../test-support/annotations-read";
import { erase, marked, mountGestures, type } from "../../../test-support/annotation-editor";

const NOTE = "Le client a refusé hier.\n";
const FROM = NOTE.indexOf("client");
const TO = FROM + "client".length;
const pendingShown = (parent: HTMLElement) => marked(parent, "cm-annotation-pending");

describe("l'annotation en attente", () => {
  it("surligne provisoirement le passage choisi, sans rien écrire dans la note", async () => {
    const { parent, editor, typed } = await mountGestures(NOTE);
    expect(editor.annotations.begin(FROM, TO, () => "")).toBe(true);
    expect(pendingShown(parent)).toEqual(["client"]);
    expect(editor.annotations.pending()).toEqual({ from: FROM, to: TO });
    expect(editor.content()).toBe(NOTE);
    expect(typed).toEqual([]);
  });

  it("a le fond de la mise en évidence, sans le trait du passage écrit", async () => {
    const { parent, editor } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    const style = getComputedStyle(parent.querySelector(".cm-annotation-pending") as HTMLElement);
    const probe = document.createElement("span");
    probe.style.background = "var(--annotation-passage-current-background)";
    parent.append(probe);
    expect(style.backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
    expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(style.boxShadow).toBe("none");
  });

  it("refuse une plage vide, et ne surligne rien", async () => {
    const { parent, editor } = await mountGestures(NOTE);
    expect(editor.annotations.begin(FROM, FROM, () => "")).toBe(false);
    expect(editor.annotations.pending()).toBeNull();
    expect(pendingShown(parent)).toEqual([]);
  });

  it("s'étend quand on tape à l'intérieur, pas quand on tape juste avant ou juste après", async () => {
    const { parent, editor, view } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    type(view, FROM + 3, "XX");
    expect(pendingShown(parent)).toEqual(["cliXXent"]);
    type(view, FROM, "A");
    type(view, TO + 3, "B");
    expect(editor.content()).toBe("Le AcliXXentB a refusé hier.\n");
    expect(pendingShown(parent)).toEqual(["cliXXent"]);
    expect(editor.annotations.pending()).toEqual({ from: FROM + 1, to: TO + 3 });
  });

  it("prend fin quand tout son texte est effacé", async () => {
    const { parent, editor, view } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    erase(view, FROM, TO);
    expect(editor.annotations.pending()).toBeNull();
    expect(pendingShown(parent)).toEqual([]);
  });

  it("prend fin à l'abandon, la note telle qu'avant", async () => {
    const { parent, editor, typed } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    editor.annotations.abandon();
    expect(editor.annotations.pending()).toBeNull();
    expect(pendingShown(parent)).toEqual([]);
    expect(editor.content()).toBe(NOTE);
    expect(typed).toEqual([]);
    editor.annotations.abandon();
    expect(editor.annotations.pending()).toBeNull();
  });

  it("prend fin quand une autre note est montrée", async () => {
    const { parent, editor } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    editor.show("Autre note.\n");
    await annotationsShown();
    expect(editor.annotations.pending()).toBeNull();
    expect(pendingShown(parent)).toEqual([]);
  });

  it("remplace une annotation en attente commencée plus tôt", async () => {
    const { parent, editor } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    editor.annotations.begin(0, 2, () => "");
    expect(pendingShown(parent)).toEqual(["Le"]);
  });

  it("n'existe pas dans un éditeur sans gestes d'annotation", async () => {
    const { createEditor } = await import("../editor");
    const parent = document.createElement("div");
    document.body.replaceChildren(parent);
    const editor = createEditor(parent, () => undefined);
    editor.show(NOTE);
    expect(editor.annotations.begin(FROM, TO, () => "")).toBe(false);
    expect(editor.annotations.pending()).toBeNull();
    await expect(editor.annotations.validate()).resolves.toEqual({ kind: "abandoned" });
    await expect(editor.annotations.change("a-1111", "x")).resolves.toEqual({ kind: "abandoned" });
    await expect(editor.annotations.remove("a-1111")).resolves.toEqual({ kind: "abandoned" });
    await expect(editor.annotations.settle()).resolves.toBeUndefined();
    expect(editor.annotations.reveal("a-1111")).toBe(false);
    expect(editor.annotations.openAtCursor()).toBe(false);
    editor.annotations.abandon();
    expect(editor.content()).toBe(NOTE);
  });
});
