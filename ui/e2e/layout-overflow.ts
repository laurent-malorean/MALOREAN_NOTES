// Un texte coupé ou qui déborde (étape 3 du multilingue : le portugais est plus long que le français et l'anglais) : cherche à
// l'écran les éléments qui portent du texte et que le texte dépasse, ou qui sortent de la boîte qui les découpe ou de la fenêtre.
// Les fonctions « dans la page » ci-dessous se recopient telles quelles dans la page (`String(fonction)`) : chacune ne dépend
// que de celles qui la précèdent dans `IN_PAGE`, jamais d'un import.
import { expect, type Page } from "@playwright/test";

/** Un élément dont le texte est coupé ou déborde : de quel élément, quel texte, de combien de points. */
export interface Overflow {
  readonly element: string;
  readonly text: string;
  readonly kind: "coupé" | "déborde de sa boîte" | "sort de la fenêtre" | "passe à la ligne";
  readonly by: number;
}

/** Tolérance en points : les arrondis du moteur d'affichage. */
const SLACK = 1.5;

/** Ce qui s'écrit sur une seule ligne. */
const ONE_LINE =
  'button, [role="tab"], [role="menuitem"], [role="option"], summary, .context-menu-label, .claude-tab-title';

/**
 * Du texte que l'utilisateur écrit ou dont le défilement est voulu (l'éditeur), ou que seuls les lecteurs d'écran lisent
 * (rogné à un point par construction) : pas un libellé.
 */
const NOT_LABELS = ".cm-editor, .terminal, [data-scrolls], .screen-reader-only";

function isShown(element: Element): boolean {
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const visible = style.visibility !== "hidden" && style.display !== "none";
  return visible && style.opacity !== "0" && box.width > 0 && box.height > 0;
}

function hasOwnText(element: Element): boolean {
  return [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
  );
}

function nameOf(element: Element): string {
  const classes = typeof element.className === "string" ? element.className.trim() : "";
  return element.tagName.toLowerCase() + (classes ? `.${classes.split(/\s+/).join(".")}` : "");
}

function isClipping(style: CSSStyleDeclaration): boolean {
  return (
    ["hidden", "clip", "auto", "scroll"].includes(style.overflowX) ||
    ["hidden", "clip"].includes(style.overflowY)
  );
}

function clippingAncestor(element: Element): Element | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (["hidden", "clip"].includes(getComputedStyle(parent).overflowX)) return parent;
  }
  return null;
}

/** Le nombre de lignes que prend le texte propre d'un élément (les icônes et les enfants ne comptent pas). */
function lineCount(element: Element): number {
  const lines = new Set<number>();
  for (const node of element.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? "").trim() === "") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) lines.add(Math.round(rect.top));
  }
  return lines.size;
}

/** Le texte d'un élément est dépassé par sa boîte : de combien de points (0 s'il ne l'est pas). */
function textCutBy(element: Element, slack: number): number {
  const style = getComputedStyle(element);
  const wide = element.scrollWidth - element.clientWidth;
  if (wide > slack && (isClipping(style) || style.textOverflow === "ellipsis")) return wide;
  const tall = element.scrollHeight - element.clientHeight;
  return tall > slack && ["hidden", "clip"].includes(style.overflowY) ? tall : 0;
}

/** De combien l'élément sort de la boîte qui le découpe, et de la fenêtre. */
function pastBoxBy(element: Element): { box: number; window: number } {
  const box = element.getBoundingClientRect();
  const cutter = clippingAncestor(element);
  const outer = cutter?.getBoundingClientRect();
  return {
    box: outer ? Math.max(box.right - outer.right, outer.left - box.left) : 0,
    window: Math.max(box.right - window.innerWidth, -box.left),
  };
}

/** Ce qui ne va pas dans un élément qui porte du texte. */
function overflowsOfElement(element: Element, slack: number, oneLine: string): Overflow[] {
  const text = (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  const found: Overflow[] = [];
  const add = (kind: Overflow["kind"], by: number) =>
    found.push({ element: nameOf(element), text, kind, by: Math.round(by) });
  const cut = textCutBy(element, slack);
  if (cut > 0) add("coupé", cut);
  const past = pastBoxBy(element);
  if (past.box > slack) add("déborde de sa boîte", past.box);
  if (past.window > slack) add("sort de la fenêtre", past.window);
  // Un bouton, un onglet, une entrée de menu ou un libellé tient sur une ligne : qu'il passe à la ligne, c'est une place qui manque.
  const lines = element.matches(oneLine) ? lineCount(element) : 0;
  if (lines > 1) add("passe à la ligne", lines);
  return found;
}

/** Le texte d'un champ vide (`placeholder`) n'est pas un nœud de texte : sa largeur se mesure avec la police du champ. */
function placeholdersCut(slack: number): Overflow[] {
  const found: Overflow[] = [];
  const ruler = document.createElement("span");
  ruler.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
  document.body.append(ruler);
  for (const field of document.querySelectorAll("input[placeholder], textarea[placeholder]")) {
    if (!isShown(field)) continue;
    const style = getComputedStyle(field);
    for (const property of ["fontFamily", "fontSize", "fontWeight", "letterSpacing"] as const) {
      ruler.style[property] = style[property];
    }
    const text = field.getAttribute("placeholder") ?? "";
    ruler.textContent = text;
    const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const by = ruler.getBoundingClientRect().width - room;
    if (by > slack) found.push({ element: nameOf(field), text, kind: "coupé", by: Math.round(by) });
  }
  ruler.remove();
  return found;
}

function scan(slack: number, oneLine: string, notLabels: string): Overflow[] {
  const found = placeholdersCut(slack);
  for (const element of document.querySelectorAll("body *")) {
    if (!isShown(element) || !hasOwnText(element) || element.closest(notLabels)) continue;
    found.push(...overflowsOfElement(element, slack, oneLine));
  }
  return found;
}

/** Les fonctions de la page, dans l'ordre : chacune ne dépend que de celles d'avant. */
const IN_PAGE = [
  isShown,
  hasOwnText,
  nameOf,
  isClipping,
  clippingAncestor,
  lineCount,
  textCutBy,
  pastBoxBy,
  overflowsOfElement,
  placeholdersCut,
  scan,
];

export function overflowsOf(page: Page): Promise<Overflow[]> {
  const call = `scan(${SLACK}, ${JSON.stringify(ONE_LINE)}, ${JSON.stringify(NOT_LABELS)})`;
  const script = `(() => {\n${IN_PAGE.map(String).join("\n")}\nreturn ${call};\n})()`;
  return page.evaluate(script) as Promise<Overflow[]>;
}

/**
 * Attend que l'écran soit peint : une disposition qui suit une largeur par un `ResizeObserver` (la colonne à deux zones,
 * `ui/src/screens/note-zones.ts`) se range après la mise en page qui suit un changement de largeur, avant que l'image
 * soit peinte ; lue juste après une touche, la page montrerait encore un état que l'utilisateur ne voit jamais.
 */
function paintedFrame(page: Page): Promise<unknown> {
  return page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/** Échoue si l'écran montre un texte coupé ou qui déborde ; `where` dit de quel écran il s'agit. */
export async function expectNoOverflow(page: Page, where: string): Promise<void> {
  await paintedFrame(page);
  expect(await overflowsOf(page), `texte coupé ou débordant : ${where}`).toEqual([]);
}
