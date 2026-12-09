// Le faux des parcours lit une note comme le domaine (`ui/test-support/annotations-cases.json`, joué côté Rust par
// `crates/domain/src/annotations/shared_cases_tests.rs`) : un faux qui s'écarte de Rust fait échouer l'un des deux.
import { describe, expect, it } from "vitest";
import shared from "../../test-support/annotations-cases.json";
import { fakeAnnotable, fakeAnnotationsItem, fakeAnnotations } from "../../e2e/fake-annotations";

describe("la lecture des annotations du faux, comme celle de Rust", () => {
  it("rejoue au moins une quinzaine de cas", () => {
    expect(shared.cases.length).toBeGreaterThanOrEqual(15);
  });

  for (const item of shared.cases) {
    it(item.name, () => {
      const read = fakeAnnotations(item.content);
      expect(read.annotations.map(({ id, passage, text }) => ({ id, passage, text }))).toEqual(
        item.annotations,
      );
      expect(read.orphans).toEqual(item.orphans);
    });
  }

  it("donne la place du passage en unités UTF-16", () => {
    const content = "😀 ==é==[^a-1111]\n\n[^a-1111]: x\n";
    const [found] = fakeAnnotations(content).annotations;
    expect(found).toBeDefined();
    expect(content.slice(found?.from, found?.to)).toBe("é");
    expect(found?.from).toBe(5);
  });
});

describe("le contenu annotable du faux, comme celui de Rust", () => {
  it("rejoue au moins huit cas", () => {
    expect(shared.annotable.length).toBeGreaterThanOrEqual(8);
  });

  for (const item of shared.annotable) {
    it(item.name, () => {
      expect(fakeAnnotable(item.content)).toBe(item.annotable);
      expect(fakeAnnotationsItem(item.content).annotable).toBe(item.annotable);
    });
  }

  it("ne lit aucune annotation dans un contenu qui ne s'annote pas", () => {
    const content = "---\ntype: carte-mentale\n---\n# C\n\n==a==[^a-1111]\n\n[^a-1111]: x\n";
    expect(fakeAnnotationsItem(content)).toEqual({ annotable: false, annotations: [] });
  });
});
