// Canvas : parcours des cartes au clavier (fiche 0164, cas tranchés du 03/12 ; spécification canvas-comportement.md
// § 11 bis). Une seule carte est dans l'ordre de Tab : la carte choisie, sinon celle qui l'était, sinon la première
// (la plus haute, puis la plus à gauche). Les flèches vont à la carte la plus proche dans leur direction ; Entrée entre
// dans la carte, où Tab et Maj + Tab parcourent ses liens en boucle ; Échap revient à la carte. Les liens d'une carte
// restent hors de l'ordre de Tab tant qu'on n'y est pas entré : la carte tient seule l'ordre de Tab de son contenu.
// Une carte atteinte au clavier est amenée dans la vue (le plus petit déplacement, zoom inchangé).
import type { CanvasCardItem } from "../bridge";

export interface CardKeyboardHost {
  /** La vue du canvas : dans l'ordre de Tab seulement quand il n'a aucune carte. */
  readonly element: HTMLElement;
  cards(): readonly CanvasCardItem[];
  elementOf(id: string): HTMLElement | undefined;
  /** La carte choisie, si elle est seule choisie. */
  chosen(): string | null;
  /** Choisit la carte (elle devient la sélection). */
  choose(id: string): void;
  /** Amène la carte dans la vue, sans changer le zoom ; rien si elle y est déjà. */
  reveal(id: string): void;
}

export interface CardKeyboard {
  /** Remet l'ordre de Tab après chaque dessin du canvas. */
  update(): void;
}

type Direction = "ArrowRight" | "ArrowLeft" | "ArrowDown" | "ArrowUp";

const STEP: Record<Direction, { x: number; y: number }> = {
  ArrowRight: { x: 1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowUp: { x: 0, y: -1 },
};

/** Ce que font les raccourcis du canvas (spécification canvas-comportement.md, §§ 9 à 11). */
export interface CanvasCommands {
  selectAll(): void;
  undo(): void;
  redo(): void;
  /** Espace tenu : glisser déplace la vue. */
  space(): void;
  remove(): void;
  unselect(): void;
  fitAll(): void;
  zoomToSelection(): void;
}

/**
 * Le raccourci tapé sur le canvas, s'il en est un : avec Cmd (ou Ctrl), tout sélectionner, annuler, rétablir ; sans,
 * Espace, Suppr, Échap, Maj + 1 et Maj + 2. Seuls ceux de la spécification existent.
 */
export function canvasShortcut(
  event: KeyboardEvent,
  run: CanvasCommands,
): (() => void) | undefined {
  if (event.metaKey || event.ctrlKey) {
    const shift = event.shiftKey;
    const table: Record<string, () => void> = {
      a: run.selectAll,
      z: shift ? run.redo : run.undo,
      y: run.redo,
    };
    return table[event.key.toLowerCase()];
  }
  const digit = event.shiftKey ? event.code : "";
  if (digit === "Digit1") return run.fitAll;
  if (digit === "Digit2") return run.zoomToSelection;
  const table: Record<string, () => void> = {
    " ": run.space,
    Delete: run.remove,
    Backspace: run.remove,
    Escape: run.unselect,
  };
  return table[event.key];
}

const centre = (c: CanvasCardItem) => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 });

/** Le groupe `card` entoure-t-il le point `at` ? */
const surrounds = (card: CanvasCardItem, at: { x: number; y: number }) =>
  card.kind === "group" &&
  at.x >= card.x &&
  at.x <= card.x + card.width &&
  at.y >= card.y &&
  at.y <= card.y + card.height;

/**
 * La carte la plus proche de `from` dans la direction : parmi celles dont le centre est dans le quart de plan qui
 * s'ouvre devant elle (à 45° de part et d'autre), sinon dans le demi-plan devant elle ; la plus proche à vol d'oiseau.
 * Un groupe qui entoure `from` n'est dans aucune direction : on en sort par ses bords, pas vers son centre.
 */
export function nearestCard(
  cards: readonly CanvasCardItem[],
  from: CanvasCardItem,
  direction: Direction,
): CanvasCardItem | null {
  const start = centre(from);
  const step = STEP[direction];
  const placed = cards
    .filter((c) => c.id !== from.id && !surrounds(c, start))
    .map((card) => {
      const at = centre(card);
      const ahead = (at.x - start.x) * step.x + (at.y - start.y) * step.y;
      const aside = Math.abs((at.x - start.x) * step.y + (at.y - start.y) * step.x);
      return { card, ahead, aside, distance: Math.hypot(at.x - start.x, at.y - start.y) };
    })
    .filter((p) => p.ahead > 0);
  const nearest = (list: typeof placed) =>
    list.reduce<(typeof placed)[number] | null>(
      (best, p) => (best === null || p.distance < best.distance ? p : best),
      null,
    );
  return (nearest(placed.filter((p) => p.aside <= p.ahead)) ?? nearest(placed))?.card ?? null;
}

