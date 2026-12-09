// Les gestes d'annotation que Rust fait pour l'éditeur (`annotate_selection`, `change_annotation`, `remove_annotation`),
// pour les tests d'écran : chaque demande attend que le test y réponde, dans l'ordre qu'il choisit. Les réponses
// toutes faites (`annotatedOutcome`, `changedOutcome`, `removedOutcome`) rendent ce que Rust rend pour les notes
// simples des tests : elles ne servent qu'aux tests, jamais à l'application.
import type { AnnotationOutcomeItem, AnnotationRefusalItem } from "../src/bridge/annotations";
import type { AnnotationCommands } from "../src/editor/annotations";
import { fakeAnnotationsItem } from "../e2e/fake-annotations";

/** Une demande de geste restée sans réponse : ce qui a été envoyé, et de quoi y répondre. */
export interface PendingCommand {
  readonly name: "annotate" | "change" | "remove";
  readonly text: string;
  readonly from?: number;
  readonly to?: number;
  readonly id?: string;
  readonly remark?: string;
  respond(outcome: AnnotationOutcomeItem): void;
  /** Rust échoue (la commande lève une erreur). */
  fail(): void;
}

/** Des gestes qui ne répondent que quand le test le dit : les demandes sont dans `requests`. */
export function delayedCommands() {
  const requests: PendingCommand[] = [];
  const ask = (
    name: PendingCommand["name"],
    fields: Omit<PendingCommand, "name" | "respond" | "fail">,
  ) =>
    new Promise<AnnotationOutcomeItem>((resolve, reject) => {
      requests.push({ name, ...fields, respond: resolve, fail: () => reject(new Error("Rust")) });
    });
  const commands: AnnotationCommands = {
    annotate: (text, from, to, remark) => ask("annotate", { text, from, to, remark }),
    change: (text, id, remark) => ask("change", { text, id, remark }),
    remove: (text, id) => ask("remove", { text, id }),
  };
  return { commands, requests };
}

/**
 * Ce que Rust rend pour annoter de `from` à `to`, avec l'identifiant `id`, une note sans définition d'annotation finie
 * par une fin de ligne : le passage entouré, la définition ajoutée après une ligne vide.
 */
export function annotatedOutcome(
  text: string,
  from: number,
  to: number,
  id: string,
  remark: string,
): AnnotationOutcomeItem {
  return {
    kind: "changed",
    id,
    changes: [
      { from, to: from, insert: "==" },
      { from: to, to, insert: `==[^${id}]` },
      { from: text.length, to: text.length, insert: `\n[^${id}]: ${remark}\n` },
    ],
  };
}

/** L'annotation `id` du texte, telle que la lit Rust. */
function annotationOf(text: string, id: string) {
  const found = fakeAnnotationsItem(text).annotations.find((annotation) => annotation.id === id);
  if (!found) throw new Error(`annotation ${id} introuvable`);
  return found;
}

/** Ce que Rust rend pour changer le texte de l'annotation `id` : sa définition récrite sur une ligne. */
export function changedOutcome(text: string, id: string, remark: string): AnnotationOutcomeItem {
  const { definition } = annotationOf(text, id);
  return { kind: "changed", id, changes: [{ ...definition, insert: `[^${id}]: ${remark}` }] };
}

/** Ce que Rust rend pour supprimer l'annotation `id` : ses marques et la zone de sa définition retirées. */
export function removedOutcome(text: string, id: string): AnnotationOutcomeItem {
  const { passage, definitionZone } = annotationOf(text, id);
  const changes = [passage.opening, passage.closing, definitionZone].map((zone) => ({
    ...zone,
    insert: "",
  }));
  return { kind: "changed", id, changes };
}

/** Un refus de Rust. */
export const refusedOutcome = (reason: AnnotationRefusalItem): AnnotationOutcomeItem => ({
  kind: "refused",
  reason,
});
