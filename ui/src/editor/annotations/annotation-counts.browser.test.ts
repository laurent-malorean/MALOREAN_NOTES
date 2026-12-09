import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { annotationsOf, annotationsShown } from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import "../../style.css";

const NOTE =
  "# Devis\n\n## Bilan ==du mois==[^a-1111]\n\nLe client a refusé ==le devis==[^a-2222] hier.\n\n" +
  "[^a-1111]: Vérifier les chiffres demain.\n[^a-2222]: Prix ou délai ?\n";

function mount(content: string) {
  const parent = document.createElement("div");
  parent.className = "editor";
  const outline = document.createElement("nav");
  document.body.replaceChildren(parent, outline);
  const editor = createEditor(parent, () => undefined, { readAnnotations: annotationsOf, outline });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, outline, editor, view };
}

const bar = (parent: HTMLElement) => parent.querySelector(".cm-status-bar")?.textContent;
const entries = (outline: HTMLElement) =>
  [...outline.querySelectorAll(".outline-item")].map((item) => item.textContent);

describe("le bandeau d'une note annotée", () => {
  it("ne compte ni les marques ni les définitions, une fois les annotations lues", async () => {
    const { parent } = mount(NOTE);
    // Avant la lecture de Rust, le texte est compté tel qu'il est écrit.
    expect(bar(parent)).toBe("20 mots · 143 caractères · 1 page");
    await annotationsShown();
    // Devis, Bilan du mois, Le client a refusé le devis hier. : 11 mots, 51 caractères.
    expect(bar(parent)).toBe("11 mots · 51 caractères · 1 page");
  });

  it("ne compte ni les marques ni les définitions de la sélection", async () => {
    const { parent, view } = mount(NOTE);
    await annotationsShown();
    const from = NOTE.indexOf("==le devis");
    const to = NOTE.indexOf(" hier");
    view.dispatch({ selection: { anchor: from, head: to } });
    expect(bar(parent)).toBe("Sélection : 2 mots · 8 caractères · 1 page");
    view.dispatch({ selection: { anchor: NOTE.indexOf("[^a-1111]:"), head: NOTE.length } });
    expect(bar(parent)).toBe("Sélection : 0 mot · 0 caractère · 0 page");
  });

  it("suit la frappe sans marques, avant la lecture suivante", async () => {
    const { parent, view } = mount(NOTE);
    await annotationsShown();
    view.dispatch({ changes: { from: NOTE.indexOf(" hier"), insert: " encore" } });
    expect(bar(parent)).toBe("12 mots · 58 caractères · 1 page");
  });
});

describe("le plan d'une note annotée", () => {
  it("montre les titres sans les marques, dès que Rust a lu les annotations", async () => {
    const { outline } = mount(NOTE);
    expect(entries(outline)).toEqual(["Devis", "Bilan ==du mois==[^a-1111]"]);
    await annotationsShown();
    expect(entries(outline)).toEqual(["Devis", "Bilan du mois"]);
  });
});
