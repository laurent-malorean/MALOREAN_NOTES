// Le panneau d'une colonne masqué ou montré (`doc/specs/annotations.md`, § 2.2) : l'affichage, commun à toutes les
// notes, cache la zone du panneau sans rien changer au texte ; le bouton de l'en-tête de la colonne le bascule et dit
// le nombre d'annotations ; un geste qui ouvre une carte montre le panneau masqué.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { delayedCommands } from "../../test-support/annotation-commands";
import { annotationsOf } from "../../test-support/annotations-read";
import { createAnnotationsDisplay } from "../app/annotations-display";
import { createEditor } from "../editor/editor";
import { annotationsButton } from "./annotations-button";
import { annotationOptions, createNoteAnnotations } from "./note-annotations";
import "../theme.css";
import "../style.css";

const NOTE =
  "Le ==client==[^a-1111] a refusé ==le devis==[^a-2222] hier.\n\n[^a-1111]: Prix ?\n[^a-2222]: Délai ?\n";
const PLAIN = "Le client a refusé hier.\n";

const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function mount({
  content = NOTE,
  shown = true,
  read = Promise.resolve(true),
}: { content?: string; shown?: boolean; read?: Promise<boolean> } = {}) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.cssText = "width:700px;height:400px;display:flex;flex-direction:column";
  const zone = document.createElement("div");
  zone.hidden = true;
  const button = annotationsButton();
  document.body.replaceChildren(button, parent, zone);
  const { commands } = delayedCommands();
  const saved: boolean[] = [];
  const display = createAnnotationsDisplay({
    backend: {
      annotationsPanelShown: () => read,
      chooseAnnotationsPanelShown: (value: boolean) => {
        saved.push(value);
        return Promise.resolve(null);
      },
    },
    error: () => undefined,
  });
  const editor = createEditor(parent, () => undefined, {
    ...annotationOptions(
      {
        readAnnotations: annotationsOf,
        annotateSelection: commands.annotate,
        changeAnnotation: commands.change,
        removeAnnotation: commands.remove,
      },
      () => undefined,
    ),
  });
  const state = { shown };
  const annotations = createNoteAnnotations(zone, editor, () => state.shown, { display, button });
  editor.show(content);
  await settled();
  return { parent, zone, button, display, editor, annotations, saved, state };
}

const passageOf = (parent: HTMLElement, text: string) =>
  [...parent.querySelectorAll<HTMLElement>(".cm-annotation-passage")].find(
    (element) => element.textContent === text,
  ) as HTMLElement;

const viewOf = (parent: HTMLElement) =>
  EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement) as EditorView;

const currentCard = (zone: HTMLElement) =>
  zone.querySelector<HTMLElement>(".annotation-card-current");

const badge = (button: HTMLElement) =>
  button.querySelector<HTMLElement>(".column-annotations-count");

