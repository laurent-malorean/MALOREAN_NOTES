// Carte mentale (fiche 0050) : l'arbre des nœuds, des fonctions pures pour le lire, le parcourir et le
// montrer. Aucune règle de geste ici (fiche 0124) : ajouter, saisir, colorer, déplacer et supprimer
// sont joués par Rust (`editMindMap`), l'écran montre la carte qu'il rend.
import type { MindMapItem, MindNodeItem, PlaceItem } from "../bridge";
import { declaredType } from "./declared-type";
import { PALETTE } from "./palette";

/** Le chemin d'un nœud : ses rangs depuis 0 (`[1, 0, 2]` s'écrit `1.0.2`). */
export type NodePath = readonly number[];

export { PALETTE };

/** Le rang d'un nœud chez son parent : le dernier du chemin. */
function lastRank(path: NodePath): number {
  return path[path.length - 1] ?? 0;
}

export function pathKey(path: NodePath): string {
  return path.join(".");
}

/** Le nœud désigné, s'il existe. */
export function nodeAt(map: MindMapItem, path: NodePath): MindNodeItem | null {
  let nodes: readonly MindNodeItem[] = map.roots;
  let found: MindNodeItem | null = null;
  for (const rank of path) {
    found = nodes[rank] ?? null;
    if (found === null) return null;
    nodes = found.children;
  }
  return found;
}

/** Combien de descendants un nœud a. */
export function descendantsCount(node: MindNodeItem): number {
  return node.children.reduce((sum, child) => sum + 1 + descendantsCount(child), 0);
}

/** Un nœud neuf, sans couleur ni enfant. */
export function newNode(title: string, detail: string[] = []): MindNodeItem {
  return { title, color: null, detail, children: [] };
}

/** Où le nœud en saisie sera ajouté : dernier enfant de `parent`, frère juste sous `after`, ou nœud racine posé à `place`. */
export type Anchor =
  | { readonly kind: "child"; readonly parent: NodePath }
  | { readonly kind: "sibling"; readonly after: NodePath }
  | { readonly kind: "root"; readonly place: PlaceItem };

/** Une copie de l'arbre dont les enfants de `above` passent par `change`. */
function withSiblings(
  map: MindMapItem,
  above: NodePath,
  change: (siblings: MindNodeItem[]) => MindNodeItem[],
): MindMapItem {
  const rebuild = (nodes: readonly MindNodeItem[], depth: number): MindNodeItem[] => {
    if (depth === above.length) return change([...nodes]);
    return nodes.map((node, rank) =>
      rank === above[depth] ? { ...node, children: rebuild(node.children, depth + 1) } : node,
    );
  };
  return { roots: rebuild(map.roots, 0), places: map.places };
}

/**
 * La carte montrée pendant la saisie d'un nœud neuf, et son chemin : un nœud vide à l'endroit où Rust l'ajoutera à la
 * validation. Un brouillon d'affichage : rien n'est écrit, et le chemin du nœud ajouté est celui que Rust rend.
 */
export function withDraft(map: MindMapItem, anchor: Anchor): { map: MindMapItem; path: NodePath } {
  const draft = newNode("");
  if (anchor.kind === "root") {
    return {
      map: { roots: [...map.roots, draft], places: [...map.places, anchor.place] },
      path: [map.roots.length],
    };
  }
  const above = anchor.kind === "child" ? anchor.parent : anchor.after.slice(0, -1);
  const rank =
    anchor.kind === "child"
      ? (nodeAt(map, anchor.parent)?.children.length ?? 0)
      : lastRank(anchor.after) + 1;
  const added = withSiblings(map, above, (siblings) => [
    ...siblings.slice(0, rank),
    draft,
    ...siblings.slice(rank),
  ]);
  return { map: added, path: [...above, rank] };
}

/** La carte montrée pendant que Rust joue la saisie : le texte tapé est déjà dans le nœud. */
export function withText(
  map: MindMapItem,
  path: NodePath,
  typed: { title: string; detail: string[] },
): MindMapItem {
  const rank = lastRank(path);
  return withSiblings(map, path.slice(0, -1), (siblings) =>
    siblings.map((node, at) => (at === rank ? { ...node, ...typed } : node)),
  );
}

/** Où un nœud glissé est déposé. */
export type Drop =
  | { readonly kind: "child"; readonly target: NodePath }
  | { readonly kind: "before" | "after"; readonly target: NodePath }
  | { readonly kind: "root"; readonly place: PlaceItem };

/** Le chemin `inner` est dans la branche de `outer` (ou est `outer`). */
export function inBranch(outer: NodePath, inner: NodePath): boolean {
  return inner.length >= outer.length && outer.every((rank, at) => rank === inner[at]);
}

/** Les mouvements de la sélection au clavier. */
export function parentOf(path: NodePath): NodePath | null {
  return path.length > 1 ? path.slice(0, -1) : null;
}

export function firstChildOf(map: MindMapItem, path: NodePath): NodePath | null {
  return (nodeAt(map, path)?.children.length ?? 0) > 0 ? [...path, 0] : null;
}

/** Le frère du dessus (`-1`) ou du dessous (`1`), dans l'ordre du fichier. */
export function siblingOf(map: MindMapItem, path: NodePath, step: -1 | 1): NodePath | null {
  const above = path.slice(0, -1);
  const count = above.length === 0 ? map.roots.length : (nodeAt(map, above)?.children.length ?? 0);
  const rank = lastRank(path) + step;
  return rank < 0 || rank >= count ? null : [...above, rank];
}

/** Les chemins des ancêtres de `path` (sans lui), pour les déplier. */
export function ancestorsOf(path: NodePath): NodePath[] {
  return path.slice(0, -1).map((_, at) => path.slice(0, at + 1));
}

/** Le chemin que dit `text` (`1.0.2`), comme Rust l'écrit. */
export function pathOfText(text: string): NodePath {
  return text.split(".").map(Number);
}

/** Le texte d'une saisie : sa première ligne est le titre, les suivantes le détail. */
export function parseTyped(text: string): { title: string; detail: string[] } {
  const [first, ...rest] = text.split("\n");
  return { title: (first ?? "").trim(), detail: rest };
}

/** Le texte d'une saisie pour un nœud : son titre puis son détail. */
export function typedOf(node: MindNodeItem): string {
  return [node.title, ...node.detail].join("\n");
}

/** La note est une carte mentale : son en-tête le déclare, comme Rust le lit (guillemets permis). */
export function isMindMapContent(content: string): boolean {
  return declaredType(content) === "carte-mentale";
}

/** Les branches pliées, par chemin. */
export type Folded = ReadonlySet<string>;
