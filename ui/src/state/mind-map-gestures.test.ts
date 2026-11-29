import { describe, expect, it } from "vitest";
import {
  colorGesture,
  deleteGesture,
  dropGesture,
  insteadGesture,
  typedGesture,
} from "./mind-map-gestures";

const typed = { title: "Titre", detail: ["un", "", "deux"] };

describe("les gestes dits à Rust", () => {
  it("une saisie validée sur un nœud qui existe change son texte, le détail donné d'un bloc", () => {
    expect(typedGesture(null, [1, 0], typed)).toEqual({
      kind: "edit",
      node: "1.0",
      title: "Titre",
      detail: "un\n\ndeux",
    });
    expect(typedGesture(null, [1], { title: "T", detail: [] })).toMatchObject({ detail: "" });
  });

  it("une saisie validée sur un nœud neuf l'ajoute là où il a été commencé", () => {
    expect(typedGesture({ kind: "child", parent: [0, 1] }, [0, 1, 2], typed)).toEqual({
      kind: "addChild",
      node: "0.1",
      title: "Titre",
      detail: "un\n\ndeux",
    });
    expect(typedGesture({ kind: "sibling", after: [0, 1] }, [0, 2], typed)).toEqual({
      kind: "addSibling",
      node: "0.1",
      title: "Titre",
      detail: "un\n\ndeux",
    });
    expect(typedGesture({ kind: "root", place: { x: 5, y: -6 } }, [2], typed)).toEqual({
      kind: "addRoot",
      place: { x: 5, y: -6 },
      title: "Titre",
      detail: "un\n\ndeux",
    });
  });

  it("un ajout sous un nœud ou à côté d'un nœud qui a disparu devient un nœud racine, sans place donnée", () => {
    expect(insteadGesture({ kind: "child", parent: [0] }, typed)).toEqual({
      kind: "addRoot",
      title: "Titre",
      detail: "un\n\ndeux",
    });
    expect(insteadGesture({ kind: "sibling", after: [0, 1] }, typed)).toMatchObject({
      kind: "addRoot",
    });
    expect(insteadGesture({ kind: "root", place: { x: 0, y: 0 } }, typed)).toBeUndefined();
    expect(insteadGesture(null, typed)).toBeUndefined();
  });

  it("colorer, supprimer et déposer désignent le nœud par son chemin", () => {
    expect(colorGesture([1, 0], "bleu")).toEqual({ kind: "color", node: "1.0", color: "bleu" });
    expect(colorGesture([1], null)).toEqual({ kind: "color", node: "1", color: null });
    expect(deleteGesture([0, 2])).toEqual({ kind: "delete", node: "0.2" });
    expect(dropGesture([1], { kind: "child", target: [0, 1] })).toEqual({
      kind: "move",
      node: "1",
      drop: { kind: "child", target: "0.1" },
    });
    expect(dropGesture([0, 0], { kind: "before", target: [0, 1] }).kind).toBe("move");
    expect(dropGesture([0, 0], { kind: "after", target: [2] })).toEqual({
      kind: "move",
      node: "0.0",
      drop: { kind: "after", target: "2" },
    });
    expect(dropGesture([0, 1], { kind: "root", place: { x: 1, y: 2 } })).toEqual({
      kind: "move",
      node: "0.1",
      drop: { kind: "root", place: { x: 1, y: 2 } },
    });
  });
});
