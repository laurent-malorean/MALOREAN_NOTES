import { cursorCharLeft, cursorCharRight } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { annotationsOf, annotationsShown } from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import "../../theme.css";
import "../../style.css";

const NOTE =
  "# Devis\n\nLe client a refusé ==le devis==[^a-2222] hier.\n\nUne autre ligne.\n\n" +
  "[^a-2222]: Prix ou délai ?\n";

afterEach(() => document.documentElement.removeAttribute("data-appearance"));

function mount(content: string, readAnnotations = annotationsOf) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, { readAnnotations });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view };
}

const shownText = (parent: HTMLElement) => parent.querySelector(".cm-content")?.textContent ?? "";
const lines = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-line")].map((line) => line.textContent);
const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);

describe("l'affichage d'un passage annoté", () => {
  it("montre le texte tel qu'il est écrit tant que Rust n'a pas lu les annotations", () => {
    const { parent, editor } = mount(NOTE);
    expect(editor.annotations.read()).toBeNull();
    // L'aperçu en direct cache déjà les crochets du lien de référence `[^a-2222]` hors de la ligne du curseur.
    expect(shownText(parent)).toContain("==le devis==^a-2222");
    expect(shownText(parent)).toContain("Prix ou délai");
    expect(passages(parent)).toEqual([]);
  });

  it("surligne le passage, masque ses marques et la définition, sans toucher au texte", async () => {
    const { parent, editor } = mount(NOTE);
    await annotationsShown();
    expect(passages(parent)).toEqual(["le devis"]);
    expect(lines(parent)).toEqual([
      "Devis",
      "",
      "Le client a refusé le devis hier.",
      "",
      "Une autre ligne.",
      "",
    ]);
    expect(shownText(parent)).not.toContain("==");
    expect(shownText(parent)).not.toContain("[^a-2222]");
    expect(shownText(parent)).not.toContain("Prix ou délai");
    expect(editor.content()).toBe(NOTE);
  });

  it("garde les marques masquées, le curseur dans le passage ou sur sa ligne, l'éditeur ayant le focus", async () => {
    // L'aperçu en direct montre la syntaxe de la ligne du curseur : les marques d'annotation, elles, restent masquées
    // (`[^a-2222]` est lu comme un lien de référence par l'analyseur Markdown, sa définition existant).
    const { parent, editor, view } = mount(NOTE);
    editor.focus();
    const devis = NOTE.indexOf("le devis");
    // Preuve du conflit : avant la lecture, l'aperçu en direct montre la syntaxe de la ligne du curseur.
    view.dispatch({ selection: { anchor: devis + 3 } });
    expect(shownText(parent)).toContain("==le devis==[^a-2222]");
    await annotationsShown();
    for (const anchor of [devis + 3, devis + 8, NOTE.indexOf("Le client") + 2, 0]) {
      view.dispatch({ selection: { anchor } });
      expect(shownText(parent)).not.toContain("==");
      expect(shownText(parent)).not.toContain("[^a-2222]");
      expect(shownText(parent)).not.toContain("^");
      expect(passages(parent)).toEqual(["le devis"]);
    }
  });

  it("surligne un passage sur plusieurs lignes, chaque ligne d'écran portant le surlignage", async () => {
    const note =
      "Début ==première ligne\nseconde ligne==[^a-3333] fin.\n\n[^a-3333]: deux lignes\n";
    const { parent } = mount(note);
    await annotationsShown();
    expect(passages(parent)).toEqual(["première ligne", "seconde ligne"]);
    expect(lines(parent)).toEqual(["Début première ligne", "seconde ligne fin.", ""]);
  });

  it("surligne le passage d'un titre et celui d'une puce", async () => {
    const note =
      "## Bilan ==du mois==[^a-1111]\n\n- une ==puce==[^a-2222] ici\n\n[^a-1111]: a\n[^a-2222]: b\n";
    const { parent } = mount(note);
    await annotationsShown();
    expect(passages(parent)).toEqual(["du mois", "puce"]);
    expect(shownText(parent)).not.toContain("==");
  });

  it("ne masque rien dans une note sans annotation ni dans une vraie note de bas de page", async () => {
    const note = "Un mot[^1] et ==surligné== ici.\n\n[^1]: une note\n";
    const { parent } = mount(note);
    await annotationsShown();
    expect(passages(parent)).toEqual([]);
    expect(shownText(parent)).toContain("^1: une note");
    expect(shownText(parent)).toContain("==surligné==");
  });

  it("n'affiche rien, et ne lit rien, sans lecture donnée à l'éditeur", async () => {
    const parent = document.createElement("div");
    document.body.replaceChildren(parent);
    const editor = createEditor(parent, () => undefined);
    editor.show(NOTE);
    await annotationsShown();
    expect(editor.annotations.read()).toBeNull();
    expect(parent.querySelector(".cm-annotation-passage")).toBeNull();
    expect(parent.textContent).toContain("==le devis==^a-2222");
  });
});

