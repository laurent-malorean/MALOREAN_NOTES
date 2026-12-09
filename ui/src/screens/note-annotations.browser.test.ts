// La liaison de l'éditeur et du panneau des annotations d'une colonne : ce que l'éditeur dit va au panneau, ce que le
// panneau demande va à l'éditeur ; réponses tardives (autre note, réponses inversées, colonne fermée, enregistrement
// d'une carte) ignorées.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  annotatedOutcome,
  changedOutcome,
  delayedCommands,
} from "../../test-support/annotation-commands";
import { lastCommand } from "../../test-support/annotation-editor";
import { annotationsOf, delayedAnnotations } from "../../test-support/annotations-read";
import { NBSP } from "../../test-support/annotations-panel";
import { createEditor } from "../editor/editor";
import type { AnnotationsOf } from "../editor/annotations";
import { annotationOptions, createNoteAnnotations } from "./note-annotations";
import "../theme.css";
import "../style.css";

const NOTE =
  "Le ==client==[^a-1111] a refusé ==le devis==[^a-2222] hier.\n\n[^a-1111]: Prix ?\n[^a-2222]: Délai ?\n";
const OTHER = "Une ==autre note==[^a-3333].\n\n[^a-3333]: Ailleurs.\n";
const PLAIN = "Le client a refusé hier.\n";

/** Laisse passer les réponses déjà données et ce que la liaison remet après la mise à jour de l'éditeur. */
const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function mount(
  content = NOTE,
  { read = annotationsOf, shown = true }: { read?: AnnotationsOf; shown?: boolean } = {},
) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.cssText = "width:700px;height:400px;display:flex;flex-direction:column";
  const zone = document.createElement("div");
  zone.hidden = true;
  document.body.replaceChildren(parent, zone);
  const { commands, requests } = delayedCommands();
  const errors: unknown[] = [];
  const typed: string[] = [];
  const editor = createEditor(parent, (text) => typed.push(text), {
    ...annotationOptions(
      {
        readAnnotations: read,
        annotateSelection: commands.annotate,
        changeAnnotation: commands.change,
        removeAnnotation: commands.remove,
      },
      (error) => errors.push(error),
    ),
  });
  const state = { shown };
  const annotations = createNoteAnnotations(zone, editor, () => state.shown);
  editor.show(content);
  await settled();
  const view = EditorView.findFromDOM(
    parent.querySelector(".cm-editor") as HTMLElement,
  ) as EditorView;
  return { parent, zone, editor, view, annotations, requests, errors, typed, state };
}

const cards = () => [...document.querySelectorAll<HTMLElement>(".annotation-card")];
const ids = () => cards().map((card) => card.dataset["annotation"] ?? "neuve");
const quotes = () => cards().map((card) => card.querySelector(".annotation-quote")?.textContent);
const field = () => document.querySelector<HTMLTextAreaElement>(".annotation-input");
const panel = () => document.querySelector(".annotations-panel") as HTMLElement;
const status = () => panel().querySelector("[role=status]")?.textContent ?? "";
const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const write = (text: string) => {
  const area = field() as HTMLTextAreaElement;
  area.value = text;
  area.dispatchEvent(new Event("input", { bubbles: true }));
};
const quoted = (text: string) => `«${NBSP}${text}${NBSP}»`;

describe("le panneau d'une colonne", () => {
  it("montre les cartes de la note, passage découpé dans le texte, une fois lue", async () => {
    const { zone } = await mount();
    expect(zone.hidden).toBe(false);
    expect(ids()).toEqual(["a-1111", "a-2222"]);
    expect(quotes()).toEqual([quoted("client"), quoted("le devis")]);
    expect(cards()[1]?.querySelector(".annotation-text")?.textContent).toBe("Délai ?");
  });

  it("reste caché avant la première lecture, puis apparaît avec l'invite si la note n'a pas d'annotation", async () => {
    const { read, requests } = delayedAnnotations();
    const { zone } = await mount(PLAIN, { read });
    expect(zone.hidden).toBe(true);
    requests.at(-1)?.respond();
    await settled();
    expect(zone.hidden).toBe(false);
    expect(panel().querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(false);
  });

  it("est caché pour un contenu que Rust ne dit pas annotable", async () => {
    const { zone, editor } = await mount(NOTE, {
      read: async () => ({ annotable: false, annotations: [] }),
    });
    expect(zone.hidden).toBe(true);
    editor.show(PLAIN);
    await settled();
    expect(zone.hidden).toBe(true);
  });

  it("est caché quand la colonne ne montre pas une note qu'on écrit, et montré dès qu'elle en montre une", async () => {
    const { zone, state, annotations } = await mount(NOTE, { shown: false });
    expect(zone.hidden).toBe(true);
    state.shown = true;
    annotations.refresh();
    expect(zone.hidden).toBe(false);
    state.shown = false;
    annotations.refresh();
    expect(zone.hidden).toBe(true);
  });

  it("dit une erreur de lecture et ne montre rien de faux", async () => {
    const { zone, errors } = await mount(NOTE, { read: () => Promise.reject(new Error("Rust")) });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((error) => (error as Error).message === "Rust")).toBe(true);
    expect(zone.hidden).toBe(true);
    expect(cards()).toHaveLength(0);
  });
});

