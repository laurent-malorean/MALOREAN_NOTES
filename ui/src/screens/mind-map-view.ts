// Carte mentale à l'écran (fiche 0050) : les nœuds, les liens, la vue, la sélection, la saisie et
// le glisser-déposer. Aucune règle de geste ici (fiche 0124) : chaque geste est joué par Rust sur le
// fichier, l'écran montre la carte qu'il rend, et garde la disposition, la vue et l'annulation.
import type { MindMapEditItem, MindMapGestureItem, MindMapItem } from "../bridge";
import {
  type Anchor,
  ancestorsOf,
  descendantsCount,
  type NodePath,
  nodeAt,
  parentOf,
  parseTyped,
  pathKey,
  pathOfText,
  siblingOf,
  typedOf,
  withDraft,
  withText,
} from "../state/mind-map";
import { t } from "../i18n";
import { imageFrame } from "../state/mind-map-image";
import {
  colorGesture,
  deleteGesture,
  dropGesture,
  insteadGesture,
  typedGesture,
} from "../state/mind-map-gestures";
import { changed, EMPTY_HISTORY, type MapHistory, redone, undone } from "../state/mind-map-history";
import { type Box, bounds, layoutMap, placeBelow } from "../state/mind-map-layout";
import {
  centredOn,
  fitted,
  type Point,
  panned,
  revealed,
  toMap,
  type Viewport,
  wheeled,
  ZOOM_STEP,
  zoomed,
} from "../state/mind-map-viewport";
import { mapImage } from "./mind-map-image";
import { showContextMenu } from "../components/assembled/context-menu";
import { nodeMenu } from "./mind-map-menu";
import { MapEditor } from "./mind-map-editor";
import { inputOf, placedInput } from "./mind-map-input";
import { nodeKey, type KeyHost } from "./mind-map-keys";
import { createNodeRenderer } from "./mind-map-nodes";
import {
  confirmDeletion,
  drawLinks,
  followLink,
  nodeElement,
  pathOfTarget,
} from "./mind-map-paint";
import { dropTarget, startDrag, startPan } from "./mind-map-drag";
import { createViewControls, type ViewControls } from "../components/assembled/view-controls";
import "./mind-map.css";
import { composingKey } from "../components/base/composition";

export interface MindMapDeps {
  /** Joue un geste sur le fichier : rend la carte qu'il dit ensuite et le chemin du nœud touché. */
  readonly edit: (gesture: MindMapGestureItem) => Promise<MindMapEditItem>;
  /** Enregistre la carte entière : annuler et rétablir seulement. */
  readonly save: (map: MindMapItem) => Promise<void>;
  /** La carte telle que le fichier la dit maintenant. */
  readonly read: () => Promise<MindMapItem>;
  /** Un message d'information. */
  readonly notice: (message: string) => void;
  /** Suit un lien `[[titre]]`. */
  readonly openWikiLink: (title: string, inNewTab: boolean) => void;
  /** Suit un autre lien. */
  readonly openLink: (target: string) => void;
  readonly error: (error: unknown) => void;
  readonly resolveImage: (src: string) => string;
  /** Enregistre l'image PNG de la carte entière (fenêtre d'enregistrement du Mac). */
  readonly exportImage: (png: Uint8Array) => Promise<void>;
  /** Les branches pliées de cette carte, gardées sur ce Mac. */
  readonly folded: {
    load(): readonly string[];
    store(keys: readonly string[]): void;
  };
}

export interface MindMapView {
  readonly element: HTMLElement;
  /** La carte lue sur le disque : remplace celle montrée (après la saisie en cours). */
  setMap(map: MindMapItem): void;
  map(): MindMapItem;
  show(): void;
  hide(): void;
  /** Choisit un nœud, ses ancêtres dépliés, la vue centrée sur lui. */
  reveal(path: NodePath): void;
  selected(): NodePath | null;
  destroy(): void;
}

const SVG = "http://www.w3.org/2000/svg";

interface Editing {
  readonly path: NodePath;
  /** La carte avant l'ajout du nœud, ou avant sa modification. */
  readonly before: MindMapItem;
  /** Où le nœud neuf sera ajouté ; rien pour un nœud qui existe. */
  readonly anchor: Anchor | null;
  readonly area: HTMLTextAreaElement;
}

