// Catalogue vivant du design system (fiche 0164) : chaque composant dans ses états, clair et sombre ; les captures de
// la page du design system en sont tirées (`build/catalogue/`, copiées dans `doc/developpement/captures/design-system/`).
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../theme.css";
import "../style.css";
import "../components/base/tooltip.css";
import { closeContextMenu } from "../components/assembled/context-menu";
import {
  buildCatalog,
  connectCatalogShortcut,
  forceStates,
  openCatalog,
  showTheme,
} from "./catalog";
import { SECTIONS } from "./catalog-sections";

afterEach(() => {
  closeContextMenu();
  document.body.replaceChildren();
  delete document.documentElement.dataset.appearance;
});

const rowNamed = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLElement>(".catalog-row")].find(
    (row) => row.querySelector("h3")?.textContent === name,
  ) as HTMLElement;
const captions = (row: HTMLElement) =>
  [...row.querySelectorAll("figcaption")].map((caption) => caption.textContent);
const example = (row: HTMLElement, state: string) =>
  [...row.querySelectorAll<HTMLElement>(".catalog-cell")].find(
    (cell) => cell.querySelector("figcaption")?.textContent === state,
  )?.firstElementChild as HTMLElement;

function mounted(): HTMLElement {
  const root = document.createElement("div");
  root.className = "catalog-body";
  document.body.append(root);
  buildCatalog(root);
  return root;
}

describe("états forcés", () => {
  it("une règle de survol ou de focus vaut aussi sous la classe du catalogue, une seule fois", () => {
    const style = document.createElement("style");
    style.textContent =
      ".essai-x:hover { color: rgb(1, 2, 3); } @media all { .essai-y:focus-visible, .essai-z { color: rgb(4, 5, 6); } } .essai-w:focus-within { color: rgb(7, 8, 9); }";
    document.head.append(style);
    forceStates(document);
    forceStates(document);
    const hovered = document.createElement("span");
    hovered.className = "essai-x catalog-hover";
    const focused = document.createElement("span");
    focused.className = "essai-y catalog-focus";
    const within = document.createElement("span");
    within.className = "essai-w catalog-focus";
    document.body.append(hovered, focused, within);
    expect(getComputedStyle(hovered).color).toBe("rgb(1, 2, 3)");
    expect(getComputedStyle(focused).color).toBe("rgb(4, 5, 6)");
    expect(getComputedStyle(within).color).not.toBe("rgb(7, 8, 9)");
    expect(document.querySelectorAll("#catalog-forced-states")).toHaveLength(1);
    style.remove();
  });
});

