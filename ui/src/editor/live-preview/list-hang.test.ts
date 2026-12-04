import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { listTextStart } from "./list-hang";

/** Le texte de la ligne `n` à partir du premier caractère du texte de l'élément ; `null` si la ligne n'est pas un élément. */
function textOf(source: string, n = 1): string | null {
  const state = EditorState.create({
    doc: source,
    extensions: markdown({ base: markdownLanguage }),
  });
  ensureSyntaxTree(state, state.doc.length, 5000);
  const line = state.doc.line(n);
  const start = listTextStart(state, line.from, line.to);
  return start === null ? null : state.sliceDoc(start, line.to);
}

describe("début du texte d'un élément de liste", () => {
  it("après la marque et son espace : puce, numéro à un et deux chiffres, parenthèse", () => {
    expect(textOf("- texte")).toBe("texte");
    expect(textOf("* texte")).toBe("texte");
    expect(textOf("+ texte")).toBe("texte");
    expect(textOf("1. texte")).toBe("texte");
    expect(textOf("10. texte")).toBe("texte");
    expect(textOf("3) texte")).toBe("texte");
  });

  it("après toutes les espaces, jusqu'à quatre", () => {
    expect(textOf("-  texte")).toBe("texte");
    expect(textOf("-    texte")).toBe("texte");
  });

  it("au-delà de quatre espaces, une seule appartient à la marque", () => {
    expect(textOf("-      texte")).toBe("     texte");
  });

  it("après la case à cocher et son espace", () => {
    expect(textOf("- [ ] texte")).toBe("texte");
    expect(textOf("- [x] texte")).toBe("texte");
    expect(textOf("1. [X]   texte")).toBe("texte");
  });

  it("un crochet qui n'est pas une case reste du texte", () => {
    expect(textOf("- [a] texte")).toBe("[a] texte");
  });

  it("à tout niveau d'imbrication, avec les espaces du retrait", () => {
    const note = "- un\n  - deux\n    - trois\n      1. quatre";
    expect(textOf(note, 2)).toBe("deux");
    expect(textOf(note, 3)).toBe("trois");
    expect(textOf(note, 4)).toBe("quatre");
  });

  it("dans une citation", () => {
    expect(textOf("> - texte")).toBe("texte");
  });

  it("un élément vide : le texte commence à la fin de la ligne", () => {
    expect(textOf("- ")).toBe("");
    expect(textOf("-")).toBe("");
  });

  it("aucun début pour une ligne qui n'est pas un élément", () => {
    expect(textOf("un paragraphe - avec un tiret")).toBeNull();
    expect(textOf("```\n- dans du code\n```", 2)).toBeNull();
    expect(textOf("- un\n\nparagraphe", 3)).toBeNull();
    expect(textOf("- un\n\n", 2)).toBeNull();
  });

  it("sur une ligne à deux marques, c'est le dernier élément qui compte", () => {
    expect(textOf("- - texte")).toBe("texte");
  });
});
