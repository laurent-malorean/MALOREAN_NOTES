import { undo } from "@codemirror/commands";
import { ChangeSet } from "@codemirror/state";
import { afterEach, describe, expect, it, vi } from "vitest";
import { annotationsShown } from "../../../test-support/annotations-read";
import { annotatedOutcome, refusedOutcome } from "../../../test-support/annotation-commands";
import {
  erase,
  lastCommand,
  marked,
  mountGestures,
  type,
} from "../../../test-support/annotation-editor";
import { SETTLE_LIMIT_MS } from "./annotation-gestures";

const NOTE = "Le client a refusé hier.\n";
const FROM = NOTE.indexOf("client");
const TO = FROM + "client".length;
const ANNOTATED = "Le ==client==[^a-1111] a refusé hier.\n\n[^a-1111]: Prix ?\n";
const answer = (text: string, from = FROM, to = TO) =>
  annotatedOutcome(text, from, to, "a-1111", "Prix ?");

describe("valider l'annotation en attente", () => {
  it("demande à Rust d'annoter le passage avec le texte de la carte, et applique sa réponse", async () => {
    const { parent, editor, view, requests, typed } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    expect(requests).toHaveLength(1);
    expect(lastCommand(requests)).toMatchObject({
      name: "annotate",
      text: NOTE,
      from: FROM,
      to: TO,
      remark: "Prix ?",
    });
    lastCommand(requests).respond(answer(NOTE));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(ANNOTATED);
    expect(typed).toEqual([ANNOTATED]);
    expect(editor.annotations.pending()).toBeNull();
    expect(marked(parent, "cm-annotation-pending")).toEqual([]);
    // Le curseur est juste après le passage (après son renvoi masqué).
    expect(view.state.selection.main.head).toBe(ANNOTATED.indexOf(" a refusé"));
    await annotationsShown();
    expect(marked(parent, "cm-annotation-passage")).toEqual(["client"]);
  });

  it("s'annule d'un seul Cmd+Z, sans défaire la frappe qui touche le passage, ni celle qui suit", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    type(view, TO, "s");
    const before = editor.content();
    editor.annotations.begin(FROM, TO + 1, () => "Prix ?");
    const done = editor.annotations.validate();
    lastCommand(requests).respond(answer(before, FROM, TO + 1));
    await done;
    const annotated = editor.content();
    type(view, view.state.selection.main.head, "X");
    undo(view);
    expect(editor.content()).toBe(annotated);
    undo(view);
    expect(editor.content()).toBe(before);
  });

  it("abandonne sans rien écrire quand Rust refuse un texte vide", async () => {
    const { editor, requests, typed } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "  ");
    const done = editor.annotations.validate();
    lastCommand(requests).respond(refusedOutcome("emptyText"));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
    expect(editor.annotations.pending()).toBeNull();
    expect(typed).toEqual([]);
  });

  it("garde l'annotation en attente quand Rust refuse un texte qui contient `<!--`", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "a <!-- b");
    const done = editor.annotations.validate();
    lastCommand(requests).respond(refusedOutcome("commentOpening"));
    await expect(done).resolves.toEqual({ kind: "refused", reason: "commentOpening" });
    expect(editor.content()).toBe(NOTE);
    expect(editor.annotations.pending()).toEqual({ from: FROM, to: TO });
  });

  it("abandonne quand Rust refuse le passage", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    lastCommand(requests).respond(refusedOutcome("overlap"));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.annotations.pending()).toBeNull();
  });

  it("met fin à l'attente et rend l'annotation existante quand Rust dit que le passage l'est déjà", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    lastCommand(requests).respond({ kind: "existing", id: "a-2222" });
    await expect(done).resolves.toEqual({ kind: "existing", id: "a-2222" });
    expect(editor.content()).toBe(NOTE);
    expect(editor.annotations.pending()).toBeNull();
  });

  it("abandonne quand Rust échoue", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    lastCommand(requests).fail();
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
    expect(editor.annotations.pending()).toBeNull();
  });

  it("n'envoie qu'une demande quand on valide deux fois avant la réponse", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const first = editor.annotations.validate();
    const second = editor.annotations.validate();
    expect(requests).toHaveLength(1);
    lastCommand(requests).respond(answer(NOTE));
    await expect(second).resolves.toEqual(await first);
    expect(editor.content()).toBe(ANNOTATED);
  });

  it("ne fait rien sans annotation en attente", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    await expect(editor.annotations.validate()).resolves.toEqual({ kind: "abandoned" });
    expect(requests).toEqual([]);
  });
});

