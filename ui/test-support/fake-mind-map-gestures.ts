// Un faux de Rust pour les gestes de la carte mentale (fiche 0124) : les tests de l'écran et les parcours le branchent à la
// place de la commande `edit_mind_map`. Il rend ce que Rust rend (la carte après le geste, le chemin du nœud touché) et
// refuse de la même façon. Un faux : les vraies règles sont celles du domaine (Rust), qui jouent aussi les cas de
// `ui/test-support/mind-map-gestures.json`, joués ici par `fake-mind-map-gestures.test.ts` ; l'écran n'a aucune règle de geste.
import type { MindMapEditItem, MindMapGestureItem, MindMapItem, MindNodeItem } from "../src/bridge";

/** La clé de l'erreur que Rust rend pour un geste refusé. */
export const REFUSED = "erreurs-carte-mentale-geste-refuse";

const refuse = (detail: string) => ({ key: REFUSED, params: { detail } });
const PALETTE = [
  "rouge",
  "orange",
  "jaune",
  "vert",
  "turquoise",
  "bleu",
  "violet",
  "rose",
  "marron",
  "ardoise",
];

type Path = number[];

function pathOf(text: string): Path {
  if (!/^\d+(\.\d+)*$/.test(text.trim())) throw refuse(`invalid node path: ${text}`);
  return text.trim().split(".").map(Number);
}

const inBranch = (outer: Path, inner: Path) =>
  outer.length <= inner.length && outer.every((rank, at) => rank === inner[at]);

/** La branche déplacée retirée, le chemin d'un nœud qui la suit dans la même fratrie recule d'un rang. */
function afterRemoval(path: Path, removed: Path): Path {
  const depth = removed.length - 1;
  const sameParent =
    path.length > depth && removed.slice(0, depth).every((r, at) => r === path[at]);
  if (!sameParent || (path[depth] ?? 0) <= (removed[depth] ?? 0)) return path;
  return path.map((rank, at) => (at === depth ? rank - 1 : rank));
}

function typedNode(title: string, detail: string): MindNodeItem {
  const trimmed = title.trim();
  if (trimmed === "") throw refuse("the title of a node cannot be empty");
  if (/[\r\n]/.test(trimmed)) throw refuse("the title of a node fits on a single line");
  const lines = detail.replaceAll("\r\n", "\n").split("\n");
  while (lines.length > 0 && (lines.at(-1) ?? "").trim() === "") lines.pop();
  return { title: trimmed, color: null, detail: lines, children: [] };
}

type Place = { x: number; y: number };

/** La carte que le faux change, avec les opérations de base des gestes. */
class Tree {
  readonly map: MindMapItem;

  constructor(before: MindMapItem) {
    this.map = structuredClone(before);
  }

  siblings(above: readonly number[]): MindNodeItem[] | undefined {
    return above.reduce<MindNodeItem[] | undefined>(
      (list, rank) => list?.[rank]?.children,
      this.map.roots,
    );
  }

  need(path: Path): MindNodeItem {
    const node = this.siblings(path.slice(0, -1))?.[path.at(-1) ?? 0];
    if (node === undefined) throw refuse(`the node ${path.join(".")} does not exist in the map`);
    return node;
  }

  insert(above: Path, rank: number, node: MindNodeItem, place?: Place): Path {
    const list = this.siblings(above) as MindNodeItem[];
    const at = Math.min(rank, list.length);
    list.splice(at, 0, node);
    if (above.length === 0) this.map.places.splice(at, 0, place ?? { x: 0, y: at * 160 });
    return [...above, at];
  }

  remove(path: Path): void {
    (this.siblings(path.slice(0, -1)) as MindNodeItem[]).splice(path.at(-1) ?? 0, 1);
    if (path.length === 1) this.map.places.splice(path[0] ?? 0, 1);
  }

  done(node: Path): MindMapEditItem {
    return { map: this.map, node: node.join(".") };
  }
}

type Gesture<K extends MindMapGestureItem["kind"]> = Extract<MindMapGestureItem, { kind: K }>;

function add(tree: Tree, gesture: Gesture<"addChild" | "addSibling" | "addRoot">): MindMapEditItem {
  const node = typedNode(gesture.title, gesture.detail);
  if (gesture.kind === "addRoot") {
    return tree.done(tree.insert([], tree.map.roots.length, node, gesture.place ?? undefined));
  }
  const at = pathOf(gesture.node);
  const parent = tree.need(at);
  if (gesture.kind === "addChild") return tree.done(tree.insert(at, parent.children.length, node));
  return tree.done(tree.insert(at.slice(0, -1), (at.at(-1) ?? 0) + 1, node));
}

function change(tree: Tree, gesture: Gesture<"edit" | "color">): MindMapEditItem {
  const at = pathOf(gesture.node);
  const node = tree.need(at);
  if (gesture.kind === "edit") {
    const typed = typedNode(gesture.title, gesture.detail);
    Object.assign(node, { title: typed.title, detail: typed.detail });
    return tree.done(at);
  }
  const color = gesture.color?.trim().toLowerCase() ?? "aucune";
  if (color !== "aucune" && !PALETTE.includes(color))
    throw refuse(`unknown color: ${gesture.color}`);
  node.color = color === "aucune" ? null : color;
  return tree.done(at);
}

function move(tree: Tree, gesture: Gesture<"move">): MindMapEditItem {
  const from = pathOf(gesture.node);
  const moving = structuredClone(tree.need(from));
  const { drop } = gesture;
  if (drop.kind === "root") {
    if (from.length === 1) {
      tree.map.places[from[0] ?? 0] = drop.place;
      return tree.done(from);
    }
    tree.remove(from);
    return tree.done(tree.insert([], tree.map.roots.length, moving, drop.place));
  }
  const target = pathOf(drop.target);
  tree.need(target);
  if (inBranch(from, target))
    throw refuse("a node cannot be moved onto itself or into its own branch");
  const shifted = afterRemoval(target, from);
  const own = from.length === 1 ? tree.map.places[from[0] ?? 0] : undefined;
  tree.remove(from);
  if (drop.kind === "child") {
    return tree.done(tree.insert(shifted, tree.need(shifted).children.length, moving));
  }
  const rank = (shifted.at(-1) ?? 0) + (drop.kind === "after" ? 1 : 0);
  return tree.done(tree.insert(shifted.slice(0, -1), rank, moving, own));
}

/** Le geste joué sur `before` : la carte après et le chemin du nœud touché ; refusé, il lève l'erreur de Rust. */
export function playGesture(before: MindMapItem, gesture: MindMapGestureItem): MindMapEditItem {
  const tree = new Tree(before);
  switch (gesture.kind) {
    case "addChild":
    case "addSibling":
    case "addRoot":
      return add(tree, gesture);
    case "edit":
    case "color":
      return change(tree, gesture);
    case "move":
      return move(tree, gesture);
    case "delete": {
      const at = pathOf(gesture.node);
      tree.need(at);
      tree.remove(at);
      return tree.done(at);
    }
  }
}
