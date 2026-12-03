// Anneau de focus clavier commun (fiche 0164) : toute règle de focus des feuilles de style qui dessine un contour prend
// les variables de l'anneau du thème (`--focus-ring-*`), jamais une autre couleur ni l'anneau de WebKit. Exceptions
// motivées par une spécification écrite, une à une. Les feuilles sont toutes chargées dans la page, puis lues par le
// navigateur (chaque feuille de Vite porte son chemin).
import { describe, expect, it } from "vitest";

import.meta.glob("../../**/*.css", { eager: true });

/** Le contour au focus que la spécification de l'agenda 12 (§ 4.2) fixe autrement : orange pour « Clore », rouge de
 *  danger pour la corbeille. */
const EXCEPTIONS = new Set([
  "screens/agenda-12.css: .agenda-action.agenda-close:focus-visible, .confirmation-buttons .agenda-closing-choice:focus-visible",
  "screens/agenda-12.css: .agenda-icon-action:focus-visible",
]);

interface Rule {
  readonly where: string;
  readonly body: string;
}

/** Le chemin d'une feuille depuis `ui/src/`, tiré de la marque que Vite pose sur sa balise `style`. */
function sheetPath(sheet: CSSStyleSheet): string | null {
  const id =
    sheet.ownerNode instanceof Element ? sheet.ownerNode.getAttribute("data-vite-dev-id") : null;
  return id?.match(/\/ui\/src\/(.+\.css)$/)?.[1] ?? null;
}

function styleRules(holder: CSSStyleSheet | CSSGroupingRule): CSSStyleRule[] {
  return [...holder.cssRules].flatMap((rule) => {
    if (rule instanceof CSSStyleRule) return [rule];
    return rule instanceof CSSGroupingRule ? styleRules(rule) : [];
  });
}

/** Toutes les règles des feuilles de l'interface, avec leur feuille. */
function allRules(): Rule[] {
  return [...document.styleSheets].flatMap((sheet) => {
    const path = sheetPath(sheet);
    if (path === null) return [];
    return styleRules(sheet).map((rule) => ({
      where: `${path}: ${rule.selectorText.replace(/,\s*/g, ", ")}`,
      body: rule.style.cssText,
    }));
  });
}

/** Les règles de focus (`:focus`, `:focus-visible`, pas `:focus-within`). */
const focusRules = (): Rule[] =>
  allRules().filter(({ where }) => /:focus(-visible)?(?![-\w])/.test(where));

/** Le contour dessiné par la règle : `outline` (sauf `none`), `outline-color`, ou un anneau en `box-shadow`. */
function ringDeclarations(body: string): string[] {
  return (
    body
      .split(";")
      .map((declaration) => declaration.trim())
      .filter((declaration) => /^(outline(-color|-style|-width)?|box-shadow)\s*:/.test(declaration))
      // `outline: none` : WebKit le relit `outline: medium` (largeur par défaut, aucun trait).
      .filter((declaration) => !/^outline(-style)?\s*:\s*(none|0|medium)\s*$/.test(declaration))
  );
}

describe("anneau de focus commun : règles des feuilles de style", () => {
  it("toutes les feuilles de l'interface sont lues", () => {
    const paths = new Set(allRules().map(({ where }) => where.split(":")[0]));
    for (const path of [
      "style.css",
      "theme.css",
      "screens/agenda-12.css",
      "editor/pdf/pdf-reader.css",
    ])
      expect(paths, path).toContain(path);
  });

  it("toute règle de focus qui dessine un contour prend les variables de l'anneau du thème", () => {
    const offenders = focusRules()
      .filter(({ where }) => !EXCEPTIONS.has(where))
      .flatMap(({ where, body }) =>
        ringDeclarations(body)
          .filter((declaration) => !declaration.includes("var(--focus-ring-"))
          .map((declaration) => `${where} → ${declaration}`),
      );
    expect(offenders).toEqual([]);
  });

  it("l'anneau de WebKit n'est plus demandé nulle part", () => {
    const webkit = allRules().filter(({ body }) => body.includes("-webkit-focus-ring-color"));
    expect(webkit.map(({ where }) => where)).toEqual([]);
  });

  it("les exceptions existent encore : une exception disparue sort de la liste", () => {
    const present = new Set(focusRules().map(({ where }) => where));
    for (const exception of EXCEPTIONS) expect(present, exception).toContain(exception);
  });

  it("la règle commune est posée une fois, sur tout élément atteint au clavier", () => {
    const common = focusRules().filter(({ where }) => where === "style.css: :focus-visible");
    expect(common).toHaveLength(1);
    expect(common[0]?.body).toContain("var(--focus-ring-color)");
  });
});
