import { redo, undo } from "@codemirror/commands";
import { ChangeSet } from "@codemirror/state";
import { EditorView, runScopeHandlers } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  annotationsOf,
  annotationsShown,
  delayedAnnotations,
} from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import type { AnnotationsOf } from ".";
import "../../theme.css";
import "../../style.css";

const NOTE =
  "Le client a refusé ==le devis==[^a-2222] hier.\n\nUne autre ligne.\n\n[^a-2222]: Prix ?\n";
const OPENING = NOTE.indexOf("==le devis");
const TEXT = OPENING + 2;
const TEXT_END = TEXT + "le devis".length;
const CLOSING_END = NOTE.indexOf(" hier.");

async function mount(content = NOTE, readAnnotations: AnnotationsOf = annotationsOf) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, { readAnnotations });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  await annotationsShown();
  return { parent, editor, view };
}

/** Remplace la plage par `insert` comme l'utilisateur : sélection, puis frappe (ou effacement). */
function replace(
  view: EditorView,
  from: number,
  to: number,
  insert = "",
  userEvent = "input.type",
) {
  view.dispatch({ selection: { anchor: from, head: to } });
  view.dispatch(view.state.replaceSelection(insert), { userEvent });
}

function press(view: EditorView, at: number, key: string) {
  view.dispatch({ selection: { anchor: at } });
  return runScopeHandlers(view, new KeyboardEvent("keydown", { key }), "editor");
}

const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);
const ids = (editor: { annotations: { read(): { annotations: { id: string }[] } | null } }) =>
  editor.annotations.read()?.annotations.map((annotation) => annotation.id);

describe("une suppression qui recoupe une marque", () => {
  it("garde l'ouverture entière quand la plage effacée commence avant le passage", async () => {
    const { parent, editor, view } = await mount();
    replace(view, OPENING - 3, TEXT + 3, "", "delete.selection");
    expect(editor.content()).toContain("Le client a refu==devis==[^a-2222] hier.");
    await annotationsShown();
    expect(passages(parent)).toEqual(["devis"]);
  });

  it("garde la fermeture et le renvoi entiers quand la plage effacée finit après le passage", async () => {
    const { editor, view } = await mount();
    replace(view, TEXT + 3, CLOSING_END + 3, "", "delete.selection");
    expect(editor.content()).toContain("refusé ==le ==[^a-2222]er.");
  });

  it("garde une marque que la plage effacée coupe en deux", async () => {
    const { editor, view } = await mount();
    replace(view, OPENING + 1, TEXT + 3, "", "delete.selection");
    expect(editor.content()).toContain("refusé ==devis==[^a-2222]");
    replace(view, OPENING + 4, OPENING + 12, "", "delete.selection");
    expect(editor.content()).toContain("refusé ==de==[^a-2222] hier.");
  });

  it("écrit hors des marques ce qu'on tape par-dessus une sélection qui commence contre une marque", async () => {
    const { editor, view } = await mount();
    replace(view, OPENING, TEXT + 3, "Z");
    expect(editor.content()).toContain("refusé Z==devis==[^a-2222]");
    expect(view.state.selection.main.head).toBe(OPENING + 1);
    const closing = editor.content().indexOf("==[^a-2222]");
    replace(view, closing, closing + "==[^a-2222] hi".length, "Y");
    expect(editor.content()).toContain("==devis==[^a-2222]Yer.");
    expect(view.state.selection.main.head).toBe(closing + "==[^a-2222]Y".length);
  });

  it("écrit avant l'ouverture ce qu'on tape par-dessus l'ouverture seule, et rend tout en un Cmd+Z", async () => {
    const { editor, view } = await mount();
    replace(view, OPENING, TEXT, "Z");
    expect(editor.content()).toContain("refusé Z==le devis==[^a-2222]");
    undo(view);
    expect(editor.content()).toBe(NOTE);
  });

  it("garde la définition d'un passage qui reste, quand la plage effacée va jusqu'à la fin de la note", async () => {
    const { editor, view } = await mount();
    replace(view, NOTE.indexOf("autre"), NOTE.length, "", "delete.selection");
    expect(editor.content()).toBe(
      "Le client a refusé ==le devis==[^a-2222] hier.\n\nUne \n[^a-2222]: Prix ?\n",
    );
  });

  it("laisse tout effacer dans une marque à un texte venu d'une autre colonne", async () => {
    const { editor } = await mount();
    const next = NOTE.replace("==le devis==[^a-2222]", "le devis");
    editor.follow(
      ChangeSet.of(
        [
          { from: OPENING, to: TEXT },
          { from: TEXT_END, to: CLOSING_END },
        ],
        NOTE.length,
      ),
      next,
    );
    expect(editor.content()).toBe(next);
  });
});