class MindMapScreen implements MindMapView {
  readonly element = document.createElement("div");
  private readonly world = document.createElement("div");
  private readonly links = document.createElementNS(SVG, "svg");
  private readonly probe = document.createElement("div");
  private readonly empty = document.createElement("p");
  private readonly renderer = createNodeRenderer((src) => this.deps.resolveImage(src));
  private current: MindMapItem = { roots: [], places: [] };
  private readonly editor: MapEditor;
  private readonly controls: ViewControls;
  private history: MapHistory = EMPTY_HISTORY;
  private chosen: NodePath | null = null;
  private readonly folded: Set<string>;
  private viewport: Viewport = { x: 0, y: 0, scale: 1 };
  private boxes: readonly Box[] = [];
  private editing: Editing | null = null;
  private deferred: MindMapItem | null = null;
  private needsFit = true;
  private visible = false;
  private drawing = 0;

  constructor(private readonly deps: MindMapDeps) {
    this.folded = new Set(deps.folded.load());
    this.editor = new MapEditor(deps, {
      reloaded: (disk) => this.reload(disk),
      refreshed: (disk) => this.setMap(disk),
    });

    this.element.className = "mind-map";
    this.element.tabIndex = 0;
    this.element.hidden = true;
    this.world.className = "mind-map-world";
    this.links.setAttribute("class", "mind-map-links");
    this.probe.className = "mind-map-node mind-map-probe";
    this.empty.className = "mind-map-empty";
    this.empty.textContent = t("carte-mentale-vide");
    this.world.append(this.links, this.probe);
    this.controls = createViewControls({
      zoomOut: () => this.zoomBy(1 / ZOOM_STEP),
      zoomIn: () => this.zoomBy(ZOOM_STEP),
      fitAll: () => this.fit(),
      exportImage: () => this.exportImage(),
    });
    this.element.append(this.world, this.empty, this.controls.element);
    this.listen();
  }

  map(): MindMapItem {
    return this.current;
  }

  selected(): NodePath | null {
    return this.chosen;
  }

  show(): void {
    this.visible = true;
    this.element.hidden = false;
    this.draw();
  }

  hide(): void {
    this.visible = false;
    this.element.hidden = true;
  }

  destroy(): void {
    this.element.remove();
  }

  setMap(map: MindMapItem): void {
    if (this.editing !== null) {
      this.deferred = map;
      return;
    }
    // Ce qui est en train d'être joué est déjà montré ; la fin des gestes relit le fichier.
    if (this.editor.busy()) return;
    this.editor.reset(map);
    if (JSON.stringify(map) === JSON.stringify(this.current) && !this.needsFit) return;
    this.current = map;
    this.history = EMPTY_HISTORY;
    if (this.chosen !== null && nodeAt(map, this.chosen) === null) this.chosen = null;
    this.draw();
  }

  reveal(path: NodePath): void {
    for (const above of ancestorsOf(path)) this.folded.delete(pathKey(above));
    this.deps.folded.store([...this.folded]);
    this.chosen = path;
    this.draw(() => {
      const box = this.boxes.find((b) => pathKey(b.path) === pathKey(path));
      if (box) this.viewport = centredOn(this.viewport, this.rect(box), this.size());
      this.apply();
    });
  }

  // --- Dessin ---------------------------------------------------------------------------

  private size() {
    return { w: this.element.clientWidth, h: this.element.clientHeight };
  }

  private rect(box: Box) {
    return { x: box.x, y: box.y, w: box.width, h: box.height };
  }

  /** Met l'écran en accord avec la carte ; les textes pas encore mis en forme le sont d'abord. */
  private draw(after?: () => void): void {
    if (!this.visible) return;
    const token = ++this.drawing;
    const pending = this.renderer.missing(this.current.roots);
    const finish = () => {
      if (token !== this.drawing) return;
      this.paint();
      after?.();
    };
    if (pending.length === 0) finish();
    else void this.renderer.prepare(pending).then(finish).catch(this.deps.error);
  }

