// La liaison de l'éditeur et du panneau des annotations d'une colonne : ce que l'éditeur dit va au panneau, ce que le
// panneau demande va à l'éditeur ; réponses tardives (autre note, réponses inversées, colonne fermée, enregistrement
// d'une carte) ignorées.
import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  annotatedOutcome,
  changedOutcome,
  delayedCommands,
  removedOutcome,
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
const press = (target: Element, key: string, modifiers: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }),
  );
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
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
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
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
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
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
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

describe("les cartes", () => {
  it("un clic sur une carte va au passage ; un clic sur son texte y va et la modifie ; Échap rend l'ancien texte après confirmation", async () => {
    const { parent, requests } = await mount();
    (cards()[1]?.querySelector(".annotation-quote") as HTMLElement).click();
    expect(parent.querySelector(".cm-annotation-flash")?.textContent).toBe("le devis");
    expect(field()).toBeNull();
    (cards()[0]?.querySelector(".annotation-text") as HTMLElement).click();
    expect(parent.querySelector(".cm-annotation-flash")?.textContent).toBe("client");
    expect(document.activeElement).toBe(field());
    write("Autre");
    press(field() as HTMLTextAreaElement, "Escape");
    await settled();
    expect(field()).toBeNull();
    expect(cards()[0]?.querySelector(".annotation-text")?.textContent).toBe("Prix ?");
    expect(requests).toHaveLength(0);
    expect(document.activeElement).toBe(cards()[0]);
  });

  it("Entrée enregistre : le texte de la note change, l'annonce dit « enregistrée », le focus revient à la carte", async () => {
    const { editor, requests } = await mount();
    const card = cards()[0] as HTMLElement;
    card.focus();
    press(card, "Enter");
    write("Prix exact ?");
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Prix exact ?"));
    await settled();
    await settled();
    expect(editor.content()).toContain("[^a-1111]: Prix exact ?");
    expect(cards()[0]?.querySelector(".annotation-text")?.textContent).toBe("Prix exact ?");
    expect(status()).toBe("Annotation enregistrée");
    expect(document.activeElement).toBe(cards()[0]);
  });

  it("un refus de Rust garde la carte en modification avec le texte tapé", async () => {
    const { requests } = await mount();
    (cards()[0]?.querySelector(".annotation-text") as HTMLElement).click();
    write("Autre");
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
    lastCommand(requests).respond({ kind: "refused", reason: "unknownAnnotation" });
    await settled();
    expect(field()?.value).toBe("Autre");
    expect(field()?.getAttribute("aria-invalid")).toBe("true");
  });

  it("le bouton « Supprimer l'annotation » la supprime : le passage reste, l'annonce dit « supprimée »", async () => {
    const { editor, requests } = await mount();
    const remove = cards()[1]?.querySelector<HTMLButtonElement>(
      ".annotation-delete",
    ) as HTMLButtonElement;
    expect(remove.getAttribute("aria-label")).toBe("Supprimer l'annotation");
    remove.click();
    lastCommand(requests).respond(removedOutcome(NOTE, "a-2222"));
    await settled();
    await settled();
    expect(editor.content()).toContain("a refusé le devis hier.");
    expect(ids()).toEqual(["a-1111"]);
    expect(status()).toBe("Annotation supprimée");
  });

  it("au clavier, la suppression passe le focus à la carte voisine, puis au texte quand il n'en reste aucune", async () => {
    const { requests, view, editor } = await mount();
    const remove = () =>
      cards()[0]?.querySelector<HTMLButtonElement>(".annotation-delete") as HTMLButtonElement;
    remove().focus();
    remove().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await settled();
    await settled();
    expect(document.activeElement).toBe(cards()[0]);
    remove().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    lastCommand(requests).respond(removedOutcome(editor.content(), "a-2222"));
    await settled();
    await settled();
    expect(view.hasFocus).toBe(true);
  });

  it("Échap sur une carte rend le focus au texte ; les flèches passent d'une carte à l'autre", async () => {
    const { view } = await mount();
    const [first, second] = cards() as [HTMLElement, HTMLElement];
    first.focus();
    press(first, "ArrowDown");
    expect(document.activeElement).toBe(second);
    press(second, "Escape");
    expect(view.hasFocus).toBe(true);
  });

  it("le focus sur une carte met son passage en évidence dans le texte, sans le faire défiler", async () => {
    const { parent } = await mount();
    const card = cards()[1] as HTMLElement;
    card.focus();
    expect(parent.querySelector(".cm-annotation-focused")?.textContent).toBe("le devis");
    (document.activeElement as HTMLElement).blur();
    expect(parent.querySelector(".cm-annotation-focused")).toBeNull();
  });

  it("le curseur dans un passage met sa carte en évidence, jusqu'à ce qu'il en sorte", async () => {
    const { view } = await mount();
    view.dispatch({ selection: { anchor: NOTE.indexOf("devis") } });
    await settled();
    const current = () => cards().map((card) => card.classList.contains("annotation-card-current"));
    expect(current()).toEqual([false, true]);
    view.dispatch({ selection: { anchor: 0 } });
    await settled();
    expect(current()).toEqual([false, false]);
  });

  it("ouvrir l'annotation du curseur met sa carte en modification ; Entrée rend le focus au texte", async () => {
    const { editor, view, requests } = await mount();
    view.dispatch({ selection: { anchor: NOTE.indexOf("client") + 1 } });
    expect(editor.annotations.openAtCursor()).toBe(true);
    await settled();
    expect(document.activeElement).toBe(field());
    write("Prix ou délai ?");
    press(field() as HTMLTextAreaElement, "Enter", { metaKey: true });
    lastCommand(requests).respond(changedOutcome(NOTE, "a-1111", "Prix ou délai ?"));
    await settled();
    await settled();
    expect(view.hasFocus).toBe(true);
  });

  it("une carte en modification se ferme quand son annotation disparaît (texte venu d'ailleurs)", async () => {
    const { editor } = await mount();
    (cards()[0]?.querySelector(".annotation-text") as HTMLElement).click();
    write("Texte perdu");
    editor.reload("Le client a refusé ==le devis==[^a-2222] hier.\n\n[^a-2222]: Délai ?\n");
    await settled();
    await settled();
    expect(ids()).toEqual(["a-2222"]);
    expect(field()).toBeNull();
    expect(status()).toBe("Annotation supprimée");
  });

  it("annonce une annotation retirée avec son passage, puis rendue par Cmd+Z", async () => {
    const { view } = await mount();
    const from = NOTE.indexOf("client");
    view.dispatch({ changes: { from, to: from + "client".length }, userEvent: "delete" });
    await settled();
    await settled();
    expect(ids()).toEqual(["a-2222"]);
    expect(status()).toBe("Annotation retirée avec son passage");
    undo(view);
    await settled();
    await settled();
    expect(ids()).toEqual(["a-1111", "a-2222"]);
    expect(status()).toBe("Annotation ajoutée");
  });
});