/** La première carte : la plus haute, puis la plus à gauche. */
const firstCard = (cards: readonly CanvasCardItem[]) =>
  [...cards].sort((a, b) => a.y - b.y || a.x - b.x)[0] ?? null;

const linksOf = (card: HTMLElement) => [...card.querySelectorAll<HTMLElement>("a[href]")];

const focus = (element: HTMLElement) => element.focus({ preventScroll: true });

class Keyboard implements CardKeyboard {
  /** La carte dans l'ordre de Tab. */
  private current: string | null = null;
  /** La carte où l'on est entré par Entrée : ses liens sont dans l'ordre de Tab. */
  private entered: HTMLElement | null = null;

  constructor(private readonly host: CardKeyboardHost) {
    // À la capture : Échap dans une carte revient à la carte, sans vider la sélection comme Échap sur le canvas.
    host.element.addEventListener("keydown", (event) => this.key(event), true);
    host.element.addEventListener("focusin", (event) => this.focused(event.target as HTMLElement));
  }

  update(): void {
    const cards = this.host.cards();
    const chosen = this.host.chosen();
    if (chosen !== null) this.current = chosen;
    if (this.current === null || this.cardOf(this.current) === undefined)
      this.current = firstCard(cards)?.id ?? null;
    this.host.element.tabIndex = cards.length === 0 ? 0 : -1;
    for (const card of cards) this.order(card.id);
  }

  /** Une carte : dans l'ordre de Tab si c'est la carte courante ; ses liens hors de l'ordre, sauf si l'on y est entré. */
  private order(id: string): void {
    const element = this.host.elementOf(id);
    if (element === undefined) return;
    element.tabIndex = id === this.current ? 0 : -1;
    if (element !== this.entered) for (const link of linksOf(element)) link.tabIndex = -1;
  }

  private cardOf(id: string): CanvasCardItem | undefined {
    return this.host.cards().find((c) => c.id === id);
  }

  private choose(id: string): void {
    this.current = id;
    if (this.host.chosen() !== id) this.host.choose(id);
  }

  private key(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    const inside =
      this.entered !== null && this.entered.contains(target) && target !== this.entered;
    if (inside) this.linkKey(event);
    else if (target.classList.contains("canvas-card")) this.cardKey(event, target);
  }

  private cardKey(event: KeyboardEvent, card: HTMLElement): void {
    if (event.key === "Enter") this.enter(card);
    else if (event.key in STEP) {
      const from = this.cardOf(card.dataset.id ?? "");
      const next = from && nearestCard(this.host.cards(), from, event.key as Direction);
      const element = next ? this.host.elementOf(next.id) : undefined;
      if (next && element) {
        this.choose(next.id);
        focus(element);
      }
    } else return;
    event.preventDefault();
  }

  private linkKey(event: KeyboardEvent): void {
    if (event.key === "Escape") this.leave();
    else if (event.key === "Tab") this.cycle(event.shiftKey);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  private enter(card: HTMLElement): void {
    const links = linksOf(card);
    if (links.length === 0) return;
    this.entered = card;
    for (const link of links) link.tabIndex = 0;
    focus(links[0] as HTMLElement);
  }

  private leave(): void {
    const card = this.entered;
    if (card === null) return;
    for (const link of linksOf(card)) link.tabIndex = -1;
    this.entered = null;
    focus(card);
  }

  /** Tab dans une carte où l'on est entré : au lien suivant ou précédent, en boucle. */
  private cycle(backward: boolean): void {
    const links = this.entered === null ? [] : linksOf(this.entered);
    const at = links.indexOf(document.activeElement as HTMLElement);
    const next = links[(at + (backward ? -1 : 1) + links.length) % links.length];
    if (next !== undefined) focus(next);
  }

  /**
   * Une carte atteinte devient la carte choisie ; quitter une carte où l'on était entré en sort. Atteinte au clavier
   * (Tab, flèches : `:focus-visible`), elle est amenée dans la vue ; cliquée à la souris, la vue ne bouge pas.
   */
  private focused(target: HTMLElement): void {
    if (!target.classList.contains("canvas-card")) return;
    if (this.entered !== null && this.entered !== target) this.leave();
    const id = target.dataset.id ?? "";
    this.choose(id);
    if (target.matches(":focus-visible")) this.host.reveal(id);
  }
}

export function connectCardKeyboard(host: CardKeyboardHost): CardKeyboard {
  return new Keyboard(host);
}
