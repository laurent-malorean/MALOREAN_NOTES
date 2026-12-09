// Aides des tests du panneau des annotations : des annotations de départ, un panneau monté dans la page avec des
// rappels qui notent ce qu'on leur demande, et de quoi lire et toucher ses cartes. Code de test seulement.
import type { AnnotationRefusalItem } from "../src/bridge/annotations";
import type { PanelAnnotation } from "../src/state/annotations";
import {
  createAnnotationsPanel,
  type AnnotationsPanelCallbacks,
} from "../src/components/assembled/annotations-panel";

export const NBSP = " ";
export const A: PanelAnnotation = {
  id: "a-1111",
  passage: "le devis de mars",
  text: "Vérifier si c'est le prix ou le délai.",
  from: 20,
};
export const B: PanelAnnotation = {
  id: "a-2222",
  passage: "Premier point",
  text: "À détailler.",
  from: 80,
};
export const C: PanelAnnotation = { id: "a-3333", passage: "le budget", text: "", from: 150 };

export type Refusal = AnnotationRefusalItem | null;

export function harness(answer: () => Promise<Refusal> = () => Promise.resolve(null)) {
  const log: string[] = [];
  const callbacks: AnnotationsPanelCallbacks = {
    reveal: (id) => log.push(`reveal ${id}`),
    change: (id, text) => {
      log.push(`change ${id} ${text}`);
      return answer();
    },
    remove: (id) => log.push(`remove ${id}`),
    validate: () => {
      log.push("validate");
      return answer();
    },
    abandon: () => log.push("abandon"),
    focusText: () => log.push("focusText"),
    focused: (id) => log.push(`focused ${id}`),
  };
  const panel = createAnnotationsPanel(callbacks);
  document.body.append(panel.element);
  return { panel, log };
}

export const cards = () => [...document.querySelectorAll<HTMLElement>(".annotation-card")];
export const area = () => document.querySelector<HTMLTextAreaElement>(".annotation-input");
export const quoteOf = (card: HTMLElement) => card.querySelector(".annotation-quote")?.textContent;
export const textOf = (card: HTMLElement) => card.querySelector(".annotation-text")?.textContent;
export const deleteOf = (card: HTMLElement) =>
  card.querySelector<HTMLButtonElement>(".annotation-delete") as HTMLButtonElement;
export const press = (target: Element, key: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
  );
export const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export const type = (text: string) => {
  const field = area() as HTMLTextAreaElement;
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};
export const key = (card: HTMLElement) => card.dataset["annotation"];
