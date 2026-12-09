import { Text } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { fakeAnnotationsItem } from "../../../e2e/fake-annotations";
import { annotationDecorations, hiddenSpans, passageSpans } from "./annotation-decorations";

const doc = (content: string) => Text.of(content.split("\n"));
const hidden = (content: string) =>
  hiddenSpans(doc(content), fakeAnnotationsItem(content).annotations).map(({ from, to }) =>
    content.slice(from, to),
  );

describe("les zones masquées d'une note annotée", () => {
  it("masque le `==` d'ouverture, le `==` de fermeture avec son renvoi, et la ligne de la définition avec ses deux fins de ligne", () => {
    // La ligne vide qui sépare la définition du texte reste : elle devient la dernière ligne de l'écran, où l'on écrit.
    expect(hidden("Un ==mot==[^a-1111] ici.\n\n[^a-1111]: texte\n")).toEqual([
      "==",
      "==[^a-1111]",
      "\n[^a-1111]: texte\n",
    ]);
  });

  it("masque les lignes de suite d'une définition écrite à la main", () => {
    expect(hidden("Un ==mot==[^a-1111] ici.\n\n[^a-1111]: texte\n  suite\n")).toEqual([
      "==",
      "==[^a-1111]",
      "\n[^a-1111]: texte\n  suite\n",
    ]);
  });

  it("masque une définition qui finit la note sans fin de ligne", () => {
    expect(hidden("Un ==mot==[^a-1111] ici.\n\n[^a-1111]: texte")).toEqual([
      "==",
      "==[^a-1111]",
      "\n[^a-1111]: texte",
    ]);
  });

  it("réunit les définitions qui se suivent, et celle qui touche la fermeture de la ligne d'avant", () => {
    expect(hidden("==a==[^a-1111]\n[^a-1111]: un\n")).toEqual([
      "==",
      "==[^a-1111]\n[^a-1111]: un\n",
    ]);
    expect(hidden("==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n")).toEqual([
      "==",
      "==[^a-1111]",
      "==",
      "==[^a-2222]",
      "\n[^a-1111]: un\n[^a-2222]: deux\n",
    ]);
  });

  it("masque une définition au milieu de la note avec ses deux fins de ligne", () => {
    expect(hidden("Un ==mot==[^a-1111] ici.\n\n[^a-1111]: texte\n\nSuite.\n")).toEqual([
      "==",
      "==[^a-1111]",
      "\n[^a-1111]: texte\n",
    ]);
  });

  it("masque, au début du texte, une définition avec la fin de sa ligne seulement", () => {
    expect(hidden("\n\n[^a-1111]: texte\n\n==a==[^a-1111]\n")).toEqual([
      "\n[^a-1111]: texte\n",
      "==",
      "==[^a-1111]",
    ]);
    expect(hidden("[^a-1111]: texte\n\n==a==[^a-1111]\n")).toEqual([
      "[^a-1111]: texte\n",
      "==",
      "==[^a-1111]",
    ]);
  });

  it("ne masque rien sans annotation, et laisse une vraie note de bas de page", () => {
    expect(hidden("Un mot[^1] ici.\n\n[^1]: une note\n")).toEqual([]);
  });

  it("saute une zone vide : un passage dont le texte a été effacé n'a plus de surlignage ni d'ouverture à masquer", () => {
    const content = "==a==[^a-1111]\n\n[^a-1111]: x\n";
    const [found] = fakeAnnotationsItem(content).annotations;
    const annotation = found as NonNullable<typeof found>;
    const empty = { from: 3, to: 3 };
    const collapsed = {
      ...annotation,
      passage: { ...annotation.passage, opening: empty, text: empty },
    };
    expect(hiddenSpans(doc(content), [collapsed])).toEqual([
      { from: 3, to: 14 },
      { from: 15, to: 29 },
    ]);
    expect(passageSpans([collapsed])).toEqual([]);
  });
});

describe("le surlignage des passages", () => {
  it("donne le texte de chaque passage, sans ses marques", () => {
    const content =
      "Un ==mot==[^a-1111] et ==deux mots==[^a-2222].\n\n[^a-1111]: a\n[^a-2222]: b\n";
    const { annotations } = fakeAnnotationsItem(content);
    expect(passageSpans(annotations).map(({ from, to }) => content.slice(from, to))).toEqual([
      "mot",
      "deux mots",
    ]);
  });

  it("dessine un jeu avec les marques masquées et le surlignage, un autre avec les marques seules", () => {
    const content = "Un ==mot==[^a-1111] ici.\n\n[^a-1111]: texte\n";
    const { all, hidden: marks } = annotationDecorations(
      doc(content),
      fakeAnnotationsItem(content).annotations,
    );
    expect(all.size).toBe(4);
    expect(marks.size).toBe(3);
  });
});