describe("réponses tardives", () => {
  it("autre note : le panneau est vidé aussitôt et la lecture de l'ancienne, arrivée après, n'y montre rien", async () => {
    const { read, requests } = delayedAnnotations();
    const { editor } = await mount(NOTE, { read });
    requests.at(-1)?.respond();
    await settled();
    expect(ids()).toEqual(["a-1111", "a-2222"]);
    editor.show(NOTE);
    const late = requests.at(-1);
    editor.show(OTHER);
    await settled();
    expect(ids()).toEqual([]);
    expect(panel().getAttribute("aria-busy")).toBe("true");
    expect(panel().querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    late?.respond();
    await settled();
    expect(ids()).toEqual([]);
    requests.at(-1)?.respond();
    await settled();
    expect(ids()).toEqual(["a-3333"]);
  });

  it("réponses inversées : la lecture la plus récente reste, l'ancienne arrivée après est ignorée", async () => {
    const { read, requests } = delayedAnnotations();
    const { view } = await mount(NOTE, { read });
    requests.at(-1)?.respond();
    await settled();
    view.dispatch({ changes: { from: 0, insert: "Hier, " }, userEvent: "input.type" });
    const older = requests.at(-1);
    view.dispatch({
      changes: { from: view.state.doc.length, insert: "Fin." },
      userEvent: "input.type",
    });
    requests.at(-1)?.respond();
    await settled();
    expect(quotes()).toEqual([quoted("client"), quoted("le devis")]);
    older?.respond({ annotable: true, annotations: [] });
    await settled();
    expect(ids()).toEqual(["a-1111", "a-2222"]);
  });

  it("colonne fermée : plus rien n'est montré ni demandé", async () => {
    const { read, requests } = delayedAnnotations();
    const { annotations, editor, zone } = await mount(NOTE, { read });
    annotations.destroy();
    requests.at(-1)?.respond();
    await settled();
    expect(ids()).toEqual([]);
    expect(zone.hidden).toBe(true);
    editor.destroy();
    expect(zone.childElementCount).toBe(0);
  });

  it("enregistrement d'une carte : la réponse arrivée après qu'une autre note est montrée n'écrit rien", async () => {
    const { editor, requests, typed } = await mount();
    (cards()[0]?.querySelector(".annotation-text") as HTMLElement).click();
    write("Prix exact ?");
    press(field() as HTMLTextAreaElement, "Enter");
    const asked = lastCommand(requests);
    expect(asked).toMatchObject({ name: "change", id: "a-1111", remark: "Prix exact ?" });
    editor.show(OTHER);
    asked.respond(changedOutcome(NOTE, "a-1111", "Prix exact ?"));
    await settled();
    expect(editor.content()).toBe(OTHER);
    expect(typed).toEqual([]);
    expect(field()).toBeNull();
  });
});

describe("annotation en attente", () => {
  it("ouvre une carte neuve à sa place, le curseur dedans ; Entrée la valide et rend le focus au texte", async () => {
    const { editor, annotations, requests, view } = await mount(NOTE);
    const from = NOTE.indexOf("refusé");
    expect(annotations.begin(from, from + "refusé".length)).toBe(true);
    await settled();
    expect(ids()).toEqual(["a-1111", "neuve", "a-2222"]);
    expect(quotes()[1]).toBe(quoted("refusé"));
    expect(document.activeElement).toBe(field());
    write("Pourquoi ?");
    press(field() as HTMLTextAreaElement, "Enter");
    const asked = lastCommand(requests);
    expect(asked).toMatchObject({ name: "annotate", from, remark: "Pourquoi ?" });
    asked.respond(annotatedOutcome(NOTE, from, from + 6, "a-4444", "Pourquoi ?"));
    await settled();
    await settled();
    expect(ids()).toEqual(["a-1111", "a-4444", "a-2222"]);
    expect(view.hasFocus).toBe(true);
    expect(status()).toBe("Annotation ajoutée");
    expect(editor.annotations.pending()).toBeNull();
  });

  it("Échap l'abandonne sans rien écrire ; sa carte disparaît", async () => {
    const { annotations, requests, typed, view } = await mount(PLAIN);
    annotations.begin(3, 9);
    await settled();
    press(field() as HTMLTextAreaElement, "Escape");
    await settled();
    expect(ids()).toEqual([]);
    expect(requests).toHaveLength(0);
    expect(typed).toEqual([]);
    expect(view.hasFocus).toBe(true);
  });

  it("garde la carte et dit la raison quand Rust refuse le texte", async () => {
    const { annotations, requests } = await mount(PLAIN);
    annotations.begin(3, 9);
    await settled();
    write("a <!-- b");
    press(field() as HTMLTextAreaElement, "Enter");
    lastCommand(requests).respond({ kind: "refused", reason: "commentOpening" });
    await settled();
    expect(ids()).toEqual(["neuve"]);
    expect(field()?.getAttribute("aria-invalid")).toBe("true");
  });

  it("settle valide l'annotation en attente avant de quitter la note", async () => {
    const { annotations, requests, editor } = await mount(PLAIN);
    expect(annotations.settle()).toBeNull();
    annotations.begin(3, 9);
    await settled();
    write("Qui ?");
    const leaving = annotations.settle() as Promise<void>;
    lastCommand(requests).respond(annotatedOutcome(PLAIN, 3, 9, "a-5555", "Qui ?"));
    await leaving;
    expect(editor.content()).toBe(annotatedEditorText());
  });

  it("refuse de commencer une plage vide", async () => {
    const { annotations } = await mount(PLAIN);
    expect(annotations.begin(4, 4)).toBe(false);
  });
});

/** Le texte de `PLAIN` annoté de 3 à 9 (« client ») avec « Qui ? ». */
function annotatedEditorText() {
  return "Le ==client==[^a-5555] a refusé hier.\n\n[^a-5555]: Qui ?\n";
}
