import { ChangeSet } from "@codemirror/state";
import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  annotationsOf,
  annotationsShown,
  delayedAnnotations,
  type PendingRead,
} from "../../../test-support/annotations-read";
import { createEditor } from "../editor";
import "../../theme.css";
import "../../style.css";

const NOTE_A = "Le client a refusé ==le devis==[^a-1111] hier.\n\n[^a-1111]: Prix ou délai ?\n";
const NOTE_B = "Une autre note ==entière==[^a-2222] ici.\n\n[^a-2222]: Plus tard.\n";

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

/** Un éditeur dont la lecture ne répond que sur demande ; la demande du texte vide d'avant `show` est laissée de côté. */
function mountDelayed(content: string) {
  const { read, requests } = delayedAnnotations();
  const mounted = mount(content, read);
  requests.shift();
  return { ...mounted, requests };
}

const passages = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".cm-annotation-passage")].map((passage) => passage.textContent);
const ids = (editor: { annotations: { read(): { annotations: { id: string }[] } | null } }) =>
  editor.annotations.read()?.annotations.map((annotation) => annotation.id);
const request = (requests: PendingRead[], index: number) => requests[index] as PendingRead;
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("le chargeur des annotations", () => {
  it("demande la lecture du texte montré dès l'ouverture, et rien n'est lu avant la réponse", async () => {
    const { parent, editor, requests } = mountDelayed(NOTE_A);
    expect(requests.map((r) => r.text)).toEqual([NOTE_A]);
    expect(editor.annotations.read()).toBeNull();
    request(requests, 0).respond();
    await settle();
    expect(ids(editor)).toEqual(["a-1111"]);
    expect(passages(parent)).toEqual(["le devis"]);
  });

  it("relit après chaque changement du texte, qu'il vienne de l'utilisateur ou d'ailleurs", async () => {
    const { editor, view, requests } = mountDelayed(NOTE_A);
    view.dispatch({ changes: { from: 0, insert: "Hop. " } });
    editor.reload(`${NOTE_A}Fin.\n`);
    editor.follow(
      ChangeSet.of({ from: 0, insert: ">" }, `${NOTE_A}Fin.\n`.length),
      `>${NOTE_A}Fin.\n`,
    );
    expect(requests.map((r) => r.text)).toEqual([
      NOTE_A,
      `Hop. ${NOTE_A}`,
      `${NOTE_A}Fin.\n`,
      `>${NOTE_A}Fin.\n`,
    ]);
  });

  it("ne relit pas quand seule la sélection change", async () => {
    const { view, requests } = mountDelayed(NOTE_A);
    view.dispatch({ selection: { anchor: 3 } });
    expect(requests).toHaveLength(1);
  });

  it("garde les marques masquées pendant la frappe, jusqu'à la lecture qui suit", async () => {
    const { parent, editor, view, requests } = mountDelayed(NOTE_A);
    request(requests, 0).respond();
    await settle();
    view.dispatch({ changes: { from: 0, insert: "Hop. " } });
    expect(parent.querySelector(".cm-content")?.textContent).not.toContain("==");
    expect(passages(parent)).toEqual(["le devis"]);
    expect(editor.annotations.read()).not.toBeNull();
  });

  it("repart de « rien de lu » quand l'éditeur montre une autre note", async () => {
    const { parent, editor, requests } = mountDelayed(NOTE_A);
    request(requests, 0).respond();
    await settle();
    editor.show(NOTE_B);
    expect(editor.annotations.read()).toBeNull();
    expect(passages(parent)).toEqual([]);
  });
});