describe("la réponse d'« Annoter » arrive en retard", () => {
  it("redemande une fois sur le texte tapé entre-temps, et annote au bon endroit", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    type(view, 0, "Hier, ");
    const typedText = editor.content();
    lastCommand(requests).respond(answer(NOTE));
    await annotationsShown();
    expect(requests).toHaveLength(2);
    expect(lastCommand(requests)).toMatchObject({ text: typedText, from: FROM + 6, to: TO + 6 });
    lastCommand(requests).respond(answer(typedText, FROM + 6, TO + 6));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(`Hier, ${ANNOTATED}`);
  });

  it("suit, pendant l'attente, ce qu'une autre colonne écrit sur la même note", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    const other = `Hier, ${NOTE}`;
    editor.follow(ChangeSet.of({ from: 0, insert: "Hier, " }, NOTE.length), other);
    expect(editor.annotations.pending()).toEqual({ from: FROM + 6, to: TO + 6 });
    lastCommand(requests).respond(answer(NOTE));
    await annotationsShown();
    lastCommand(requests).respond(answer(other, FROM + 6, TO + 6));
    await expect(done).resolves.toEqual({ kind: "written", id: "a-1111" });
    expect(editor.content()).toBe(`Hier, ${ANNOTATED}`);
  });

  it("abandonne sans message si la relance arrive elle aussi après une frappe", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    type(view, 0, "A");
    lastCommand(requests).respond(answer(NOTE));
    await annotationsShown();
    type(view, 0, "B");
    lastCommand(requests).respond(answer(`A${NOTE}`, FROM + 1, TO + 1));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(requests).toHaveLength(2);
    expect(editor.content()).toBe(`BA${NOTE}`);
    expect(editor.annotations.pending()).toBeNull();
  });

  it("abandonne sans redemander quand le passage a été effacé avant la réponse", async () => {
    const { editor, view, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    erase(view, FROM, TO);
    lastCommand(requests).respond(answer(NOTE));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(requests).toHaveLength(1);
    expect(editor.content()).toBe("Le  a refusé hier.\n");
  });

  it("n'applique rien quand l'annotation en attente a été abandonnée avant la réponse", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    editor.annotations.abandon();
    lastCommand(requests).respond(answer(NOTE));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
  });

  it("n'applique rien à une autre note montrée avant la réponse", async () => {
    const { editor, requests, typed } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const done = editor.annotations.validate();
    editor.show(NOTE);
    lastCommand(requests).respond(answer(NOTE));
    await expect(done).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(NOTE);
    expect(typed).toEqual([]);
  });

  it("n'applique que la réponse de la dernière annotation en attente quand les réponses s'inversent", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(0, 2, () => "Article");
    const first = editor.annotations.validate();
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const second = editor.annotations.validate();
    const [older, newer] = requests;
    newer?.respond(answer(NOTE));
    await expect(second).resolves.toEqual({ kind: "written", id: "a-1111" });
    older?.respond(annotatedOutcome(NOTE, 0, 2, "a-2222", "Article"));
    await expect(first).resolves.toEqual({ kind: "abandoned" });
    expect(editor.content()).toBe(ANNOTATED);
  });
});

describe("valider avant de quitter la note", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("ne demande rien et rend la main tout de suite sans annotation en attente", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    await expect(editor.annotations.settle()).resolves.toBeUndefined();
    expect(requests).toEqual([]);
  });

  it("écrit l'annotation en attente avant de rendre la main", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    const settled = editor.annotations.settle();
    lastCommand(requests).respond(answer(NOTE));
    await settled;
    expect(editor.content()).toBe(ANNOTATED);
  });

  it("abandonne un texte vide et rend la main", async () => {
    const { editor, requests } = await mountGestures(NOTE);
    editor.annotations.begin(FROM, TO, () => "");
    const settled = editor.annotations.settle();
    lastCommand(requests).respond(refusedOutcome("emptyText"));
    await settled;
    expect(editor.content()).toBe(NOTE);
    expect(editor.annotations.pending()).toBeNull();
  });

  it("n'attend jamais Rust plus d'une seconde : l'annotation est abandonnée, sa réponse tardive ignorée", async () => {
    expect(SETTLE_LIMIT_MS).toBe(1000);
    const { editor, requests } = await mountGestures(NOTE);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    editor.annotations.begin(FROM, TO, () => "Prix ?");
    let settled = false;
    void editor.annotations.settle().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS - 1);
    expect(settled).toBe(false);
    expect(editor.annotations.pending()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect(editor.annotations.pending()).toBeNull();
    vi.useRealTimers();
    lastCommand(requests).respond(answer(NOTE));
    await annotationsShown();
    expect(editor.content()).toBe(NOTE);
  });
});
