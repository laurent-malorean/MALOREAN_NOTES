// Bulle d'aide (fiche 0136) : le nom d'un contrôle à gauche, son raccourci à droite (« Gras ⌘B »), près du contrôle.
// Un seul mécanisme pour toute la fenêtre : `connectTooltips` écoute le document, aucun bouton n'est touché un par un.
// Un contrôle a une bulle quand il porte un nom d'aide : `title` (le nom seul) et, s'il en a un, `data-shortcut`
// (le raccourci, écrit en symboles du Mac), les deux posés par `setHelp`.
import "./tooltip.css";

/** Délai du survol avant la bulle (ms) ; au focus clavier, elle vient tout de suite. */
export const HELP_DELAY_MS = 400;
/** Marge à garder entre la bulle et le bord de la fenêtre, et écart entre la bulle et son contrôle (px). */
export const HELP_MARGIN = 8;
/** Distance minimale de la flèche au bord de la bulle (px) : la flèche ne déborde jamais du coin arrondi. */
const ARROW_INSET = 14;

const BUBBLE_ID = "help-tooltip";
const NAMED = "[title]:not([title=''])";

/** Donne au contrôle son nom d'aide (`title`) et son raccourci en symboles du Mac (`data-shortcut`, absent sans raccourci). */
export function setHelp(element: HTMLElement, name: string, shortcut?: string | null): void {
  // Le même nom redonné (le micro le redit à chaque variation du niveau sonore) ne dérange pas la bulle montrée.
  if (
    shown?.anchor === element &&
    shown.name === name &&
    shown.shortcut === (shortcut || undefined)
  )
    return;
  element.title = name;
  if (shortcut) element.dataset.shortcut = shortcut;
  else delete element.dataset.shortcut;
  if (shown?.anchor === element) hide();
}

interface Shown {
  readonly anchor: HTMLElement;
  readonly name: string;
  readonly shortcut: string | undefined;
  readonly describedBy: string | null;
  readonly bubble: HTMLElement;
  readonly watcher: MutationObserver;
}

let shown: Shown | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Le contrôle qui porte un nom d'aide, en partant d'un élément de l'événement. */
function namedAbove(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(NAMED) : null;
}

/** Un autre nom que le `title` : un texte visible, `aria-label`, `aria-labelledby` ou une étiquette de champ. */
function hasOtherName(element: HTMLElement): boolean {
  return (
    element.hasAttribute("aria-label") ||
    element.hasAttribute("aria-labelledby") ||
    (element.textContent ?? "").trim() !== "" ||
    ((element as HTMLInputElement).labels?.length ?? 0) > 0
  );
}

function bubbleIn(doc: Document, host: Element): HTMLElement {
  const existing = doc.getElementById(BUBBLE_ID);
  const bubble = existing ?? doc.createElement("div");
  bubble.id = BUBBLE_ID;
  bubble.className = "help-tooltip";
  bubble.setAttribute("role", "tooltip");
  host.append(bubble);
  return bubble;
}

function fill(bubble: HTMLElement, name: string, shortcut: string | undefined): void {
  const text = bubble.ownerDocument.createElement("span");
  text.className = "help-tooltip-name";
  text.textContent = name;
  bubble.replaceChildren(text);
  if (shortcut === undefined) return;
  const keys = bubble.ownerDocument.createElement("kbd");
  keys.className = "help-tooltip-shortcut";
  keys.textContent = shortcut;
  bubble.append(keys);
}

/** Pose la bulle sous le contrôle, au-dessus s'il n'y a pas la place dessous, sans jamais sortir de la fenêtre. */
function place(bubble: HTMLElement, anchor: HTMLElement): void {
  const view = anchor.ownerDocument.documentElement;
  const around = anchor.getBoundingClientRect();
  const { width, height } = bubble.getBoundingClientRect();
  const below = around.bottom + HELP_MARGIN;
  const fitsBelow = below + height + HELP_MARGIN <= view.clientHeight;
  const above = around.top - HELP_MARGIN - height;
  const left = Math.max(
    HELP_MARGIN,
    Math.min(around.left + around.width / 2 - width / 2, view.clientWidth - width - HELP_MARGIN),
  );
  const arrow = Math.max(
    ARROW_INSET,
    Math.min(around.left + around.width / 2 - left, width - ARROW_INSET),
  );
  bubble.dataset.placement = fitsBelow || above < HELP_MARGIN ? "below" : "above";
  bubble.style.left = `${left}px`;
  bubble.style.top = `${fitsBelow || above < HELP_MARGIN ? below : above}px`;
  bubble.style.setProperty("--help-tooltip-arrow", `${arrow}px`);
}