  private paint(): void {
    const layout = layoutMap(this.current, this.folded, this.renderer.measure(this.probe));
    this.boxes = layout.boxes;
    this.world.replaceChildren(this.links, this.probe);
    this.empty.hidden = this.current.roots.length > 0;
    drawLinks(this.links, layout);
    const byKey = new Map(layout.boxes.map((box) => [pathKey(box.path), box]));
    for (const box of layout.boxes) {
      const state = {
        selected: this.chosen !== null && pathKey(this.chosen) === pathKey(box.path),
        editing: this.editing !== null && pathKey(this.editing.path) === pathKey(box.path),
      };
      this.world.append(nodeElement(this.renderer, box, state, () => this.toggleFold(box.path)));
    }
    if (this.editing) {
      this.world.append(
        placedInput(this.editing.area, byKey.get(pathKey(this.editing.path)) ?? this.boxes[0]),
      );
    }
    if (this.needsFit && this.size().w > 0) {
      this.needsFit = false;
      this.viewport = fitted(bounds(layout.boxes), this.size());
    }
    this.apply();
  }

  private apply(): void {
    const { x, y, scale } = this.viewport;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    this.controls.zoom(scale);
  }

  private toggleFold(path: NodePath): void {
    const key = pathKey(path);
    if (this.folded.has(key)) this.folded.delete(key);
    else this.folded.add(key);
    this.deps.folded.store([...this.folded]);
    this.draw();
  }

  // --- Vue ------------------------------------------------------------------------------

  private fit(): void {
    this.viewport = fitted(bounds(this.boxes), this.size());
    this.apply();
  }

  private exportImage(): void {
    const frame = imageFrame(bounds(this.boxes));
    if (frame === null) return this.deps.notice(t("carte-mentale-vide-rien-a-exporter"));
    mapImage(frame, this.element, this.world, this.links)
      .then((png) => this.deps.exportImage(png))
      .catch(this.deps.error);
  }

  private zoomBy(factor: number): void {
    const { w, h } = this.size();
    this.viewport = zoomed(this.viewport, factor, { x: w / 2, y: h / 2 });
    this.apply();
  }

  private viewPoint(event: { clientX: number; clientY: number }): Point {
    const at = this.element.getBoundingClientRect();
    return { x: event.clientX - at.left, y: event.clientY - at.top };
  }

  private mapPoint(event: { clientX: number; clientY: number }): Point {
    return toMap(this.viewport, this.viewPoint(event));
  }

  private boxOf(path: NodePath): Box | undefined {
    return this.boxes.find((box) => pathKey(box.path) === pathKey(path));
  }

  private choose(path: NodePath | null): void {
    this.chosen = path;
    this.draw(() => {
      const box = path === null ? undefined : this.boxOf(path);
      if (box) {
        this.viewport = revealed(this.viewport, this.rect(box), this.size());
        this.apply();
      }
    });
  }

  // --- Changements ----------------------------------------------------------------------

  /** Joue le geste par Rust : la carte qu'il rend remplace la nôtre, et le nœud que `choose` dit est choisi. */
  private commit(
    gesture: MindMapGestureItem,
    choose: (done: MindMapEditItem) => NodePath | null,
    options: { before?: MindMapItem; instead?: MindMapGestureItem } = {},
  ): void {
    this.editor.run(async () => {
      const before = options.before ?? this.current;
      const done = await this.editor.play(gesture, options.instead);
      if (done === null) return;
      this.history = changed(this.history, before);
      this.current = done.map;
      this.choose(choose(done));
    });
  }

  /** Un geste n'a pas pu être joué : la carte du fichier remplace la nôtre. */
  private reload(disk: MindMapItem): void {
    this.current = disk;
    this.editor.reset(disk);
    this.history = EMPTY_HISTORY;
    if (this.chosen !== null && nodeAt(disk, this.chosen) === null) this.chosen = null;
    this.draw();
    this.deps.notice(t("carte-mentale-rechargee"));
  }

  private undo(redo: boolean): void {
    this.editor.run(async () => {
      const result = (redo ? redone : undone)(this.history, this.current);
      if (result === null) return;
      this.current = result.map;
      this.history = result.history;
      if (this.chosen !== null && nodeAt(this.current, this.chosen) === null) this.chosen = null;
      this.draw();
      await this.editor.replace(result.map);
    });
  }

