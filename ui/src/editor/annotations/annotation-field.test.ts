import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { fakeAnnotationsItem } from "../../../e2e/fake-annotations";
import {
  annotationField,
  annotationsIn,
  emptied,
  followedAnnotation,
  readAnnotationsIn,
  setAnnotations,
} from "./annotation-field";

const NOTE = "Le client a refusé ==le devis==[^a-2222] hier.\n\n[^a-2222]: Prix ou délai ?\n";

function read(content = NOTE) {
  const state = EditorState.create({ doc: content, extensions: [annotationField] });
  return state.update({ effects: setAnnotations.of(fakeAnnotationsItem(content)) }).state;
}

/** Les trois zones du premier passage, telles que l'éditeur les suit. */
function zones(state: EditorState) {
  const [found] = annotationsIn(state);
  const { passage, definition } = found as NonNullable<typeof found>;
  const cut = ({ from, to }: { from: number; to: number }) => state.sliceDoc(from, to);
  return {
    opening: cut(passage.opening),
    text: cut(passage.text),
    closing: cut(passage.closing),
    definition: cut(definition),
  };
}

describe("le champ des annotations de l'éditeur", () => {
  it("n'a rien lu tant que Rust n'a pas répondu", () => {
    const state = EditorState.create({ doc: NOTE, extensions: [annotationField] });
    expect(readAnnotationsIn(state)).toBeNull();
    expect(annotationsIn(state)).toEqual([]);
  });

  it("n'a rien lu, et aucune annotation, sans le champ", () => {
    const state = EditorState.create({ doc: NOTE });
    expect(readAnnotationsIn(state)).toBeNull();
    expect(annotationsIn(state)).toEqual([]);
  });

  it("garde la lecture de Rust, dont le fait que la note s'annote ou non", () => {
    const state = read();
    expect(readAnnotationsIn(state)?.annotable).toBe(true);
    expect(zones(state)).toEqual({
      opening: "==",
      text: "le devis",
      closing: "==[^a-2222]",
      definition: "[^a-2222]: Prix ou délai ?",
    });
    const refused = state.update({
      effects: setAnnotations.of({ annotable: false, annotations: [] }),
    }).state;
    expect(readAnnotationsIn(refused)).toEqual({ annotable: false, annotations: [] });
  });

  it("suit une frappe avant le passage, et après la définition", () => {
    const typed = read().update({
      changes: [
        { from: 0, insert: "😀 " },
        { from: NOTE.length, insert: "fin" },
      ],
    }).state;
    expect(zones(typed)).toEqual({
      opening: "==",
      text: "le devis",
      closing: "==[^a-2222]",
      definition: "[^a-2222]: Prix ou délai ?",
    });
  });

  it("laisse hors du passage un texte tapé juste avant son ouverture ou juste après son renvoi", () => {
    const state = read();
    const [found] = annotationsIn(state);
    const { passage } = found as NonNullable<typeof found>;
    const before = state.update({ changes: { from: passage.opening.from, insert: "X" } }).state;
    expect(zones(before).opening).toBe("==");
    expect(before.doc.toString()).toContain("refusé X==le devis");
    const after = state.update({ changes: { from: passage.closing.to, insert: "Y" } }).state;
    expect(zones(after).closing).toBe("==[^a-2222]");
    expect(after.sliceDoc(passage.closing.to - 3, passage.closing.to + 2)).toBe("22]Y ");
  });

  it("suit le texte du passage quand on y tape, sans l'effacer", () => {
    const state = read();
    const [found] = annotationsIn(state);
    const at = (found as NonNullable<typeof found>).passage.text.from + 2;
    const typed = state.update({ changes: { from: at, insert: " bis" } }).state;
    expect(zones(typed).text).toBe("le bis devis");
    expect(readAnnotationsIn(typed)?.annotable).toBe(true);
  });

  it("ne s'inverse jamais : une zone vide où l'on tape reste vide, après le texte tapé", () => {
    const state = read();
    const [found] = annotationsIn(state);
    const annotation = found as NonNullable<typeof found>;
    const at = annotation.passage.text.from;
    const collapsed = {
      ...annotation,
      passage: { ...annotation.passage, text: { from: at, to: at } },
    };
    const changes = state.changes({ from: at, insert: "Z" });
    expect(followedAnnotation(collapsed, changes).passage.text).toEqual({
      from: at + 1,
      to: at + 1,
    });
  });

  it("dit le passage vidé quand chacune de ses lettres est effacée, même remplacée par un texte tapé", () => {
    const state = read();
    const [found] = annotationsIn(state);
    const annotation = found as NonNullable<typeof found>;
    const { from, to } = annotation.passage.text;
    const vidé = (spec: Parameters<EditorState["changes"]>[0]) =>
      emptied(annotation, state.changes(spec));
    expect(vidé({ from, to })).toBe(true);
    expect(vidé({ from: from - 2, to: to + 3, insert: "Z" })).toBe(true);
    expect(vidé({ from, to, insert: "Z" })).toBe(true);
    expect(vidé({ from, to: to - 1 })).toBe(false);
    expect(vidé({ from: from + 1, to })).toBe(false);
    expect(
      vidé([
        { from, to: from + 2 },
        { from: from + 3, to },
      ]),
    ).toBe(false);
    expect(vidé({ from: 0, to: 2 })).toBe(false);
  });

  it("ne lit plus une annotation dont le passage est vidé, avant même la lecture suivante", () => {
    const state = read();
    const [found] = annotationsIn(state);
    const { text } = (found as NonNullable<typeof found>).passage;
    const typed = state.update({ changes: { from: text.from, to: text.to } }).state;
    expect(annotationsIn(typed)).toEqual([]);
    expect(readAnnotationsIn(typed)?.annotable).toBe(true);
  });

  it("garde ses zones à jour avec une lecture qui arrive avec la frappe", () => {
    const state = read();
    const typed = state.update({
      changes: { from: 0, insert: "Hop. " },
      effects: setAnnotations.of(fakeAnnotationsItem(`Hop. ${NOTE}`)),
    }).state;
    expect(zones(typed).text).toBe("le devis");
  });
});
