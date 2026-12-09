import { undo } from "@codemirror/commands";
import { describe, expect, it } from "vitest";
import { annotationsShown } from "../../../test-support/annotations-read";
import {
  changedOutcome,
  refusedOutcome,
  removedOutcome,
} from "../../../test-support/annotation-commands";
import { lastCommand, marked, mountGestures, type } from "../../../test-support/annotation-editor";

const NOTE = "Le ==client==[^a-1111] a refusé hier.\n\n[^a-1111]: Prix ?\n";
const CHANGED = "Le ==client==[^a-1111] a refusé hier.\n\n[^a-1111]: Délai ?\n";
const REMOVED = "Le client a refusé hier.\n";

describe("modifier le texte d'une annotation", () => {
  it("applique le changement que rend Rust, en un seul pas de Cmd+Z", async () => {
    const { editor, view, requests, typed } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    expect(lastCommand(requests)).toMatchObject({
      name: "change",
      text: NOTE,
      id: "a-1111",
      remark: "Délai ?",
    });
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Délai ?"));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(CHANGED);
    expect(typed).toEqual([CHANGED]);
    await annotationsShown();
    expect(editor.annotations.read()?.annotations[0]?.text).toBe("Délai ?");
    undo(view);
    expect(editor.content()).toBe(NOTE);
  });

  it("n'écrit rien quand le texte est le même", async () => {
    const { editor, requests, typed } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Prix ?");
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Prix ?"));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(NOTE);
    expect(typed).toEqual([]);
  });

  it("n'applique rien quand Rust ne connaît plus l'annotation", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    lastCommand(requests).respond(refusedOutcome("unknownAnnotation"));
    await expect(done).resolves.toEqual({ kind: "refused", reason: "unknownAnnotation" });
    expect(editor.content()).toBe(NOTE);
  });

  it("redemande une fois sur le texte tapé entre-temps", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    type(view, 0, "Hier, ");
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Délai ?"));
    await annotationsShown();
    expect(requests).toHaveLength(2);
    const current = editor.content();
    expect(lastCommand(requests).text).toBe(current);
    lastCommand(requests).respond(changedOutcome(current, "a-1111", "Délai ?"));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(`Hier, ${CHANGED}`);
  });

  it("abandonne si la relance arrive elle aussi après une frappe", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    type(view, 0, "A");
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Délai ?"));
    await annotationsShown();
    type(view, 0, "B");
    lastCommand(requests).respond(changedOutcome(`A${NOTE}`, "a-1111", "Délai ?"));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(`BA${NOTE}`);
  });

  it("n'applique rien à une autre note montrée avant la réponse", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    editor.show(NOTE);
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Délai ?"));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
  });

  it("abandonne quand Rust échoue", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    lastCommand(requests).fail();
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
  });
});

describe("supprimer une annotation", () => {
  it("retire ses marques et sa définition, garde le texte du passage, en un seul pas de Cmd+Z", async () => {
    const { parent, editor, view, requests } = await mountGestures(NOTE);
    const done = editor.annotations.remove("a-1111");
    expect(lastCommand(requests)).toMatchObject({ name: "remove", text: NOTE, id: "a-1111" });
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(REMOVED);
    await annotationsShown();
    expect(marked(parent, "cm-annotation-passage")).toEqual([]);
    undo(view);
    expect(editor.content()).toBe(NOTE);
    await annotationsShown();
    expect(marked(parent, "cm-annotation-passage")).toEqual(["client"]);
  });

  it("n'applique rien à une autre note montrée avant la réponse", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    const done = editor.annotations.remove("a-1111");
    editor.show(NOTE);
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
  });

  it("redemande une fois sur le texte tapé entre-temps", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    const done = editor.annotations.remove("a-1111");
    type(view, 0, "A");
    const [stale] = requests;
    await annotationsShown();
    stale?.respond(removedOutcome(NOTE, "a-1111"));
    await annotationsShown();
    lastCommand(requests).respond(removedOutcome(`A${NOTE}`, "a-1111"));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(`A${REMOVED}`);
  });
});