function show(anchor: HTMLElement): void {
  hide();
  const name = anchor.title;
  const doc = anchor.ownerDocument;
  // Le nom accessible ne se perd jamais : le `title` va être retiré (la bulle native de macOS doublerait la nôtre).
  if (!hasOtherName(anchor)) anchor.setAttribute("aria-label", name);
  anchor.removeAttribute("title");
  // Un dialogue modal est dans la couche du dessus : la bulle doit y être pour se voir.
  const bubble = bubbleIn(doc, anchor.closest("dialog") ?? doc.body);
  const shortcut = anchor.dataset.shortcut;
  fill(bubble, name, shortcut);
  const describedBy = anchor.getAttribute("aria-describedby");
  anchor.setAttribute("aria-describedby", BUBBLE_ID);
  place(bubble, anchor);
  // Un contrôle retiré, caché ou grisé pendant que la bulle est montrée : elle s'en va avec lui.
  const watcher = new MutationObserver(() => {
    if (!anchor.isConnected || anchor.closest("[hidden]") !== null) hide();
  });
  watcher.observe(doc.body, { childList: true, subtree: true, attributes: true });
  shown = { anchor, name, shortcut, describedBy, bubble, watcher };
}

/** Retire la bulle et rend au contrôle son `title`, sauf si on lui en a donné un autre entre-temps. */
function hide(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  if (shown === null) return;
  const { anchor, name, describedBy, bubble, watcher } = shown;
  shown = null;
  watcher.disconnect();
  bubble.remove();
  if (describedBy === null) anchor.removeAttribute("aria-describedby");
  else anchor.setAttribute("aria-describedby", describedBy);
  if (!anchor.hasAttribute("title")) anchor.title = name;
}

/** Montre la bulle de `anchor` après `delay` ms (tout de suite à 0). */
function schedule(anchor: HTMLElement, delay: number): void {
  if (shown?.anchor === anchor) return;
  hide();
  if (delay === 0) show(anchor);
  else timer = setTimeout(() => show(anchor), delay);
}

/**
 * Branche les bulles d'aide sur le document : survol (après `HELP_DELAY_MS`) et focus clavier d'un contrôle qui porte
 * un nom d'aide ; elles disparaissent à la sortie, au clic, à la frappe, à Échap, au défilement et à la perte du focus.
 * Rend la fonction qui débranche (pour les tests).
 */
export function connectTooltips(doc: Document): () => void {
  const over = (event: Event) => {
    const anchor = namedAbove(event.target);
    if (anchor !== null) schedule(anchor, HELP_DELAY_MS);
  };
  const out = (event: Event) => {
    const to = (event as PointerEvent).relatedTarget;
    const anchor = shown?.anchor ?? null;
    if (anchor !== null && to instanceof Node && anchor.contains(to)) return;
    hide();
  };
  const focus = (event: Event) => {
    const anchor = namedAbove(event.target);
    if (anchor?.matches(":focus-visible")) schedule(anchor, 0);
  };
  const listeners: readonly (readonly [string, EventListener])[] = [
    ["pointerover", over],
    ["pointerout", out],
    ["focusin", focus],
    ["focusout", hide],
    ["pointerdown", hide],
    ["keydown", hide],
    ["scroll", hide],
    ["wheel", hide],
  ];
  for (const [type, listener] of listeners) doc.addEventListener(type, listener, true);
  return () => {
    hide();
    for (const [type, listener] of listeners) doc.removeEventListener(type, listener, true);
  };
}
