// Carte mentale (fiche 0124) : ce que l'utilisateur fait, dit comme les gestes que Rust joue (`editMindMap`). Aucune règle ici :
// un chemin s'écrit `1.0.2`, un détail se donne d'un bloc ; Rust décide de ce que le geste change et refuse ce qui n'a pas de sens.
import type { MindMapGestureItem } from "../bridge";
import type { Anchor, Drop, NodePath } from "./mind-map";
import { pathKey } from "./mind-map";

/** Le texte d'une saisie : sa première ligne est le titre, les suivantes le détail. */
export interface Typed {
  readonly title: string;
  readonly detail: readonly string[];
}

const block = (typed: Typed) => ({ title: typed.title, detail: typed.detail.join("\n") });

/** Le geste que valide une saisie : un nœud ajouté là où `anchor` le dit, ou le texte du nœud `path` changé (sans `anchor`). */
export function typedGesture(
  anchor: Anchor | null,
  path: NodePath,
  typed: Typed,
): MindMapGestureItem {
  if (anchor === null) return { kind: "edit", node: pathKey(path), ...block(typed) };
  switch (anchor.kind) {
    case "child":
      return { kind: "addChild", node: pathKey(anchor.parent), ...block(typed) };
    case "sibling":
      return { kind: "addSibling", node: pathKey(anchor.after), ...block(typed) };
    case "root":
      return { kind: "addRoot", place: anchor.place, ...block(typed) };
  }
}

/** Le geste qui remplace un ajout refusé parce que son parent ou son frère a disparu : un nœud racine, à la place par défaut. */
export function insteadGesture(
  anchor: Anchor | null,
  typed: Typed,
): MindMapGestureItem | undefined {
  return anchor === null || anchor.kind === "root"
    ? undefined
    : { kind: "addRoot", ...block(typed) };
}

export const colorGesture = (path: NodePath, color: string | null): MindMapGestureItem => ({
  kind: "color",
  node: pathKey(path),
  color,
});

export const deleteGesture = (path: NodePath): MindMapGestureItem => ({
  kind: "delete",
  node: pathKey(path),
});

/** Le glisser-déposer de la branche `from`. */
export function dropGesture(from: NodePath, drop: Drop): MindMapGestureItem {
  const node = pathKey(from);
  return {
    kind: "move",
    node,
    drop:
      drop.kind === "root"
        ? { kind: "root", place: drop.place }
        : { kind: drop.kind, target: pathKey(drop.target) },
  };
}
