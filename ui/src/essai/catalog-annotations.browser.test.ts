import { afterEach, describe, expect, it } from "vitest";
import "../theme.css";
import "../style.css";
import { buildCatalog, forceStates, showTheme } from "./catalog";
import { annotationsSection } from "./catalog-annotations";
import { SECTIONS } from "./catalog-sections";

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.appearance;
});

function mounted(): HTMLElement {
  const root = document.createElement("div");
  document.body.append(root);
  buildCatalog(root, [annotationsSection()]);
  return root;
}

const rowNamed = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLElement>(".catalog-row")].find(
    (row) => row.querySelector("h3")?.textContent === name,
  ) as HTMLElement;
const cell = (row: HTMLElement, state: string) =>
  [...row.querySelectorAll<HTMLElement>(".catalog-cell")].find(
    (one) => one.querySelector("figcaption")?.textContent === state,
  ) as HTMLElement;
const card = (from: HTMLElement) => from.querySelector(".annotation-card") as HTMLElement;

describe("section « panneau des annotations » du catalogue vivant", () => {
  it("fait partie du catalogue", () => {
    expect(SECTIONS.map((section) => section.title)).toContain(annotationsSection().title);
  });

  it("montre chaque état : repos, survol, focus clavier, mise en évidence, modification, erreur, vide, pas encore lu, citation longue, texte long", () => {
    const root = mounted();
    const names = [...root.querySelectorAll(".catalog-row h3")].map((h) => h.textContent);
    expect(names).toEqual([
      "Panneau des annotations, à côté du texte (220 px)",
      "Panneau des annotations, à côté du texte (340 px)",
      "Panneau des annotations, en bande sous le texte",
      "Carte en modification",
      "Annotation en attente (carte neuve)",
      "Panneau sans annotation",
      "Panneau pas encore lu",
      "Citation longue",
      "Texte de 500 caractères",
    ]);
    const side = rowNamed(root, "Panneau des annotations, à côté du texte (220 px)");
    expect([...side.querySelectorAll("figcaption")].map((caption) => caption.textContent)).toEqual([
      "repos",
      "survol",
      "focus clavier",
      "mise en évidence",
    ]);
    expect(card(cell(side, "mise en évidence")).classList).toContain("annotation-card-current");
    expect(
      rowNamed(root, "Carte en modification").querySelector(".annotation-input"),
    ).not.toBeNull();
    const refused = card(cell(rowNamed(root, "Carte en modification"), "erreur"));
    expect(refused.classList).toContain("annotation-card-refused");
    expect(refused.querySelector(".annotation-input")?.getAttribute("aria-invalid")).toBe("true");
    expect(
      rowNamed(root, "Annotation en attente (carte neuve)").querySelector(
        ".annotation-card-pending .annotation-input",
      ),
    ).not.toBeNull();
    expect(
      rowNamed(root, "Panneau sans annotation").querySelector<HTMLElement>(".annotations-empty")
        ?.hidden,
    ).toBe(false);
    expect(
      rowNamed(root, "Panneau pas encore lu").querySelector("[aria-busy=true] .annotation-card"),
    ).toBeNull();
  });

  it("le survol et le focus clavier se voient, en clair et en sombre", () => {
    for (const dark of [false, true]) {
      showTheme(document, dark);
      forceStates(document);
      const root = mounted();
      const side = rowNamed(root, "Panneau des annotations, à côté du texte (220 px)");
      const style = (state: string) => getComputedStyle(card(cell(side, state)));
      expect(style("survol").backgroundColor).not.toBe(style("repos").backgroundColor);
      expect(style("mise en évidence").borderTopColor).not.toBe(style("repos").borderTopColor);
      expect(style("focus clavier").outlineStyle).toBe("solid");
      document.body.replaceChildren();
    }
  });

  it("les zones ont les largeurs du thème : 220 px, 340 px, et la bande plus large", () => {
    const root = mounted();
    const width = (name: string) =>
      (
        rowNamed(root, name).querySelector(".annotations-panel") as HTMLElement
      ).getBoundingClientRect().width;
    expect(width("Panneau des annotations, à côté du texte (220 px)")).toBe(220);
    expect(width("Panneau des annotations, à côté du texte (340 px)")).toBe(340);
    expect(width("Panneau des annotations, en bande sous le texte")).toBeGreaterThan(340);
  });

  it("une citation longue reste sur une ligne, coupée par « … » ; un texte de 500 caractères est montré en entier", () => {
    const root = mounted();
    const quote = rowNamed(root, "Citation longue").querySelector(
      ".annotation-quote",
    ) as HTMLElement;
    expect(quote.scrollWidth).toBeGreaterThan(quote.clientWidth);
    expect(quote.getBoundingClientRect().height).toBeLessThan(32);
    const long = rowNamed(root, "Texte de 500 caractères").querySelector(
      ".annotation-text",
    ) as HTMLElement;
    expect(long.scrollHeight).toBeLessThanOrEqual(long.clientHeight);
    expect(long.getBoundingClientRect().height).toBeGreaterThan(250);
  });
});
