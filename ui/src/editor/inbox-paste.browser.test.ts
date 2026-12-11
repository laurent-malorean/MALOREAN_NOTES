// Coller l'élément coupé de l'Inbox (spécification `doc/specs/inbox.md` § 8.2, fiche 0187) : ⌘V dans une note insère au
// curseur ce que Rust rend, surligné un court instant ; un autre texte se colle comme d'habitude ; une réponse arrivée
// après un changement de note n'est pas insérée ; dans la zone de saisie d'un cahier, le texte ou le lien arrive dans
// la zone, un refus n'y met rien ; la colonne enregistre la note avant de la nommer à Rust.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { createEditor } from "./editor";
import { type InboxPaste, paneInboxPaste } from "./inbox-paste";
import "../theme.css";
import "../style.css";

const MARKER = "capture.png";
const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n\n- 18:30 - un\n";

/** Un élément coupé dont le témoin est `MARKER` ; le collage attend qu'on le libère par `answer`. */
function cutItem() {
  const asked: number[] = [];
  const answers: ((markdown: string | null) => void)[] = [];
  const inbox: InboxPaste = {
    claims: (text) => text === MARKER,
    paste: () => (asked.push(1), new Promise((resolve) => answers.push(resolve))),
  };
  return { inbox, asked, answer: (markdown: string | null) => answers.shift()?.(markdown) };
}

function mount(inbox: InboxPaste, addEntry?: (text: string) => Promise<boolean>) {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => {}, {
    attachmentActions: { attach: async () => null, open: () => {}, inbox },
    ...(addEntry ? { addEntry } : {}),
  });
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view };
}

function pasted(text: string) {
  const data = new DataTransfer();
  data.setData("text/plain", text);
  return new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("coller l'élément coupé de l'Inbox dans une note", () => {
  it("⌘V avec le témoin : la sélection part, ce que rend Rust arrive au curseur, surligné", async () => {
    const cut = cutItem();
    const { editor, view } = mount(cut.inbox);
    editor.show("avant après");
    view.dispatch({ selection: { anchor: 6, head: 11 } });
    const event = pasted(MARKER);
    view.contentDOM.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(editor.content()).toBe("avant ");
    cut.answer("une idée collée");
    await settle();
    expect(editor.content()).toBe("avant une idée collée");
    expect(view.state.selection.main.head).toBe(editor.content().length);
    expect(view.dom.querySelector(".cm-inbox-pasted")).not.toBeNull();
    view.dom
      .querySelector(".cm-inbox-pasted")
      ?.dispatchEvent(new AnimationEvent("animationend", { bubbles: true }));
    expect(view.dom.querySelector(".cm-inbox-pasted")).toBeNull();
  });

  it("refusé par Rust : rien n'est inséré", async () => {
    const cut = cutItem();
    const { editor, view } = mount(cut.inbox);
    editor.show("texte");
    view.contentDOM.dispatchEvent(pasted(MARKER));
    cut.answer(null);
    await settle();
    expect(editor.content()).toBe("texte");
  });

  it("un autre texte se colle comme d'habitude, sans demander l'Inbox", () => {
    const cut = cutItem();
    const { editor, view } = mount(cut.inbox);
    editor.show("");
    const event = pasted("autre chose");
    view.contentDOM.dispatchEvent(event);
    expect(cut.asked).toEqual([]);
    expect(editor.content()).toBe("autre chose");
  });

  it("une réponse arrivée après un changement de note n'est pas insérée", async () => {
    const cut = cutItem();
    const { editor, view } = mount(cut.inbox);
    editor.show("une");
    view.contentDOM.dispatchEvent(pasted(MARKER));
    editor.show("deux");
    cut.answer("tard");
    await settle();
    expect(editor.content()).toBe("deux");
  });

  it("un cahier en lecture seule : la note ne prend rien, la zone de saisie reçoit le texte", async () => {
    const cut = cutItem();
    const { parent, editor, view } = mount(cut.inbox, async () => true);
    editor.show(NOTEBOOK);
    view.contentDOM.dispatchEvent(pasted(MARKER));
    expect(cut.asked).toEqual([]);
    const area = parent.querySelector(".notebook-entry-text") as HTMLTextAreaElement;
    area.value = "voir : ";
    area.setSelectionRange(7, 7);
    const event = pasted(MARKER);
    area.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    cut.answer("https://exemple.org/");
    await settle();
    expect(area.value).toBe("voir : https://exemple.org/");
    expect(editor.content()).toBe(NOTEBOOK);
  });

  it("dans la zone de saisie : un refus n'y met rien, un autre texte se colle normalement", async () => {
    const cut = cutItem();
    const { parent, editor } = mount(cut.inbox, async () => true);
    editor.show(NOTEBOOK);
    const area = parent.querySelector(".notebook-entry-text") as HTMLTextAreaElement;
    area.dispatchEvent(pasted(MARKER));
    cut.answer(null);
    await settle();
    expect(area.value).toBe("");
    const other = pasted("autre");
    area.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    expect(cut.asked).toEqual([1]);
  });
});

describe("le collage vu d'une colonne", () => {
  it("la note est enregistrée et nommée avant d'aller à Rust ; sans note, rien n'est collé", async () => {
    const asked: string[] = [];
    const target = {
      claims: (text: string) => text === MARKER,
      paste: async (into: string) => (asked.push(into), `dans ${into}`),
    };
    expect(paneInboxPaste(undefined, async () => "a.md")).toEqual({});
    const { inbox } = paneInboxPaste(target, async () => "Lecture.md") as { inbox: InboxPaste };
    expect(inbox.claims(MARKER)).toBe(true);
    expect(inbox.claims("autre")).toBe(false);
    expect(await inbox.paste()).toBe("dans Lecture.md");
    const none = paneInboxPaste(target, async () => null) as { inbox: InboxPaste };
    expect(await none.inbox.paste()).toBeNull();
    expect(asked).toEqual(["Lecture.md"]);
  });
});