  private async remove(path: NodePath): Promise<void> {
    const node = nodeAt(this.current, path);
    if (node === null) return;
    const count = descendantsCount(node);
    if (count > 0 && !(await confirmDeletion(this.element, count))) return;
    // Le nœud qui prend sa place : le frère de dessous, sinon celui de dessus, sinon le parent.
    const below = siblingOf(this.current, path, 1) !== null;
    const after = below ? path : (siblingOf(this.current, path, -1) ?? parentOf(path));
    this.commit(deleteGesture(path), () => after);
  }

  private setColor(path: NodePath, color: string | null): void {
    this.commit(colorGesture(path, color), () => path);
  }

  // --- Saisie ---------------------------------------------------------------------------

  /** Ajoute un nœud vide et le met en saisie ; il n'existe qu'une fois validé. */
  private add(kind: "child" | "sibling", path: NodePath): void {
    if (kind === "child") this.folded.delete(pathKey(path));
    // Entrée sur un nœud racine ajoute un nœud racine, posé sous sa branche.
    if (kind === "child") this.draft({ kind: "child", parent: path });
    else if (path.length > 1) this.draft({ kind: "sibling", after: path });
    else this.draft({ kind: "root", place: placeBelow(this.boxes, path) });
  }

  /** Le brouillon du nœud neuf, après les gestes en cours : celui qui le précède a pu changer la carte. */
  private draft(anchor: Anchor): void {
    this.editor.run(async () => {
      const parent =
        anchor.kind === "root" ? [] : anchor.kind === "child" ? anchor.parent : anchor.after;
      if (parent.length > 0 && nodeAt(this.current, parent) === null) return;
      const before = this.current;
      const drafted = withDraft(before, anchor);
      this.current = drafted.map;
      this.chosen = drafted.path;
      this.beginEdit(drafted.path, before, anchor);
    });
  }

  private beginEdit(path: NodePath, before: MindMapItem, anchor: Anchor | null): void {
    this.finishEdit(false);
    const node = nodeAt(this.current, path);
    if (node === null) return;
    const area = inputOf(typedOf(node));
    this.editing = { path, before, anchor, area };
    area.addEventListener("keydown", (event) => this.editKey(event, area));
    area.addEventListener("blur", () => {
      if (this.editing?.area === area) this.validate(false);
    });
    this.draw(() => {
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
      const box = this.boxOf(path);
      if (box) {
        this.viewport = revealed(this.viewport, this.rect(box), this.size());
        this.apply();
      }
    });
  }

