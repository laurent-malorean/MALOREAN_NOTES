// Les gestes d'écriture du faux des parcours (annoter, modifier, supprimer) écrivent une note comme le domaine
// (`ui/test-support/annotations-cases.json`, cas `writes`, joués côté Rust par
// `crates/domain/src/annotations/shared_cases_tests.rs`) : un faux qui s'écarte de Rust fait échouer l'un des deux.
import { describe, expect, it } from "vitest";
import shared from "../../test-support/annotations-cases.json";
import type { AnnotationOutcomeItem } from "../bridge/annotations";
import {
  fakeAnnotate,
  fakeAnnotationGestureCommands,
  fakeChangeAnnotation,
  fakeRemoveAnnotation,
} from "../../e2e/fake-annotation-gestures";

/** Le texte après les changements d'un geste (dans l'ordre du texte, sans recouvrement). */
function applied(content: string, outcome: AnnotationOutcomeItem): string {
  if (outcome.kind !== "changed") throw new Error(outcome.kind);
  let out = "";
  let kept = 0;
  for (const change of outcome.changes) {
    out += content.slice(kept, change.from) + change.insert;
    kept = change.to;
  }
  return out + content.slice(kept);
}

type Case = (typeof shared.writes)[number] & {
  from?: number;
  to?: number;
  remark?: string;
  result?: string;
  existing?: string;
  refused?: string;
};

function played(item: Case): AnnotationOutcomeItem {
  if (item.gesture === "annotate")
    return fakeAnnotate(item.content, item.from ?? 0, item.to ?? 0, item.remark ?? "", item.id);
  if (item.gesture === "change")
    return fakeChangeAnnotation(item.content, item.id, item.remark ?? "");
  return fakeRemoveAnnotation(item.content, item.id);
}

describe("les gestes d'écriture du faux, comme ceux de Rust", () => {
  it("rejoue au moins vingt cas, des trois gestes", () => {
    expect(shared.writes.length).toBeGreaterThanOrEqual(20);
    expect(new Set(shared.writes.map((item) => item.gesture))).toEqual(
      new Set(["annotate", "change", "remove"]),
    );
  });

  for (const item of shared.writes as Case[]) {
    it(item.name, () => {
      const outcome = played(item);
      if (item.result !== undefined) {
        expect(applied(item.content, outcome)).toBe(item.result);
        expect(outcome).toMatchObject({ kind: "changed", id: item.id });
      } else if (item.existing !== undefined) {
        expect(outcome).toEqual({ kind: "existing", id: item.existing });
      } else {
        expect(outcome).toEqual({ kind: "refused", reason: item.refused });
      }
    });
  }

  it("tire un identifiant qu'aucun renvoi du texte ne porte", () => {
    const { annotate_selection } = fakeAnnotationGestureCommands();
    const content = "Un mot [^a-0001] [^a-0002]\n";
    const outcome = annotate_selection({ text: content, from: 3, to: 6, remark: "x" });
    expect(outcome).toMatchObject({ kind: "changed", id: "a-0003" });
    expect(applied(content, outcome)).toBe(
      "Un ==mot==[^a-0003] [^a-0001] [^a-0002]\n\n[^a-0003]: x\n",
    );
  });

  it("répond aux trois commandes avec les arguments de l'écran", () => {
    const commands = fakeAnnotationGestureCommands();
    const content = "==a==[^a-1111]\n\n[^a-1111]: un\n";
    expect(
      applied(content, commands.change_annotation({ text: content, id: "a-1111", remark: "deux" })),
    ).toBe("==a==[^a-1111]\n\n[^a-1111]: deux\n");
    expect(applied(content, commands.remove_annotation({ text: content, id: "a-1111" }))).toBe(
      "a\n",
    );
  });
});
