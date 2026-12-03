// Aide des contrats de comportement des composants assemblés (fiche 0164, `doc/developpement/design-system.md` § 4.2) :
// ce que chaque fichier `*.contract.browser.test.ts` vérifie de la même façon (l'élément d'origine qui tient le
// focus, un clic hors du composant, une fenêtre posée dessous, le nom lu par les lecteurs d'écran, un bouton atteint
// au clavier). Code de test seulement : aucun module de l'application ne l'importe.
import { expect } from "vitest";
import { textButton } from "../src/components/base/button";

/** L'élément d'origine : un bouton de la page qui tient le focus avant l'ouverture du composant. */
export function origin(): HTMLButtonElement {
  const button = textButton("Origine", { className: "contract-origin" });
  document.body.append(button);
  button.focus();
  return button;
}

/** Une fenêtre de l'application (la fenêtre d'une action du CRM) : toute la page, sur la couche des fenêtres du thème. */
export function windowLayer(): HTMLElement {
  const window = document.createElement("div");
  window.className = "contract-window";
  window.style.cssText = "position: fixed; inset: 0; z-index: var(--layer-windows)";
  document.body.append(window);
  return window;
}

/** Un clic de la souris hors du composant : sur un élément de la page qui prend le focus, comme une vraie page. */
export function clickOutside(): HTMLElement {
  const elsewhere = document.createElement("input");
  elsewhere.className = "contract-elsewhere";
  elsewhere.setAttribute("aria-label", "Ailleurs");
  elsewhere.style.cssText = "position: fixed; right: 0; bottom: 0; width: 20px; height: 20px";
  document.body.append(elsewhere);
  const at = { bubbles: true, cancelable: true, composed: true };
  elsewhere.dispatchEvent(new PointerEvent("pointerdown", at));
  elsewhere.dispatchEvent(new MouseEvent("mousedown", at));
  elsewhere.focus();
  elsewhere.dispatchEvent(new PointerEvent("pointerup", at));
  elsewhere.dispatchEvent(new MouseEvent("mouseup", at));
  elsewhere.dispatchEvent(new MouseEvent("click", at));
  return elsewhere;
}

/** La surface est sur la couche des menus du thème et rien ne la recouvre en son centre (pas même une fenêtre). */
export function expectOnMenuLayer(surface: HTMLElement): void {
  const menus = getComputedStyle(document.documentElement).getPropertyValue("--layer-menus").trim();
  expect(menus).not.toBe("");
  expect(getComputedStyle(surface).zIndex).toBe(menus);
  expectOnTop(surface);
}

/** Rien ne recouvre la surface en son centre. */
export function expectOnTop(surface: HTMLElement): void {
  const box = surface.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  expect(hit !== null && surface.contains(hit)).toBe(true);
}

/** Le texte d'un élément que lit un lecteur d'écran : son `aria-label`, sinon son texte hors des parties cachées. */
export function spokenName(element: Element): string {
  const label = element.getAttribute("aria-label");
  if (label !== null) return label.trim();
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll("[aria-hidden=true]")) hidden.remove();
  return (copy.textContent ?? "").trim();
}

/** Un bouton d'une barre : nommé ; sans texte à lire, sa bulle d'aide (`title`) n'est pas vide. */
export function expectNamedButton(button: HTMLButtonElement): void {
  expect(spokenName(button)).not.toBe("");
  const visible = button.cloneNode(true) as Element;
  for (const hidden of visible.querySelectorAll("[aria-hidden=true], svg")) hidden.remove();
  if ((visible.textContent ?? "").trim() === "") expect(button.title).not.toBe("");
}

/** Chaque bouton d'une barre est nommé, avec sa bulle d'aide s'il n'a pas de texte à lire ; il y en a au moins un. */
export function expectNamedButtons(buttons: readonly HTMLButtonElement[]): void {
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) expectNamedButton(button);
}

/** Un bouton grisé ne fait rien quand on le clique. */
export function expectInert(button: HTMLButtonElement, done: readonly unknown[]): void {
  expect(button.disabled).toBe(true);
  const before = done.length;
  button.click();
  expect(done.length).toBe(before);
}

/**
 * Ce que WebKit saute sans `tabindex` (réglage « Tabulation pour les éléments », éteint par défaut, comme dans la
 * fenêtre de l'application ; fiche 0166) : bouton, lien, case à cocher, bouton radio, curseur, choix de couleur. Les
 * champs de texte et les listes déroulantes, eux, sont toujours atteints.
 */
export const SKIPPED_WITHOUT_TABINDEX =
  "button, a[href], input[type=checkbox], input[type=radio], input[type=range], input[type=color]";

/**
 * Les éléments de `root` que WebKit sauterait à Tab (fiche 0166) : ceux qu'il ne tabule qu'avec un `tabindex` et qui
 * n'en portent aucun, donnés par leur début de balise pour un message lisible. Vide quand tout est atteint.
 */
export function outOfTabOrder(root: ParentNode): string[] {
  return [...root.querySelectorAll<HTMLElement>(SKIPPED_WITHOUT_TABINDEX)]
    .filter((element) => !element.hasAttribute("tabindex"))
    .map((element) => element.outerHTML.slice(0, 90));
}

/** Les éléments de `root` que Tab atteint, dans l'ordre de la page (ni grisés, ni cachés, ni hors de l'ordre de Tab). */
export function tabbable(root: ParentNode): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]"),
  ].filter(
    (element) =>
      element.tabIndex >= 0 &&
      (!element.matches(SKIPPED_WITHOUT_TABINDEX) || element.hasAttribute("tabindex")) &&
      !(element as HTMLButtonElement).disabled &&
      element.getClientRects().length > 0,
  );
}