describe("catalogue vivant", () => {
  it("montre chaque composant de base et assemblé du design system", () => {
    const root = mounted();
    const names = [...root.querySelectorAll(".catalog-row h3")].map((h) => h.textContent);
    for (const name of [
      "Bouton « primary »",
      "Bouton-icône",
      "Case à cocher",
      "Bouton radio",
      "Curseur à crans",
      "Champ de recherche",
      "Bulle d'aide",
      "Icônes du canvas",
      "Menu contextuel",
      "Sélecteur",
      "Confirmation",
      "Champ d'étiquettes",
      "Sélecteur de date",
      "Barre de mise en forme",
      "Barre de contrôles de la vue",
      "Réserve gauche de la bande du haut",
      "Réglage nombre refusé",
      "Boutons segmentés",
      "Zone de saisie multiligne",
      "Poignée de hauteur",
      "Bords des panneaux",
    ])
      expect(names).toContain(name);
    expect(root.querySelectorAll(".catalog-section")).toHaveLength(SECTIONS.length);
  });

  it("chaque état : repos, survol, focus clavier, grisé, erreur, vide", () => {
    const root = mounted();
    const primary = rowNamed(root, "Bouton « primary »");
    expect(captions(primary)).toEqual(["repos", "survol", "focus clavier", "grisé"]);
    const segments = rowNamed(root, "Boutons segmentés");
    expect(captions(segments)).toEqual(["repos", "survol", "focus clavier", "grisé"]);
    expect(
      example(segments, "grisé").querySelector(".segmented")?.getAttribute("aria-disabled"),
    ).toBe("true");
    const multiline = rowNamed(root, "Zone de saisie multiligne");
    expect(captions(multiline)).toEqual(["vide", "survol", "focus clavier", "rempli", "grisé"]);
    expect((example(multiline, "grisé") as HTMLTextAreaElement).disabled).toBe(true);
    const icon = rowNamed(root, "Bouton-icône");
    const rest = getComputedStyle(example(icon, "repos")).color;
    expect(getComputedStyle(example(icon, "survol")).color).not.toBe(rest);
    expect(example(primary, "focus clavier").classList).toContain("catalog-focus");
    expect((example(primary, "grisé") as HTMLButtonElement).disabled).toBe(true);
    const refused = rowNamed(root, "Réglage nombre refusé");
    expect(refused.querySelector("input")?.getAttribute("aria-invalid")).toBe("true");
    expect(captions(rowNamed(root, "Champ d'étiquettes vide"))).toEqual(["vide"]);
    expect((example(rowNamed(root, "Case à cocher"), "coché") as HTMLInputElement).checked).toBe(
      true,
    );
    expect(
      rowNamed(root, "Bords des panneaux").querySelectorAll(".panel-edge.catalog-hover"),
    ).toHaveLength(1);
    expect(rowNamed(root, "Menu contextuel").querySelector(".context-menu")).not.toBeNull();
  });

  it("les boutons d'outil, principal et danger changent de fond au survol, en clair et en sombre", () => {
    for (const dark of [false, true]) {
      showTheme(document, dark);
      const root = mounted();
      for (const look of ["tool", "primary", "danger"]) {
        const row = rowNamed(root, `Bouton « ${look} »`);
        const background = (state: string) => getComputedStyle(example(row, state)).backgroundColor;
        expect(background("survol")).not.toBe(background("repos"));
      }
      document.body.replaceChildren();
    }
  });

  it("le focus clavier montre l'anneau commun, à la couleur d'accent du thème, en clair et en sombre", () => {
    for (const dark of [false, true]) {
      showTheme(document, dark);
      const root = mounted();
      const probe = document.createElement("i");
      probe.style.color = "var(--accent)";
      document.body.append(probe);
      for (const name of [
        "Bouton « tool »",
        "Bouton « primary »",
        "Bouton-icône",
        "Case à cocher",
      ]) {
        const style = getComputedStyle(example(rowNamed(root, name), "focus clavier"));
        expect(style.outlineStyle, name).toBe("solid");
        expect(style.outlineColor, name).toBe(getComputedStyle(probe).color);
      }
      document.body.replaceChildren();
    }
  });

  it("le bord d'un panneau atteint au clavier se voit comme au survol", () => {
    const root = mounted();
    const edges = rowNamed(root, "Bords des panneaux");
    const background = (state: string) =>
      getComputedStyle(example(edges, state).querySelector(".panel-edge") as HTMLElement)
        .backgroundColor;
    expect(background("focus clavier")).toBe(background("survol"));
    expect(background("focus clavier")).not.toBe(background("repos"));
  });

  it("le sélecteur et la confirmation s'ouvrent pour de vrai", () => {
    const root = mounted();
    for (const [row, text] of [
      ["Sélecteur", "Ouvrir le sélecteur"],
      ["Confirmation", "Demander une confirmation"],
    ] as const) {
      const cell = rowNamed(root, row);
      const button = [...cell.querySelectorAll("button")].find((b) => b.textContent === text);
      button?.click();
      const dialog = cell.querySelector("dialog") as HTMLDialogElement;
      expect(dialog.open).toBe(true);
      dialog.close();
    }
  });

  it("s'ouvre par-dessus l'application, passe du clair au sombre, et rend le thème d'avant en se fermant", () => {
    showTheme(document, false);
    openCatalog();
    const catalog = openCatalog();
    expect(document.querySelectorAll(".catalog")).toHaveLength(1);
    expect(catalog.getAttribute("role")).toBe("dialog");
    const theme = catalog.querySelector(".catalog-theme") as HTMLButtonElement;
    theme.click();
    expect(document.documentElement.dataset.appearance).toBe("dark");
    theme.click();
    expect(document.documentElement.dataset.appearance).toBe("light");
    theme.click();
    (catalog.querySelector(".catalog-close") as HTMLButtonElement).click();
    expect(document.querySelector(".catalog")).toBeNull();
    expect(document.documentElement.dataset.appearance).toBe("light");
  });

  it("s'ouvre par la commande de développement Cmd + Option + Maj + K, et par rien d'autre", () => {
    connectCatalogShortcut(window);
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", { cancelable: true, ...init });
      window.dispatchEvent(event);
      return event;
    };
    for (const init of [
      { code: "KeyK", metaKey: true, altKey: true },
      { code: "KeyK", metaKey: true, shiftKey: true },
      { code: "KeyK", altKey: true, shiftKey: true },
      { code: "KeyJ", metaKey: true, altKey: true, shiftKey: true },
    ])
      expect(press(init).defaultPrevented).toBe(false);
    expect(document.querySelector(".catalog")).toBeNull();
    expect(
      press({ code: "KeyK", metaKey: true, altKey: true, shiftKey: true }).defaultPrevented,
    ).toBe(true);
    expect(document.querySelector(".catalog")).not.toBeNull();
  });

  it("sans thème choisi avant, la fermeture n'en laisse aucun", () => {
    const catalog = openCatalog();
    (catalog.querySelector(".catalog-theme") as HTMLButtonElement).click();
    (catalog.querySelector(".catalog-close") as HTMLButtonElement).click();
    expect(document.documentElement.dataset.appearance).toBeUndefined();
  });

  it("donne ses captures, en clair et en sombre", async () => {
    await page.viewport(1400, 3400);
    for (const [dark, name] of [
      [false, "clair"],
      [true, "sombre"],
    ] as const) {
      showTheme(document, dark);
      const root = mounted();
      const path = await page.screenshot({
        element: root,
        path: `../../../build/vitest/catalogue/catalogue-${name}.png`,
      });
      expect(path).toContain(`catalogue-${name}.png`);
      document.body.replaceChildren();
      closeContextMenu();
    }
  });
});