  private editKey(event: KeyboardEvent, area: HTMLTextAreaElement): void {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      this.finishEdit(true);
    } else if (event.key === "Enter" && !event.shiftKey && !composingKey(event)) {
      event.preventDefault();
      this.validate(true);
    } else if (event.key === "Tab") {
      event.preventDefault();
      const path = this.editing?.path;
      if (path && this.validate(true)) this.add("child", path);
    } else if (area.value === "") {
      area.style.height = "";
    }
  }

  /** Valide la saisie ; une première ligne vide est refusée et le nœud reste en saisie. */
  private validate(keepFocus: boolean): boolean {
    const editing = this.editing;
    if (editing === null) return false;
    const typed = parseTyped(editing.area.value);
    if (typed.title === "") {
      editing.area.classList.add("refused");
      if (!keepFocus) this.finishEdit(true);
      return false;
    }
    this.editing = null;
    editing.area.remove();
    const next = withText(this.current, editing.path, typed);
    if (editing.anchor === null && JSON.stringify(next) === JSON.stringify(editing.before)) {
      this.current = editing.before;
      this.choose(editing.path);
    } else {
      // Le texte tapé reste montré pendant que Rust joue le geste.
      this.current = next;
      this.draw();
      this.commit(
        typedGesture(editing.anchor, editing.path, typed),
        (done) => pathOfText(done.node),
        {
          before: editing.before,
          instead: insteadGesture(editing.anchor, typed),
        },
      );
    }
    this.afterEdit(keepFocus);
    return true;
  }

  /** Abandonne la saisie : un nœud neuf est retiré. */
  private finishEdit(cancel: boolean): void {
    const editing = this.editing;
    if (editing === null) return;
    this.editing = null;
    editing.area.remove();
    if (cancel || editing.anchor !== null) {
      this.current = editing.before;
      this.chosen = editing.anchor !== null ? parentOf(editing.path) : editing.path;
      this.draw();
    }
    this.afterEdit(true);
  }

  private afterEdit(focus: boolean): void {
    if (focus) this.element.focus();
    const later = this.deferred;
    this.deferred = null;
    if (later !== null) this.setMap(later);
  }

  // --- Souris et clavier ----------------------------------------------------------------

  private listen(): void {
    const el = this.element;
    el.addEventListener("keydown", (event) => this.key(event));
    el.addEventListener("wheel", (event) => this.wheel(event), { passive: false });
    el.addEventListener("pointerdown", (event) => this.pointerDown(event));
    el.addEventListener("dblclick", (event) => this.doubleClick(event));
    el.addEventListener("contextmenu", (event) => this.contextMenu(event));
    el.addEventListener("click", (event) => followLink(event, this.deps));
  }

  private wheel(event: WheelEvent): void {
    event.preventDefault();
    this.viewport = wheeled(this.viewport, event, this.viewPoint(event));
    this.apply();
  }

  private pointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".mind-map-controls, .mind-map-input, .mind-map-confirm, a")) return;
    this.element.focus({ preventScroll: true });
    // Le clic redessine les nœuds : sans capture, plus ni clic ni double-clic.
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      /* pointeur déjà relâché : rien à suivre */
    }
    const path = pathOfTarget(target);
    if (path === null) this.panByDragging(event);
    else this.pressNode(event, path);
  }

  private panByDragging(event: PointerEvent): void {
    this.finishEdit(false);
    startPan(event, {
      by: (dx, dy) => {
        this.viewport = panned(this.viewport, dx, dy);
        this.apply();
      },
      onClick: () => this.choose(null),
    });
  }

  private pressNode(event: PointerEvent, path: NodePath): void {
    this.finishEdit(false);
    const box = this.boxOf(path);
    if (!box) return;
    startDrag(event, {
      world: this.world,
      boxes: this.boxes,
      from: box,
      point: (e) => this.mapPoint(e),
      onClick: () => this.choose(path),
      onDrop: (drop) => this.commit(dropGesture(path, drop), (done) => pathOfText(done.node)),
      dropAt: (at, dragged) => dropTarget(this.boxes, at, dragged),
    });
  }

  private doubleClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest(".mind-map-controls, .mind-map-input")) return;
    // Le premier clic a redessiné les nœuds : le nœud est sous le pointeur, plus la cible.
    const path =
      pathOfTarget(document.elementFromPoint(event.clientX, event.clientY)) ?? pathOfTarget(target);
    if (path !== null) {
      this.chosen = path;
      this.beginEdit(path, this.current, null);
      return;
    }
    const at = this.mapPoint(event);
    this.draft({ kind: "root", place: { x: at.x, y: at.y } });
  }

  private contextMenu(event: MouseEvent): void {
    event.preventDefault();
    const path = pathOfTarget(event.target);
    if (path === null) return;
    this.choose(path);
    const node = nodeAt(this.current, path);
    const entries = nodeMenu(this.keyHost, path, node?.color ?? null);
    showContextMenu(event.clientX, event.clientY, entries, undefined, { subject: node?.title });
  }

  private key(event: KeyboardEvent): void {
    if (this.editing !== null) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      this.undo(event.shiftKey);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || this.chosen === null) return;
    if (nodeKey(this.keyHost, event.key, this.chosen)) event.preventDefault();
  }

  private readonly keyHost: KeyHost = {
    map: () => this.current,
    add: (kind, path) => this.add(kind, path),
    edit: (path) => this.beginEdit(path, this.current, null),
    remove: (path) => void this.remove(path),
    choose: (path) => this.choose(path),
    color: (path, color) => this.setColor(path, color),
    unfold: (path) => {
      this.folded.delete(pathKey(path));
      this.deps.folded.store([...this.folded]);
    },
  };
}

export function createMindMapView(deps: MindMapDeps): MindMapView {
  return new MindMapScreen(deps);
}