describe("réponses tardives du chargeur", () => {
  it("ignore la réponse d'une demande plus ancienne qui arrive après la plus récente", async () => {
    const { parent, editor, view, requests } = mountDelayed(NOTE_A);
    view.dispatch({ changes: { from: 0, insert: "Hop. " } });
    const newer = `Hop. ${NOTE_A}`;
    expect(request(requests, 1).text).toBe(newer);
    request(requests, 1).respond();
    await settle();
    const [shown] = editor.annotations.read()?.annotations ?? [];
    request(requests, 0).respond();
    await settle();
    // La lecture de l'ancien texte aurait décalé le passage de cinq positions.
    expect(editor.annotations.read()?.annotations[0]).toEqual(shown);
    expect(editor.content().slice(shown?.passage.text.from, shown?.passage.text.to)).toBe(
      "le devis",
    );
    expect(passages(parent)).toEqual(["le devis"]);
  });

  it("ignore la réponse d'un texte qui a changé depuis, sans rien lire", async () => {
    const { editor, view, requests } = mountDelayed(NOTE_A);
    view.dispatch({ changes: { from: 0, insert: "Hop. " } });
    request(requests, 0).respond();
    await settle();
    expect(editor.annotations.read()).toBeNull();
    request(requests, 1).respond();
    await settle();
    expect(ids(editor)).toEqual(["a-1111"]);
  });

  it("ignore la réponse faite pour la note précédente, arrivée après l'ouverture d'une autre", async () => {
    const { parent, editor, requests } = mountDelayed(NOTE_A);
    editor.show(NOTE_B);
    expect(requests.map((r) => r.text)).toEqual([NOTE_A, NOTE_B]);
    request(requests, 0).respond();
    await settle();
    expect(editor.annotations.read()).toBeNull();
    expect(passages(parent)).toEqual([]);
    request(requests, 1).respond();
    await settle();
    expect(ids(editor)).toEqual(["a-2222"]);
    expect(passages(parent)).toEqual(["entière"]);
  });

  it("ignore une réponse pour le même texte rouvert dans un autre état", async () => {
    const { editor, requests } = mountDelayed(NOTE_A);
    editor.show(NOTE_A);
    request(requests, 0).respond();
    await settle();
    expect(editor.annotations.read()).toBeNull();
    request(requests, 1).respond();
    await settle();
    expect(ids(editor)).toEqual(["a-1111"]);
  });

  it("n'applique plus rien une fois l'éditeur détruit", async () => {
    const { editor, requests } = mountDelayed(NOTE_A);
    editor.destroy();
    request(requests, 0).respond();
    await settle();
    expect(editor.annotations.read()).toBeNull();
  });
});

describe("la frappe de l'utilisateur vue par le chargeur", () => {
  it("sait que l'utilisateur a tapé depuis la dernière lecture, jusqu'à la réponse suivante", async () => {
    const { editor, view, requests } = mountDelayed(NOTE_A);
    expect(editor.annotations.typedSinceRead()).toBe(false);
    view.dispatch({ changes: { from: 0, insert: "H" } });
    expect(editor.annotations.typedSinceRead()).toBe(true);
    view.dispatch({ changes: { from: 0, insert: "o" } });
    request(requests, 2).respond();
    await settle();
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });

  it("ne compte pas un texte venu d'ailleurs : version du disque ni frappe d'une autre colonne", async () => {
    const { read } = delayedAnnotations();
    const { editor } = mount(NOTE_A, read);
    editor.reload(`${NOTE_A}Fin.\n`);
    expect(editor.annotations.typedSinceRead()).toBe(false);
    const content = `>${NOTE_A}Fin.\n`;
    editor.follow(ChangeSet.of({ from: 0, insert: ">" }, content.length - 1), content);
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });

  it("ne compte pas annuler ni rétablir", async () => {
    const { editor, view, requests } = mountDelayed(NOTE_A);
    view.dispatch({ changes: { from: 0, insert: "H" }, userEvent: "input.type" });
    request(requests, 1).respond();
    await settle();
    expect(editor.annotations.typedSinceRead()).toBe(false);
    undo(view);
    expect(editor.content()).toBe(NOTE_A);
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });

  it("ne compte pas une transaction sans changement du texte", async () => {
    const { read } = delayedAnnotations();
    const { editor, view } = mount(NOTE_A, read);
    view.dispatch({ selection: { anchor: 4 } });
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });

  it("dit toujours non sans chargeur", () => {
    const parent = document.createElement("div");
    document.body.replaceChildren(parent);
    const editor = createEditor(parent, () => undefined);
    editor.show(NOTE_A);
    expect(editor.annotations.typedSinceRead()).toBe(false);
  });
});

it("laisse le temps à la réponse du faux de s'afficher", async () => {
  const { parent } = mount(NOTE_B);
  await annotationsShown();
  expect(passages(parent)).toEqual(["entière"]);
});