describe("le panneau d'une colonne, masqué ou montré", () => {
  it("le bouton de la colonne dit le nombre d'annotations et masque le panneau, pour toutes les notes", async () => {
    const { zone, button, saved } = await mount();
    expect(zone.hidden).toBe(false);
    expect(button.hidden).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe("Masquer les annotations");
    expect(badge(button)?.textContent).toBe("2");
    expect(badge(button)?.hidden).toBe(false);
    button.click();
    expect(zone.hidden).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("aria-label")).toBe("Afficher les annotations");
    expect(button.title).toBe("Afficher les annotations");
    expect(badge(button)?.textContent).toBe("2");
    expect(saved).toEqual([false]);
    button.click();
    expect(zone.hidden).toBe(false);
    expect(saved).toEqual([false, true]);
  });

  it("masqué, les passages restent surlignés dans le texte", async () => {
    const { parent, button } = await mount();
    button.click();
    expect(parent.querySelectorAll(".cm-annotation-passage").length).toBeGreaterThan(0);
  });

  it("sans annotation, la pastille ne dit rien", async () => {
    const { button } = await mount({ content: PLAIN });
    expect(button.hidden).toBe(false);
    expect(badge(button)?.hidden).toBe(true);
    expect(badge(button)?.textContent).toBe("");
  });

  it("garde le panneau masqué quand Rust le dit, et ne montre rien avant sa réponse", async () => {
    let answer: (shown: boolean) => void = () => undefined;
    const { zone, button } = await mount({ read: new Promise((resolve) => (answer = resolve)) });
    expect(zone.hidden).toBe(true);
    expect(button.hidden).toBe(true);
    answer(false);
    await settled();
    expect(zone.hidden).toBe(true);
    expect(button.hidden).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("le bouton n'est pas montré pour une note qu'on ne fait que lire", async () => {
    const { annotations, button, state } = await mount();
    state.shown = false;
    annotations.refresh();
    expect(button.hidden).toBe(true);
  });

  it("Annoter, panneau masqué, montre le panneau avec la nouvelle carte", async () => {
    const { annotations, zone, button, display } = await mount();
    button.click();
    expect(annotations.available()).toBe(true);
    expect(annotations.begin(3, 9)).toBe(true);
    expect(display.shown()).toBe(true);
    expect(zone.hidden).toBe(false);
  });

  it("ouvrir une carte, panneau masqué, montre le panneau", async () => {
    const { annotations, zone, button } = await mount();
    button.click();
    expect(annotations.open("a-2222")).toBe(true);
    expect(zone.hidden).toBe(false);
  });

  it("un clic dans un passage, panneau masqué, le montre sur la carte du passage, et le choix est gardé", async () => {
    const { parent, zone, button, display, saved } = await mount();
    button.click();
    await userEvent.click(passageOf(parent, "le devis"));
    await settled();
    expect(display.shown()).toBe(true);
    expect(zone.hidden).toBe(false);
    expect(saved).toEqual([false, true]);
    expect(currentCard(zone)?.textContent).toContain("le devis");
  });

  it("un clic dans le passage où est déjà le curseur montre aussi le panneau masqué", async () => {
    const { parent, zone, button } = await mount();
    await userEvent.click(passageOf(parent, "client"));
    button.click();
    await userEvent.click(passageOf(parent, "client"));
    await settled();
    expect(zone.hidden).toBe(false);
    expect(currentCard(zone)?.textContent).toContain("client");
  });

  it("le curseur qui entre dans un passage au clavier ne montre pas le panneau masqué", async () => {
    const { parent, zone, button } = await mount();
    button.click();
    viewOf(parent).dispatch({
      selection: { anchor: NOTE.indexOf("client") + 1 },
      userEvent: "select",
    });
    await settled();
    expect(zone.hidden).toBe(true);
  });

  it("un clic dans un passage d'une note qu'on ne fait que lire ne montre pas le panneau", async () => {
    const { parent, annotations, display, state } = await mount();
    display.choose(false);
    state.shown = false;
    annotations.refresh();
    await userEvent.click(passageOf(parent, "client"));
    await settled();
    expect(display.shown()).toBe(false);
  });

  it("une carte inconnue ne montre pas le panneau masqué", async () => {
    const { annotations, zone, button } = await mount();
    button.click();
    expect(annotations.open("a-9999")).toBe(false);
    expect(zone.hidden).toBe(true);
  });

  it("le bouton de l'en-tête du panneau le masque et rend le focus au texte", async () => {
    const { zone, display, parent } = await mount();
    (zone.querySelector(".annotations-hide") as HTMLButtonElement).click();
    expect(display.shown()).toBe(false);
    expect(zone.hidden).toBe(true);
    expect(parent.contains(document.activeElement)).toBe(true);
  });

  it("la colonne fermée ne suit plus l'affichage ni son bouton", async () => {
    const { annotations, button, display, saved } = await mount();
    annotations.destroy();
    expect(button.hidden).toBe(true);
    button.click();
    expect(saved).toEqual([]);
    display.toggle();
    expect(button.hidden).toBe(true);
  });
});
