// Le clic du menu contextuel sur Mac (Ctrl+clic) dans le texte : il ouvre le menu de la sélection sans déplacer le
// curseur ; jusqu'ici, au relâchement, l'éditeur le prenait pour un clic et réduisait la sélection à un curseur, et
// « Annoter » choisi ensuite ne trouvait plus la sélection du menu. Gestes réels du moteur (WebKit), pas des événements
// fabriqués : c'est le relâchement du bouton qui déplaçait le curseur.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createEditor } from "./editor";

const TEXT = "# Jour\n\nretrtrte et la suite du paragraphe";
const WORD = { from: 8, to: 16 };

function mount() {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => {});
  editor.show(TEXT);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  view.focus();
  view.dispatch({ selection: { anchor: WORD.from, head: WORD.to } });
  return view;
}

/** La position, dans la ligne du mot, du milieu du mot. */
function middleOfWord(view: EditorView) {
  const line = view.domAtPos(WORD.from).node.parentElement?.closest(".cm-line") as HTMLElement;
  const at = view.coordsAtPos(WORD.from + 3);
  if (at === null) throw new Error("le mot n'est pas à l'écran");
  const box = line.getBoundingClientRect();
  return { line, position: { x: at.left - box.left, y: at.top - box.top + 4 } };
}

const selected = (view: EditorView) => {
  const { from, to } = view.state.selection.main;
  return { from, to };
};

describe("Ctrl+clic dans le texte : le clic du menu contextuel du Mac", () => {
  it("ne déplace pas le curseur : la sélection reste celle du menu", async () => {
    const view = mount();
    const { line, position } = middleOfWord(view);
    await userEvent.click(line, { position, modifiers: ["Control"] });
    expect(selected(view)).toEqual(WORD);
  });

  it("le clic droit (bouton droit de la souris, clic à deux doigts du trackpad) ne déplace pas non plus le curseur", async () => {
    const view = mount();
    const { line, position } = middleOfWord(view);
    await userEvent.click(line, { position, button: "right" });
    expect(selected(view)).toEqual(WORD);
  });

  it("un clic sans Ctrl, lui, pose le curseur là où l'on clique", async () => {
    const view = mount();
    const { line, position } = middleOfWord(view);
    await userEvent.click(line, { position });
    const { from, to } = selected(view);
    expect(from).toBe(to);
    expect(from).toBeGreaterThan(WORD.from);
    expect(from).toBeLessThan(WORD.to);
  });
});
