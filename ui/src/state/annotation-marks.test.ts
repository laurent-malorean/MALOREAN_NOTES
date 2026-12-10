import { describe, expect, it } from "vitest";
import { fakeAnnotationsItem } from "../../e2e/fake-annotations";
import shared from "../../test-support/annotations-cases.json";
import { definitionZones, markSpans, withoutMarks } from "./annotation-marks";

const NOTE =
  "## Bilan ==du mois==[^a-1111]\n\nLe client a refusé ==le devis==[^a-2222] hier.\n\n" +
  "[^a-1111]: Vérifier les chiffres.\n[^a-2222]: Prix ou délai ?\n";

const annotations = fakeAnnotationsItem(NOTE).annotations;

describe("les marques d'une annotation, retirées du texte", () => {
  it("donne les marques de chaque passage, la zone de chaque définition, puis la séparation du groupe", () => {
    const spans = markSpans(annotations).map(({ from, to }) => NOTE.slice(from, to));
    expect(spans).toEqual([
      "==",
      "==[^a-1111]",
      "==",
      "==[^a-2222]",
      "\n[^a-1111]: Vérifier les chiffres.",
      "\n[^a-2222]: Prix ou délai ?",
      "\n",
    ]);
  });

  it("retire les marques et les définitions sans laisser de fin de ligne de trop, le texte des passages reste", () => {
    expect(withoutMarks(NOTE, annotations)).toBe(
      "## Bilan du mois\n\nLe client a refusé le devis hier.\n",
    );
  });

  it("garde la ligne vide d'un groupe dont une définition n'est pas celle d'une annotation lue", () => {
    const text = "Un ==a==[^a-1111]\n\n[^a-1111]: un\n[^a-9zzz]: orpheline\n";
    expect(withoutMarks(text, fakeAnnotationsItem(text).annotations)).toBe(
      "Un a\n\n[^a-9zzz]: orpheline\n",
    );
  });

  it("garde la fin de ligne d'un morceau qui ne contient aucune définition entière", () => {
    const piece = "Le client a refusé ==le devis==[^a-2222] hier.\n\n[^a-1111]";
    const from = NOTE.indexOf(piece);
    expect(withoutMarks(piece, annotations, from)).toBe("Le client a refusé le devis hier.\n\n");
  });

  it("rend le texte tel quel sans annotation", () => {
    expect(withoutMarks(NOTE, [])).toBe(NOTE);
  });

  it("lit un morceau du texte à partir de sa place dans la note : les zones coupées par ses bords sont rognées", () => {
    const from = NOTE.indexOf("du mois") - 2;
    const slice = NOTE.slice(from, NOTE.indexOf("\n\nLe client"));
    expect(slice).toBe("==du mois==[^a-1111]");
    expect(withoutMarks(slice, annotations, from)).toBe("du mois");
    // Le morceau finit au milieu du renvoi : la zone de fermeture est rognée.
    const end = NOTE.indexOf("==[^a-1111]") + 5;
    expect(withoutMarks(NOTE.slice(end - 9, end), annotations, end - 9)).toBe("mois");
  });

  it("ignore les zones qui sont hors du morceau", () => {
    const line = "Le client a refusé ==le devis==[^a-2222] hier.";
    const from = NOTE.indexOf(line);
    expect(withoutMarks(line, annotations, from)).toBe("Le client a refusé le devis hier.");
  });

  it("compte des unités UTF-16 : un emoji avant le passage ne décale rien", () => {
    const text = "😀 ==é==[^a-3333]\n\n[^a-3333]: x\n";
    const read = fakeAnnotationsItem(text).annotations;
    expect(withoutMarks(text, read)).toBe("😀 é\n");
  });

  it("retire une zone une seule fois quand deux annotations se touchent", () => {
    const text = "==a==[^a-1111]==b==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    const read = fakeAnnotationsItem(text).annotations;
    expect(withoutMarks(text, read)).toBe("ab\n");
  });
});

describe("les annotations retirées ensemble, comme la règle des retraits de Rust", () => {
  it("rejoue au moins dix cas partagés", () => {
    expect(shared.removals.length).toBeGreaterThanOrEqual(10);
  });

  for (const item of shared.removals) {
    it(item.name, () => {
      const all = fakeAnnotationsItem(item.content).annotations;
      const removed = all.filter(({ id }) => item.removed.includes(id));
      expect(removed).toHaveLength(item.removed.length);
      const zones = [
        ...removed.flatMap(({ passage }) => [passage.opening, passage.closing]),
        ...definitionZones(removed, all),
      ].sort((a, b) => a.from - b.from);
      let result = "";
      let kept = 0;
      for (const { from, to } of zones) {
        result += item.content.slice(kept, Math.max(from, kept));
        kept = Math.max(kept, to);
      }
      expect(result + item.content.slice(kept)).toBe(item.result);
    });
  }
});
