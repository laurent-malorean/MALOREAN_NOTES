import { describe, expect, it } from "vitest";
import shared from "../../test-support/note-title.json";
import { mapTitle } from "./mind-map-image";
import { noteTitle } from "./note-title";
import { notebookTitle } from "./research-notebook";

const cases = shared.cases as [string, string | null][];

describe("titre d'une note (corpus partagé avec Rust)", () => {
  it("lit le même titre que Rust, ou aucun", () => {
    for (const [content, title] of cases)
      expect(noteTitle(content), JSON.stringify(content)).toBe(title);
  });

  it("donne ce titre au cahier de recherche et à la carte mentale, sinon le nom du fichier", () => {
    for (const [content, title] of cases) {
      const expected = title ?? "nom-du-fichier";
      expect(notebookTitle(content, "Labo/nom-du-fichier.md"), JSON.stringify(content)).toBe(
        expected,
      );
      expect(mapTitle(content, "Idées/nom-du-fichier.md"), JSON.stringify(content)).toBe(expected);
    }
  });
});