describe("un passage vidé retire son annotation dans la même frappe", () => {
  it("retire marques et définition quand Retour arrière efface la dernière lettre du passage", async () => {
    const note = "Un ==a==[^a-1111] ici.\n\n[^a-1111]: x\n";
    const { parent, editor, view } = await mount(note);
    press(view, note.indexOf(" ici."), "Backspace");
    expect(editor.content()).toBe("Un  ici.\n");
    expect(ids(editor)).toEqual([]);
    expect(passages(parent)).toEqual([]);
  });

  it("garde l'annotation tant qu'il reste une lettre au passage", async () => {
    const { editor, view } = await mount();
    replace(view, TEXT, TEXT_END - 1, "", "delete.selection");
    expect(editor.content()).toContain("refusé ==s==[^a-2222] hier.");
    expect(ids(editor)).toEqual(["a-2222"]);
  });

  it("retire l'annotation quand on efface le passage sélectionné, ou qu'on le coupe", async () => {
    for (const userEvent of ["delete.selection", "delete.cut"]) {
      const { editor, view } = await mount();
      replace(view, TEXT, TEXT_END, "", userEvent);
      expect(editor.content()).toBe("Le client a refusé  hier.\n\nUne autre ligne.\n");
    }
  });

  it("retire l'annotation quand on efface le passage avec ses marques", async () => {
    const { editor, view } = await mount();
    replace(view, OPENING, CLOSING_END, "", "delete.selection");
    expect(editor.content()).toBe("Le client a refusé  hier.\n\nUne autre ligne.\n");
  });

  it("garde, sans surlignage, le texte tapé par-dessus le passage sélectionné", async () => {
    const { parent, editor, view } = await mount();
    replace(view, TEXT, TEXT_END, "Z");
    expect(editor.content()).toBe("Le client a refusé Z hier.\n\nUne autre ligne.\n");
    expect(passages(parent)).toEqual([]);
  });

  it("retire les deux annotations d'un paragraphe effacé, et leurs définitions", async () => {
    const note =
      "Alpha ==a==[^a-1111] et ==b==[^a-2222].\n\nSuite.\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    const { editor, view } = await mount(note);
    replace(view, 0, note.indexOf("Suite."), "", "delete.selection");
    // Les deux définitions partent ensemble : leur groupe part en entier, avec sa ligne vide de séparation.
    expect(editor.content()).toBe("Suite.\n");
    expect(ids(editor)).toEqual([]);
  });

  it("vide la note, sans aucune définition, quand on sélectionne et efface tout", async () => {
    const note = "==Alpha==[^a-1111]\n\n==Bravo==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    const { editor, view } = await mount(note);
    replace(view, 0, note.length, "", "delete.selection");
    expect(editor.content()).toBe("");
  });

  it("rend passage, marques et définition en un seul Cmd+Z, sans retirer de nouveau en rétablissant", async () => {
    const note = "Un ==a==[^a-1111] ici.\n\n[^a-1111]: x\n";
    const { editor, view } = await mount(note);
    press(view, note.indexOf(" ici."), "Backspace");
    undo(view);
    expect(editor.content()).toBe(note);
    redo(view);
    expect(editor.content()).toBe("Un  ici.\n");
    undo(view);
    await annotationsShown();
    expect(ids(editor)).toEqual(["a-1111"]);
  });

  it("ne retire rien pour un passage vidé par une autre colonne, par annuler ou par rétablir", async () => {
    const { editor, view } = await mount();
    const next = `${NOTE.slice(0, TEXT)}${NOTE.slice(TEXT_END)}`;
    editor.follow(ChangeSet.of({ from: TEXT, to: TEXT_END }, NOTE.length), next);
    expect(editor.content()).toBe(next);
    for (const userEvent of ["undo", "redo"]) {
      const other = await mount();
      other.view.dispatch({ changes: { from: TEXT, to: TEXT_END }, userEvent });
      expect(other.editor.content()).toBe(next);
    }
    expect(view.state.doc.toString()).toBe(next);
  });

  it("ne retire rien tant que Rust n'a pas lu les annotations", async () => {
    const { read, requests } = delayedAnnotations();
    const { editor, view } = await mount(NOTE, read);
    expect(requests.length).toBeGreaterThan(0);
    replace(view, TEXT, TEXT_END, "", "delete.selection");
    expect(editor.content()).toBe(`${NOTE.slice(0, TEXT)}${NOTE.slice(TEXT_END)}`);
  });

  it("garde le texte tapé près de la définition depuis la dernière lecture : seule la définition part alors", async () => {
    const { read, requests } = delayedAnnotations();
    const { editor, view } = await mount(NOTE, read);
    for (const request of requests.splice(0)) request.respond();
    await annotationsShown();
    view.dispatch({ selection: { anchor: NOTE.length } });
    view.dispatch(view.state.replaceSelection("X"), { userEvent: "input.type" });
    replace(view, TEXT, TEXT_END, "", "delete.selection");
    // La ligne vide n'en est plus une séparation (« X » y a été placé) : elle reste, avec « X ».
    expect(editor.content()).toBe("Le client a refusé  hier.\n\nUne autre ligne.\nX\n");
  });

  it("sort de la lecture une annotation dont le passage est vidé, avant même que Rust relise", async () => {
    const { read, requests } = delayedAnnotations();
    const { editor, view } = await mount(NOTE, read);
    for (const request of requests.splice(0)) request.respond();
    await annotationsShown();
    view.dispatch({ changes: { from: TEXT, to: TEXT_END }, userEvent: "undo" });
    expect(ids(editor)).toEqual([]);
  });
});
