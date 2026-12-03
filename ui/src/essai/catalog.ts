// Catalogue vivant du design system (fiche 0164, cas tranchés du 03/12) : un écran caché de l'application d'essai, ouvert
// par une commande de développement (`essai/index.ts`), qui montre chaque composant de base et assemblé dans ses états
// (repos, survol, focus clavier, grisé, erreur, vide), en thème clair et sombre. Les états survol et focus sont forcés :
// chaque règle `:hover`, `:focus` ou `:focus-visible` des feuilles de style est recopiée sous une classe
// (`catalog-hover`, `catalog-focus`), que le catalogue pose sur l'exemple. Code de développement : textes en français,
// jamais montrés à l'utilisateur de l'application (hors du contrôle des textes en dur).
import "../screens/canvas.css";
import "./catalog.css";
import { iconButton, textButton } from "../components/base/button";
import { closeContextMenu } from "../components/assembled/context-menu";
import { type Row, SECTIONS, type Section, type State } from "./catalog-sections";

const FORCED = "catalog-forced-states";
const HOVER = /:hover\b/g;
const FOCUS = /:focus(-visible)?(?![-\w])/g;
/** Le sélecteur porte-t-il un survol ou un focus ? (sans `g` : `test` ne garde aucun état d'un appel à l'autre) */
const STATEFUL = /:hover\b|:focus(-visible)?(?![-\w])/;

/** Les règles d'une feuille ou d'un groupe (`@media`) ; rien si la feuille n'est pas lisible. */
function rulesOf(holder: CSSStyleSheet | CSSGroupingRule): CSSRule[] {
  try {
    return [...holder.cssRules];
  } catch {
    return [];
  }
}

/** La règle recopiée sous les classes du catalogue, si elle porte un survol ou un focus. */
function forcedRule(rule: CSSStyleRule): string | null {
  const parts = rule.selectorText
    .split(",")
    .filter((part) => STATEFUL.test(part))
    .map((part) => part.replace(HOVER, ".catalog-hover").replace(FOCUS, ".catalog-focus"));
  return parts.length === 0 ? null : `${parts.join(",")} { ${rule.style.cssText} }`;
}

function forcedRules(holder: CSSStyleSheet | CSSGroupingRule): string[] {
  return rulesOf(holder).flatMap((rule) => {
    if (rule instanceof CSSStyleRule) return forcedRule(rule) ?? [];
    return rule instanceof CSSGroupingRule ? forcedRules(rule) : [];
  });
}

/** Recopie, une fois, les règles de survol et de focus du document sous les classes du catalogue. */
export function forceStates(doc: Document): void {
  if (doc.getElementById(FORCED) !== null) return;
  const style = doc.createElement("style");
  style.id = FORCED;
  style.textContent = [...doc.styleSheets].flatMap((sheet) => forcedRules(sheet)).join("\n");
  doc.head.append(style);
}

function cell(row: Row, state: State): HTMLElement {
  const figure = document.createElement("figure");
  figure.className = "catalog-cell";
  const example = row.make();
  state.apply?.(row.target?.(example) ?? example);
  const caption = document.createElement("figcaption");
  caption.textContent = state.name;
  figure.append(example, caption);
  return figure;
}

function section({ title, rows }: Section): HTMLElement {
  const element = document.createElement("section");
  element.className = "catalog-section";
  const heading = document.createElement("h2");
  heading.textContent = title;
  element.append(heading);
  for (const row of rows) {
    const line = document.createElement("div");
    line.className = "catalog-row";
    const name = document.createElement("h3");
    name.textContent = row.name;
    const cells = document.createElement("div");
    cells.className = "catalog-cells";
    cells.append(...row.states.map((state) => cell(row, state)));
    line.append(name, cells);
    element.append(line);
  }
  return element;
}

/** Le thème montré : clair ou sombre, posé sur la racine du document comme le réglage « Apparence ». */
export function showTheme(doc: Document, dark: boolean): void {
  doc.documentElement.dataset.appearance = dark ? "dark" : "light";
}

/** Remplit `root` avec toutes les sections du catalogue. */
export function buildCatalog(root: HTMLElement, sections: readonly Section[] = SECTIONS): void {
  forceStates(root.ownerDocument);
  root.replaceChildren(...sections.map(section));
}

/** Ouvre le catalogue par-dessus l'application ; le fermer rend le thème d'avant. */
export function openCatalog(doc: Document = document): HTMLElement {
  doc.querySelector(".catalog")?.remove();
  const before = doc.documentElement.dataset.appearance;
  const element = doc.createElement("div");
  element.className = "catalog";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Catalogue vivant");
  const bar = doc.createElement("header");
  bar.className = "catalog-bar";
  const title = doc.createElement("h1");
  title.textContent = "Catalogue vivant";
  const theme = textButton("Clair / sombre", { look: "tool", className: "catalog-theme" });
  theme.addEventListener("click", () =>
    showTheme(doc, doc.documentElement.dataset.appearance !== "dark"),
  );
  const close = iconButton("×", "Fermer le catalogue", {
    look: "icon",
    className: "catalog-close",
  });
  close.addEventListener("click", () => {
    closeContextMenu();
    element.remove();
    if (before === undefined) delete doc.documentElement.dataset.appearance;
    else doc.documentElement.dataset.appearance = before;
  });
  bar.append(title, theme, close);
  const body = doc.createElement("div");
  body.className = "catalog-body";
  element.append(bar, body);
  doc.body.append(element);
  buildCatalog(body);
  return element;
}

/** La commande de développement qui ouvre le catalogue : Cmd + Option + Maj + K (touche K, quelle que soit la disposition). */
export function connectCatalogShortcut(target: Window): void {
  target.addEventListener("keydown", (event) => {
    const command = event.metaKey && event.altKey && event.shiftKey && event.code === "KeyK";
    if (!command) return;
    event.preventDefault();
    openCatalog(target.document);
  });
}
