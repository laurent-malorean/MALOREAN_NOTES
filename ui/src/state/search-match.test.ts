import { describe, expect, it } from "vitest";
import { firstMatch, markedParts, matchSpans } from "./search-match";

describe("premier passage trouvé par une recherche", () => {
  it("est le premier endroit où un mot cherché paraît", () => {
    expect(firstMatch("Le chien et le chat", "chat")).toEqual({ from: 15, to: 19 });
    expect(firstMatch("Le chien et le chat", "chien")).toEqual({ from: 3, to: 8 });
  });

  it("ignore les majuscules et les accents, comme l'index", () => {
    expect(firstMatch("Une IDÉE centrale", "idee")).toEqual({ from: 4, to: 8 });
    expect(firstMatch("une idee", "IDÉE")).toEqual({ from: 4, to: 8 });
  });

  it("garde l'endroit du texte d'origine malgré les lettres accentuées avant", () => {
    expect(firstMatch("éééé chat", "chat")).toEqual({ from: 5, to: 9 });
  });

  it("avec plusieurs mots, va au plus proche du début", () => {
    expect(firstMatch("alpha beta gamma", "gamma beta")).toEqual({ from: 6, to: 10 });
  });

  it("trouve un mot au tout début du texte", () => {
    expect(firstMatch("chat noir", "chat")).toEqual({ from: 0, to: 4 });
  });

  it("garde le premier mot cherché quand il paraît avant les autres", () => {
    expect(firstMatch("alpha beta gamma", "beta gamma")).toEqual({ from: 6, to: 10 });
  });

  it("à égalité de place, garde le premier mot cherché", () => {
    expect(firstMatch("abc", "ab abc")).toEqual({ from: 0, to: 2 });
  });

  it("sépare les mots par tout espace, même plusieurs ou une tabulation", () => {
    expect(firstMatch("un deux trois", "trois \t  deux")).toEqual({ from: 3, to: 7 });
  });

  it("ne replie pas plus que l'index : les majuscules et les accents seulement", () => {
    expect(firstMatch("Straße", "strasse")).toBeNull();
    expect(firstMatch("STRASSE", "strasse")).toEqual({ from: 0, to: 7 });
  });

  it("ne trouve rien si aucun mot ne paraît, ou si la recherche est vide", () => {
    expect(firstMatch("alpha", "zèbre")).toBeNull();
    expect(firstMatch("alpha", "   ")).toBeNull();
    expect(firstMatch("", "alpha")).toBeNull();
  });
});

describe("tous les passages d'une recherche", () => {
  it("trouve chaque occurrence de chaque mot, dans l'ordre", () => {
    expect(matchSpans("pain et lait, pain", "lait pain")).toEqual([
      { from: 0, to: 4 },
      { from: 8, to: 12 },
      { from: 14, to: 18 },
    ]);
  });

  it("ignore les majuscules et les accents et garde les places du texte d'origine", () => {
    expect(matchSpans("éé Été", "ETE")).toEqual([{ from: 3, to: 6 }]);
  });

  it("réunit les passages qui se chevauchent ou se touchent", () => {
    expect(matchSpans("du pain", "pai ain")).toEqual([{ from: 3, to: 7 }]);
    expect(matchSpans("painlait", "pain lait")).toEqual([{ from: 0, to: 8 }]);
    expect(matchSpans("aaaa", "aa")).toEqual([{ from: 0, to: 4 }]);
  });

  it("ne trouve rien sans mot ou sans occurrence", () => {
    expect(matchSpans("du pain", "")).toEqual([]);
    expect(matchSpans("du pain", "lait")).toEqual([]);
  });
});

describe("le texte en morceaux à surligner", () => {
  it("sépare les mots trouvés du reste", () => {
    expect(markedParts("Le Pain frais", "pain")).toEqual([
      { text: "Le ", matched: false },
      { text: "Pain", matched: true },
      { text: " frais", matched: false },
    ]);
    expect(markedParts("pain", "pain")).toEqual([{ text: "pain", matched: true }]);
  });

  it("rend le texte tel quel sans mot trouvé, même vide", () => {
    expect(markedParts("Le pain", "lait")).toEqual([{ text: "Le pain", matched: false }]);
    expect(markedParts("", "lait")).toEqual([{ text: "", matched: false }]);
  });
});
