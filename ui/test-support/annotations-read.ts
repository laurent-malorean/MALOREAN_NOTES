// Ce que Rust rend des annotations d'un texte (`read_annotations`), pour les tests d'écran de l'éditeur : le faux des
// parcours (`ui/e2e/fake-annotations.ts`), qui joue les mêmes cas que Rust (`ui/test-support/annotations-cases.json`).
import type { AnnotationsItem } from "../src/bridge/annotations";
import type { AnnotationsOf } from "../src/editor/annotations";
import { fakeAnnotationsItem } from "../e2e/fake-annotations";

/** Rend, comme Rust, les annotations du texte. */
export const annotationsOf: AnnotationsOf = async (text) => fakeAnnotationsItem(text);

/** Laisse l'éditeur recevoir la réponse de `annotationsOf` et la montrer. */
export const annotationsShown = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Une demande de lecture restée sans réponse : le texte envoyé, et de quoi y répondre (la vraie lecture par défaut). */
export interface PendingRead {
  readonly text: string;
  respond(read?: AnnotationsItem): void;
}

/** Une lecture qui ne répond que quand le test le dit, dans l'ordre qu'il choisit : les demandes sont dans `requests`. */
export function delayedAnnotations() {
  const requests: PendingRead[] = [];
  const read: AnnotationsOf = (text) =>
    new Promise((resolve) => {
      requests.push({ text, respond: (item = fakeAnnotationsItem(text)) => resolve(item) });
    });
  return { read, requests };
}
