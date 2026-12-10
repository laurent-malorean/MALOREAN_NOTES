import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { annotationsOf, annotationsShown } from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import "../../theme.css";
import "../../style.css";

const NOTE =
  "Le client a refusé ==le devis==[^a-2222] hier.\n\nUne autre ligne.\n\n[^a-2222]: Prix ?\n";
const OPENING = NOTE.indexOf("==le devis");
const TEXT = OPENING + 2;
const TEXT_END = TEXT + "le devis".length;
const CLOSING_END = NOTE.indexOf(" hier.");

async function mount(content = NOTE) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, { readAnnotations: annotationsOf });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  await annotationsShown();
  return { parent, editor, view };
}

/** Un évènement de presse-papiers ou de glisser, avec ses données. */
function eventWith(type: string, property: string, transfer: DataTransfer) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, property, { value: transfer });
  return event;
}

/** Ce que Cmd+C (ou Cmd+X) pose dans le presse-papiers pour la sélection de `from` à `to`. */
function clipboard(view: EditorView, type: "copy" | "cut", from: number, to = from) {
  view.focus();
  view.dispatch({ selection: { anchor: from, head: to } });
  const transfer = new DataTransfer();
  view.contentDOM.dispatchEvent(eventWith(type, "clipboardData", transfer));
  return transfer.getData("text/plain");
}

function paste(view: EditorView, at: number, transfer: DataTransfer) {
  view.dispatch({ selection: { anchor: at } });
  view.contentDOM.dispatchEvent(eventWith("paste", "clipboardData", transfer));
}

const ids = (editor: { annotations: { read(): { annotations: { id: string }[] } | null } }) =>
  editor.annotations.read()?.annotations.map((annotation) => annotation.id);
const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);

describe("copier depuis une note annotée", () => {
  it("pose le passage copié sans ses marques", async () => {
    const { view } = await mount();
    expect(clipboard(view, "copy", OPENING, CLOSING_END)).toBe("le devis");
    expect(clipboard(view, "copy", TEXT, TEXT_END)).toBe("le devis");
  });

  it("pose la phrase autour d'un passage sans ses marques", async () => {
    const { view } = await mount();
    expect(clipboard(view, "copy", 3, NOTE.indexOf("\n"))).toBe("client a refusé le devis hier.");
  });

  it("pose toute la note sans marques ni définition, sans fin de ligne de trop", async () => {
    const { view } = await mount();
    expect(clipboard(view, "copy", 0, NOTE.length)).toBe(
      "Le client a refusé le devis hier.\n\nUne autre ligne.\n",
    );
  });

  it("garde les fins de ligne copiées hors des définitions", async () => {
    const { view } = await mount();
    expect(clipboard(view, "copy", 0, NOTE.indexOf("Une autre"))).toBe(
      "Le client a refusé le devis hier.\n\n",
    );
  });

  it("pose la ligne du curseur sans marques quand rien n'est sélectionné", async () => {
    const { view } = await mount();
    expect(clipboard(view, "copy", 1)).toBe("Le client a refusé le devis hier.");
  });

  it("glisse le passage sans ses marques", async () => {
    const { view } = await mount();
    view.dispatch({ selection: { anchor: OPENING, head: CLOSING_END } });
    const transfer = new DataTransfer();
    view.contentDOM.dispatchEvent(eventWith("dragstart", "dataTransfer", transfer));
    expect(transfer.getData("Text")).toBe("le devis");
  });

  it("laisse le texte tel quel tant que Rust n'a rien lu", async () => {
    const parent = document.createElement("div");
    document.body.replaceChildren(parent);
    const editor = createEditor(parent, () => undefined, {
      readAnnotations: () => new Promise(() => undefined),
    });
    editor.show(NOTE);
    const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
    expect(clipboard(view as EditorView, "copy", OPENING, CLOSING_END)).toBe(
      "==le devis==[^a-2222]",
    );
  });
});

describe("couper dans une note annotée", () => {
  it("pose le passage coupé sans marques et retire l'annotation avec sa définition", async () => {
    const { editor, view } = await mount();
    expect(clipboard(view, "cut", TEXT, TEXT_END)).toBe("le devis");
    expect(editor.content()).toBe("Le client a refusé  hier.\n\nUne autre ligne.\n");
    expect(ids(editor)).toEqual([]);
  });

  it("pose sans marques une coupe qui recoupe l'ouverture, et garde l'annotation", async () => {
    const { editor, view } = await mount();
    expect(clipboard(view, "cut", OPENING - 3, TEXT + 3)).toBe("sé le ");
    expect(editor.content()).toContain("Le client a refu==devis==[^a-2222] hier.");
  });
});

describe("coller dans une note annotée", () => {
  it("colle le texte simple, jamais la version mise en forme", async () => {
    const { editor, view } = await mount();
    const transfer = new DataTransfer();
    transfer.setData("text/html", "<mark>riche</mark>");
    transfer.setData("text/plain", "simple");
    paste(view, NOTE.indexOf("Une"), transfer);
    expect(editor.content()).toContain("\nsimpleUne autre ligne.");
  });

  it("lit comme un fichier écrit à la main une syntaxe d'annotation collée après le passage du même identifiant", async () => {
    const { parent, editor, view } = await mount();
    const transfer = new DataTransfer();
    transfer.setData("text/plain", "==x==[^a-2222]");
    paste(view, NOTE.indexOf("autre"), transfer);
    await annotationsShown();
    expect(editor.content()).toContain("Une ==x==[^a-2222]autre ligne.");
    expect(editor.content()).toContain("[^a-2222]: Prix ?");
    expect(ids(editor)).toEqual(["a-2222"]);
    expect(passages(parent)).toEqual(["le devis"]);
  });
});
