import { undo } from "@codemirror/commands";
import { runScopeHandlers } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { annotationsShown, delayedAnnotations } from "../../../test-support/annotations-read";
import {
  annotatedOutcome,
  changedOutcome,
  removedOutcome,
} from "../../../test-support/annotation-commands";
import { erase, lastCommand, mountGestures, type } from "../../../test-support/annotation-editor";
import type { AnnotationListChange, AnnotationsOf } from ".";

const PLAIN = "Le client a refusé hier.\n";
const NOTE = "Le ==client==[^a-1111] a refusé hier.\n\n[^a-1111]: Prix ?\n";
const BULLET = "- Le ==client a refusé==[^a-1111] hier.\n\nSuite.\n\n[^a-1111]: Prix ?\n";

/** Un éditeur dont on écoute la liste : chaque liste dite (« rien de lu » : null) avec ses changements. */
async function watched(content: string, read?: AnnotationsOf) {
  const mounted = await mountGestures(content, read);
  const lists: { ids: string[] | null; changes: readonly AnnotationListChange[] }[] = [];
  const pending: boolean[] = [];
  const stop = mounted.editor.annotations.watch({
    list: (read, changes) => {
      lists.push({ ids: read?.annotations.map(({ id }) => id) ?? null, changes });
    },
    pending: (active) => pending.push(active),
  });
  /** Les changements dits depuis le dernier appel, dans l'ordre. */
  const changes = () => lists.splice(0).flatMap((list) => list.changes);
  return { ...mounted, lists, pending, changes, stop };
}

describe("la nature de chaque changement de la liste des annotations", () => {
  it("dit « rien de lu » quand une autre note est montrée, puis sa liste sans aucun changement", async () => {
    const { editor, lists } = await watched(NOTE);
    editor.show(NOTE);
    expect(lists).toEqual([{ ids: null, changes: [] }]);
    await annotationsShown();
    expect(lists.at(-1)).toEqual({ ids: ["a-1111"], changes: [] });
  });

  it("dit une annotation ajoutée par « Annoter »", async () => {
    const { editor, requests, changes } = await watched(PLAIN);
    editor.annotations.begin(3, 9, () => "Prix ?");
    const done = editor.annotations.validate();
    lastCommand(requests).respond(annotatedOutcome(PLAIN, 3, 9, "a-1111", "Prix ?"));
    await done;
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "added" }]);
  });

  it("dit une annotation enregistrée quand son texte change", async () => {
    const { editor, requests, changes } = await watched(NOTE);
    const done = editor.annotations.change("a-1111", "Délai ?");
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Délai ?"));
    await done;
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "saved" }]);
  });

  it("dit une annotation supprimée par « Supprimer », même si l'on a tapé avant la lecture", async () => {
    const reads = delayedAnnotations();
    const { editor, view, requests, changes } = await watched(NOTE, reads.read);
    reads.requests.splice(0).forEach((pending) => pending.respond());
    await annotationsShown();
    changes();
    const done = editor.annotations.remove("a-1111");
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await done;
    type(view, 0, "A");
    reads.requests.forEach((pending) => pending.respond());
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "removed" }]);
  });

  it("dit une annotation retirée avec son passage vidé par la frappe", async () => {
    const { view, changes } = await watched(NOTE);
    erase(view, 0, NOTE.indexOf(" a refusé"));
    expect(changes()).toEqual([{ id: "a-1111", kind: "removedWithPassage" }]);
    await annotationsShown();
    expect(changes()).toEqual([]);
  });

  it("dit une annotation retirée avec son passage devenu invalide par la frappe", async () => {
    const { view, changes } = await watched(BULLET);
    view.dispatch({ selection: { anchor: BULLET.indexOf(" a refusé") } });
    runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor");
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "removedWithPassage" }]);
  });

  it("après un Cmd+Z : l'annotation rendue est ajoutée, l'annotation défaite est supprimée", async () => {
    const { editor, view, requests, changes } = await watched(NOTE);
    erase(view, 0, NOTE.indexOf(" a refusé"));
    await annotationsShown();
    changes();
    undo(view);
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "added" }]);
    const done = editor.annotations.remove("a-1111");
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await done;
    await annotationsShown();
    changes();
    undo(view);
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "added" }]);
    editor.show(PLAIN);
    await annotationsShown();
    editor.annotations.begin(3, 9, () => "Prix ?");
    const annotating = editor.annotations.validate();
    lastCommand(requests).respond(annotatedOutcome(PLAIN, 3, 9, "a-1111", "Prix ?"));
    await annotating;
    await annotationsShown();
    changes();
    undo(view);
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "removed" }]);
  });

  it("dit supprimée, à la lecture, une annotation qu'un texte venu d'ailleurs retire ; rien pour celles qui restent", async () => {
    const TWO =
      "Le ==client==[^a-1111] a ==refusé==[^a-2222] hier.\n\n[^a-1111]: Prix ?\n[^a-2222]: Non.\n";
    const { editor, changes } = await watched(TWO);
    changes();
    editor.reload("Le client a ==refusé==[^a-2222] hier.\n\n[^a-2222]: Non.\n");
    expect(changes()).toEqual([]);
    await annotationsShown();
    expect(changes()).toEqual([{ id: "a-1111", kind: "removed" }]);
  });

  it("ne dit rien de plus quand seules les places changent", async () => {
    const { view, changes, lists } = await watched(NOTE);
    type(view, 0, "A");
    await annotationsShown();
    expect(lists.length).toBeGreaterThan(0);
    expect(changes()).toEqual([]);
  });

  it("dit quand une annotation en attente commence, quand son passage change et quand elle prend fin", async () => {
    const { editor, view, pending } = await watched(PLAIN);
    editor.annotations.begin(3, 9, () => "");
    type(view, 5, "x");
    editor.annotations.abandon();
    editor.annotations.begin(3, 9, () => "");
    erase(view, 3, 10);
    expect(pending).toEqual([true, true, false, true, false]);
  });

  it("ne redit rien quand le passage en attente se déplace sans changer (frappe avant lui)", async () => {
    const { editor, view, pending } = await watched(PLAIN);
    editor.annotations.begin(3, 9, () => "");
    type(view, 0, "x");
    expect(pending).toEqual([true]);
  });

  it("ne dit plus rien après qu'on a cessé d'écouter", async () => {
    const { editor, view, lists, pending, stop } = await watched(NOTE);
    stop();
    erase(view, 0, NOTE.indexOf(" a refusé"));
    editor.annotations.begin(0, 2, () => "");
    expect(lists).toEqual([]);
    expect(pending).toEqual([]);
  });

  it("ne dit rien de la lecture d'une note remplacée avant sa réponse", async () => {
    const { read, requests } = delayedAnnotations();
    const { editor, lists } = await (async () => {
      const mounted = await mountGestures(NOTE, read);
      const said: (string[] | null)[] = [];
      mounted.editor.annotations.watch({
        list: (item) => said.push(item?.annotations.map(({ id }) => id) ?? null),
      });
      return { editor: mounted.editor, lists: said };
    })();
    const stale = requests[0];
    editor.show(PLAIN);
    stale?.respond();
    await annotationsShown();
    expect(lists).toEqual([null]);
  });
});