describe("le curseur saute les marques masquées", () => {
  it("passe du début du passage à sa fin sans s'arrêter dans une marque", async () => {
    const { view } = mount(NOTE);
    await annotationsShown();
    const opening = NOTE.indexOf("==le devis");
    const text = opening + 2;
    view.dispatch({ selection: { anchor: opening } });
    cursorCharRight(view);
    expect(view.state.selection.main.head).toBe(text);
    view.dispatch({ selection: { anchor: text + "le devis".length } });
    cursorCharRight(view);
    expect(view.state.selection.main.head).toBe(NOTE.indexOf("[^a-2222]") + "[^a-2222]".length);
    cursorCharLeft(view);
    expect(view.state.selection.main.head).toBe(text + "le devis".length);
  });

  it("saute aussi la définition masquée, de la dernière ligne (la ligne vide qui la précède) jusqu'à la fin de la note", async () => {
    const { view } = mount(NOTE);
    await annotationsShown();
    const end = NOTE.indexOf("Une autre ligne.") + "Une autre ligne.".length;
    view.dispatch({ selection: { anchor: end } });
    cursorCharRight(view);
    expect(view.state.selection.main.head).toBe(end + 1);
    cursorCharRight(view);
    expect(view.state.selection.main.head).toBe(NOTE.length);
  });
});

describe("les jetons du passage annoté, dans les deux thèmes", () => {
  const passageStyle = (parent: HTMLElement) =>
    getComputedStyle(parent.querySelector(".cm-annotation-passage") as HTMLElement);

  it("donne au passage un fond pâle et un trait dessous qui suit chaque ligne", async () => {
    const { parent } = mount(NOTE);
    await annotationsShown();
    const style = passageStyle(parent);
    expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(style.boxShadow).toContain("inset");
    expect(style.boxShadow).toContain("-2px");
    expect(style.getPropertyValue("-webkit-box-decoration-break")).toBe("clone");
  });

  it("change de fond et de trait avec le thème sombre", async () => {
    const { parent } = mount(NOTE);
    await annotationsShown();
    const light = {
      fond: passageStyle(parent).backgroundColor,
      trait: passageStyle(parent).boxShadow,
    };
    document.documentElement.setAttribute("data-appearance", "dark");
    const dark = {
      fond: passageStyle(parent).backgroundColor,
      trait: passageStyle(parent).boxShadow,
    };
    expect(dark.fond).not.toBe(light.fond);
    expect(dark.fond).not.toBe("rgba(0, 0, 0, 0)");
    expect(dark.trait).not.toBe(light.trait);
  });

  it("donne les trois fonds du thème, du plus pâle au survol et à la mise en évidence", () => {
    const root = getComputedStyle(document.documentElement);
    for (const name of [
      "--annotation-passage-background",
      "--annotation-passage-hover-background",
      "--annotation-passage-current-background",
      "--annotation-passage-mark",
      "--annotation-mark-thickness",
    ]) {
      expect(root.getPropertyValue(name).trim(), name).not.toBe("");
    }
    expect(root.getPropertyValue("--annotation-mark-thickness").trim()).toBe("2px");
  });
});
