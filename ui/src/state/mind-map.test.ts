import { describe, expect, it } from "vitest";
import type { MindMapItem, MindNodeItem } from "../bridge";
import {
  ancestorsOf,
  descendantsCount,
  firstChildOf,
  inBranch,
  newNode,
  nodeAt,
  parentOf,
  parseTyped,
  pathKey,
  pathOfText,
  siblingOf,
  typedOf,
  withDraft,
  withText,
} from "./mind-map";

const leaf = (title: string, children: MindNodeItem[] = []): MindNodeItem => ({
  ...newNode(title),
  children,
});

/** A (B, C (D)), E */
function sample(): MindMapItem {
  return {
    roots: [leaf("A", [leaf("B"), leaf("C", [leaf("D")])]), leaf("E")],
    places: [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ],
  };
}

const outline = (nodes: readonly MindNodeItem[]): string =>
  nodes
    .map((n) => (n.children.length > 0 ? `${n.title}(${outline(n.children)})` : n.title))
    .join(",");

describe("l'arbre d'une carte mentale", () => {
  it("désigne un nœud par son chemin, écrit `1.0.2`", () => {
    const map = sample();
    expect(nodeAt(map, [0, 1, 0])?.title).toBe("D");
    expect(nodeAt(map, [0, 5])).toBeNull();
    expect(nodeAt(map, [])).toBeNull();
    expect(pathKey([1, 0, 2])).toBe("1.0.2");
    expect(pathOfText("1.0.2")).toEqual([1, 0, 2]);
    expect(pathOfText("3")).toEqual([3]);
    expect(descendantsCount(map.roots[0] as MindNodeItem)).toBe(3);
  });

  it("sait si un chemin est dans la branche d'un autre", () => {
    expect(inBranch([0, 1], [0, 1])).toBe(true);
    expect(inBranch([0, 1], [0, 1, 0])).toBe(true);
    expect(inBranch([0, 1], [0])).toBe(false);
    expect(inBranch([0, 1], [0, 2])).toBe(false);
  });

  it("se déplace au clavier", () => {
    const map = sample();
    expect(parentOf([0, 1, 0])).toEqual([0, 1]);
    expect(parentOf([0])).toBeNull();
    expect(firstChildOf(map, [0])).toEqual([0, 0]);
    expect(firstChildOf(map, [1])).toBeNull();
    expect(siblingOf(map, [0], 1)).toEqual([1]);
    expect(siblingOf(map, [0], -1)).toBeNull();
    expect(siblingOf(map, [1], 1)).toBeNull();
    expect(siblingOf(map, [0, 0], 1)).toEqual([0, 1]);
    expect(siblingOf(map, [0, 1], 1)).toBeNull();
    expect(ancestorsOf([0, 1, 0])).toEqual([[0], [0, 1]]);
  });

  it("lit une saisie : la première ligne est le titre, les suivantes le détail", () => {
    expect(parseTyped("  Titre \nun\n\ndeux")).toEqual({
      title: "Titre",
      detail: ["un", "", "deux"],
    });
    expect(parseTyped("Seul")).toEqual({ title: "Seul", detail: [] });
    expect(typedOf({ ...newNode("T"), detail: ["a", "b"] })).toBe("T\na\nb");
  });
});

describe("le brouillon d'un nœud en saisie (affichage seulement : rien n'est écrit)", () => {
  it("montre un nœud vide comme dernier enfant, frère juste en dessous, ou nœud racine à sa place", () => {
    const map = sample();
    const child = withDraft(map, { kind: "child", parent: [0, 1] });
    expect(outline(child.map.roots)).toBe("A(B,C(D,)),E");
    expect(child.path).toEqual([0, 1, 1]);
    const sibling = withDraft(map, { kind: "sibling", after: [0, 0] });
    expect(outline(sibling.map.roots)).toBe("A(B,,C(D)),E");
    expect(sibling.path).toEqual([0, 1]);
    const root = withDraft(map, { kind: "root", place: { x: 9, y: 9 } });
    expect(outline(root.map.roots)).toBe("A(B,C(D)),E,");
    expect(root.path).toEqual([2]);
    expect(root.map.places[2]).toEqual({ x: 9, y: 9 });
    expect(map.roots).toHaveLength(2);
  });

  it("garde la place des nœuds racines quand le brouillon n'est pas un nœud racine", () => {
    expect(withDraft(sample(), { kind: "child", parent: [1] }).map.places).toEqual(sample().places);
    expect(withDraft(sample(), { kind: "sibling", after: [0, 0] }).map.places).toEqual(
      sample().places,
    );
  });

  it("montre le texte tapé dans le nœud, ses enfants et sa couleur gardés", () => {
    const map = sample();
    (map.roots[0] as MindNodeItem).color = "bleu";
    const typed = withText(map, [0], { title: "A2", detail: ["x"] });
    expect(nodeAt(typed, [0])).toMatchObject({ title: "A2", detail: ["x"], color: "bleu" });
    expect(nodeAt(typed, [0, 1, 0])?.title).toBe("D");
    expect(nodeAt(withText(map, [0, 1], { title: "C2", detail: [] }), [0, 1])?.title).toBe("C2");
  });
});
