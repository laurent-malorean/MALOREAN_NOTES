import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createEditor } from "./editor";
import "../theme.css";
import "../style.css";

const EVENT = "---\ntype: agenda-12-evenement\nmois: 10\njour: 5\n---\n# WebSubmit\n\nNotes\n";
const NOTE = "---\ntitle: x\n---\n# Note\n";

function mount() {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const changes: string[] = [];
  const editor = createEditor(parent, (content) => changes.push(content));
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view, changes };
}

const line = (parent: HTMLElement) =>
  parent.querySelector<HTMLButtonElement>(".properties-line") as HTMLButtonElement;

describe("éditeur : l'en-tête YAML d'une note, replié sur « Propriétés »", () => {
  it("est replié sur une ligne « Propriétés » : le texte du fichier n'est pas montré mais reste entier", () => {
    const { parent, editor } = mount();
    editor.show(EVENT);
    expect(line(parent).textContent).toBe("▸ Propriétés");
    expect(line(parent).getAttribute("aria-expanded")).toBe("false");
    expect(parent.textContent).not.toContain("agenda-12-evenement");
    expect(parent.textContent).toContain("WebSubmit");
    expect(editor.content()).toBe(EVENT);
  });

  it("un clic le déplie, un second le replie", () => {
    const { parent, editor } = mount();
    editor.show(EVENT);
    line(parent).click();
    expect(line(parent).textContent).toBe("▾ Propriétés");
    expect(line(parent).getAttribute("aria-expanded")).toBe("true");
    expect(parent.textContent).toContain("type: agenda-12-evenement");
    line(parent).click();
    expect(parent.textContent).not.toContain("type: agenda-12-evenement");
  });

  it("déplié, il se modifie comme du texte", () => {
    const { parent, editor, view, changes } = mount();
    editor.show(EVENT);
    line(parent).click();
    view.dispatch({
      changes: {
        from: EVENT.indexOf("jour: 5") + 6,
        to: EVENT.indexOf("jour: 5") + 7,
        insert: "7",
      },
    });
    expect(editor.content()).toContain("jour: 7");
    expect(changes).toHaveLength(1);
  });

  it("replié, il est protégé : une frappe au début de la note tombe sous l'en-tête, un remplacement direct est refusé", async () => {
    const { editor, view } = mount();
    editor.show(EVENT);
    view.focus();
    view.dispatch({ selection: { anchor: 0 } });
    await userEvent.keyboard("abc");
    const header = EVENT.slice(0, EVENT.indexOf("# WebSubmit"));
    expect(editor.content()).toBe(`${header}abc# WebSubmit\n\nNotes\n`);
    view.dispatch({ changes: { from: 0, to: 4, insert: "" } });
    expect(editor.content().startsWith(header)).toBe(true);
    view.dispatch({ changes: { from: 0, insert: "x" } });
    expect(editor.content().startsWith(header)).toBe(true);
  });

  it("une note qu'on ouvre a son curseur au début du texte visible : on peut taper tout de suite", async () => {
    const { editor, view } = mount();
    editor.show(EVENT);
    expect(view.state.selection.main.head).toBe(EVENT.indexOf("# WebSubmit"));
    view.focus();
    await userEvent.keyboard("abc");
    expect(editor.content()).toBe(EVENT.replace("# WebSubmit", "abc# WebSubmit"));
  });

  it("le curseur ne s'arrête jamais dans l'en-tête replié, ni en montant, ni par une sélection programmée", async () => {
    const { editor, view } = mount();
    editor.show(EVENT);
    view.focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{Home}");
    expect(view.state.selection.main.head).toBeGreaterThan(EVENT.indexOf("---", 3));
    view.dispatch({ selection: { anchor: 2 } });
    expect(view.state.selection.main.head).toBe(EVENT.indexOf("# WebSubmit"));
  });

  it("le texte sous l'en-tête s'écrit normalement", () => {
    const { editor, view, changes } = mount();
    editor.show(EVENT);
    view.dispatch({ changes: { from: EVENT.length, insert: "plus" } });
    expect(editor.content()).toBe(`${EVENT}plus`);
    expect(changes).toHaveLength(1);
  });

  it("une version relue sur le disque entre dans l'en-tête replié, qui reste replié", () => {
    const { parent, editor } = mount();
    editor.show(EVENT);
    editor.reload(EVENT.replace("jour: 5", "jour: 6"));
    expect(editor.content()).toContain("jour: 6");
    expect(line(parent).textContent).toBe("▸ Propriétés");
  });

  it("une note ordinaire avec un en-tête est repliée aussi : le texte du fichier reste entier", () => {
    const { parent, editor } = mount();
    editor.show(NOTE);
    expect(line(parent).textContent).toBe("▸ Propriétés");
    expect(parent.textContent).not.toContain("title: x");
    expect(parent.textContent).toContain("Note");
    expect(editor.content()).toBe(NOTE);
    line(parent).click();
    expect(parent.textContent).toContain("title: x");
  });

  it("une note sans en-tête n'a pas de ligne « Propriétés »", () => {
    const { parent, editor, view } = mount();
    editor.show("# Note\n\nTexte\n");
    expect(parent.querySelector(".properties-line")).toBeNull();
    view.dispatch({ changes: { from: 0, insert: "a" } });
    expect(editor.content()).toBe("a# Note\n\nTexte\n");
  });

  it("une note qui ne contient que son en-tête, ou un cahier de recherche, n'est pas repliée", () => {
    const { parent, editor } = mount();
    editor.show("---\ntitle: x\n---");
    expect(parent.querySelector(".properties-line")).toBeNull();
    editor.show("---\ntype: cahier-de-recherche\n---\n# Levures\n");
    expect(parent.querySelector(".properties-line")).toBeNull();
  });

  it("replié, copier tout et remplacer ne perd pas l'en-tête ; une note qu'on rouvre est repliée", async () => {
    const { parent, editor, view } = mount();
    editor.show(NOTE);
    view.focus();
    view.dispatch({ selection: { anchor: 0, head: NOTE.length } });
    await userEvent.keyboard("x");
    expect(editor.content().startsWith("---\ntitle: x\n---")).toBe(true);
    line(parent).click();
    editor.show(NOTE);
    expect(line(parent).textContent).toBe("▸ Propriétés");
  });

  it("une note qui perd son en-tête perd la ligne, et la retrouve s'il revient", () => {
    const { parent, editor } = mount();
    editor.show(EVENT);
    editor.reload("# Note\n");
    expect(parent.querySelector(".properties-line")).toBeNull();
    editor.reload(EVENT);
    expect(line(parent)).not.toBeNull();
  });
});