describe("lancer « Annoter » depuis l'extérieur de la colonne", () => {
  it("dit si la colonne annote : seulement une note qu'on écrit et que Rust dit annotable, une fois lue", async () => {
    const { read, requests } = delayedAnnotations();
    const { annotations, state } = await mount(NOTE, { read });
    expect(annotations.available()).toBe(false);
    requests.at(-1)?.respond();
    await settled();
    expect(annotations.available()).toBe(true);
    state.shown = false;
    annotations.refresh();
    expect(annotations.available()).toBe(false);
  });

  it("une note que Rust ne dit pas annotable ne l'est pas", async () => {
    const { annotations } = await mount(NOTE, {
      read: async () => ({ annotable: false, annotations: [] }),
    });
    expect(annotations.available()).toBe(false);
  });

  it("ouvre la carte d'une annotation par son identifiant, en modification ; faux pour une inconnue", async () => {
    const { annotations } = await mount();
    expect(annotations.open("a-2222")).toBe(true);
    await settled();
    expect(document.activeElement).toBe(field());
    expect(cards()[1]?.classList.contains("annotation-card-editing")).toBe(true);
    expect(annotations.open("a-9999")).toBe(false);
  });

  it("dit si le curseur est dans un passage annoté, pour l'ouvrir au clavier sans sélection", async () => {
    const { annotations, view } = await mount();
    view.dispatch({ selection: { anchor: 0 } });
    expect(annotations.openAtCursor()).toBe(false);
    view.dispatch({ selection: { anchor: NOTE.indexOf("client") + 1 } });
    expect(annotations.openAtCursor()).toBe(true);
    await settled();
    expect(document.activeElement).toBe(field());
  });
});
