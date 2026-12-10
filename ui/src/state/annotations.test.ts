import { describe, expect, it } from "vitest";
import type { AnnotationRefusalItem } from "../bridge/annotations";
import {
  announcement,
  cardAfterKey,
  editOutcome,
  focusAfterRemoval,
  pendingIndex,
  QUOTE_MAX_GRAPHEMES,
  quote,
  refusalText,
  typedChange,
} from "./annotations";

describe("citation du passage", () => {
  it("coupe à 100 caractères perçus : exactement 100 reste entier, 101 est coupé avec « … »", () => {
    expect(QUOTE_MAX_GRAPHEMES).toBe(100);
    const exact = "a".repeat(100);
    expect(quote(exact)).toBe(exact);
    expect(quote(`${exact}b`)).toBe(`${exact}…`);
  });

  it("laisse un passage court et un passage vide tels quels", () => {
    expect(quote("le devis de mars")).toBe("le devis de mars");
    expect(quote("")).toBe("");
  });

  it("ne coupe jamais un emoji composé, que la coupure tombe sur lui ou après", () => {
    const woman = "👩‍💻";
    expect(quote(`${"a".repeat(99)}${woman}${woman}`)).toBe(`${"a".repeat(99)}${woman}…`);
    expect(quote(`${"a".repeat(100)}${woman}`)).toBe(`${"a".repeat(100)}…`);
    expect(quote(woman.repeat(100))).toBe(woman.repeat(100));
  });

  it("compte les accents décomposés comme un caractère", () => {
    const decomposed = "é".repeat(100);
    expect(quote(decomposed)).toBe(decomposed);
    expect(quote(`${decomposed}x`)).toBe(`${decomposed}…`);
  });
});

describe("place de l'annotation en attente", () => {
  const cards = [{ from: 5 }, { from: 20 }, { from: 40 }];

  it("se met devant la première carte dont le passage commence plus loin", () => {
    expect(pendingIndex(cards, 25)).toBe(2);
    expect(pendingIndex(cards, 0)).toBe(0);
    expect(pendingIndex(cards, 4)).toBe(0);
    expect(pendingIndex(cards, 6)).toBe(1);
  });

  it("se met à la fin quand tous les passages sont avant, et seule dans une liste vide", () => {
    expect(pendingIndex(cards, 100)).toBe(3);
    expect(pendingIndex([], 7)).toBe(0);
  });

  it("à égalité de début, se met après la carte qui y commence", () => {
    expect(pendingIndex(cards, 20)).toBe(2);
  });
});

describe("flèches entre les cartes", () => {
  it("haut et bas passent à la carte voisine sans sortir de la liste", () => {
    expect(cardAfterKey(3, 0, "ArrowDown")).toBe(1);
    expect(cardAfterKey(3, 1, "ArrowDown")).toBe(2);
    expect(cardAfterKey(3, 2, "ArrowDown")).toBe(2);
    expect(cardAfterKey(3, 2, "ArrowUp")).toBe(1);
    expect(cardAfterKey(3, 0, "ArrowUp")).toBe(0);
  });

  it("Début va à la première, Fin à la dernière", () => {
    expect(cardAfterKey(3, 1, "Home")).toBe(0);
    expect(cardAfterKey(3, 1, "End")).toBe(2);
  });

  it("ne prend aucune autre touche, ni dans une liste vide", () => {
    expect(cardAfterKey(3, 1, "a")).toBeNull();
    expect(cardAfterKey(3, 1, "ArrowLeft")).toBeNull();
    expect(cardAfterKey(0, 0, "ArrowDown")).toBeNull();
    expect(cardAfterKey(0, 0, "Home")).toBeNull();
  });
});

describe("focus après une suppression au clavier", () => {
  it("va à la carte suivante, à la précédente si c'était la dernière, à rien s'il n'en reste aucune", () => {
    const ids = ["a-1111", "a-2222", "a-3333"];
    expect(focusAfterRemoval(ids, "a-1111")).toBe("a-2222");
    expect(focusAfterRemoval(ids, "a-2222")).toBe("a-3333");
    expect(focusAfterRemoval(ids, "a-3333")).toBe("a-2222");
    expect(focusAfterRemoval(["a-1111"], "a-1111")).toBeNull();
    expect(focusAfterRemoval(ids, "a-9999")).toBeNull();
  });
});

describe("issue d'un Entrée, d'un Échap ou d'un clic ailleurs dans la zone de texte", () => {
  it("annotation en attente : un texte non vide s'enregistre, un texte vide ou d'espaces abandonne", () => {
    expect(editOutcome(null, "Vérifier")).toBe("save");
    expect(editOutcome(null, "")).toBe("abandon");
    expect(editOutcome(null, "   \n ")).toBe("abandon");
  });

  it("annotation existante : un texte changé s'enregistre, le même ou un vide rend l'ancien texte", () => {
    expect(editOutcome("Vérifier", "Vérifier le prix")).toBe("save");
    expect(editOutcome("Vérifier", "  Vérifier ")).toBe("unchanged");
    expect(editOutcome("Vérifier", "")).toBe("revert");
    expect(editOutcome("Vérifier", " \n")).toBe("revert");
    expect(editOutcome("", "")).toBe("revert");
    expect(editOutcome("", "Un texte")).toBe("save");
  });

  it("plusieurs lignes : les espaces de fin de ligne et les retours à la ligne CRLF ne font pas un autre texte", () => {
    expect(editOutcome("a\nb", "a  \r\nb\n")).toBe("unchanged");
    expect(editOutcome("a\nb", "a\rb")).toBe("unchanged");
    expect(editOutcome("a\nb", "a b")).toBe("save");
    expect(editOutcome("a\n\nb", "a\nb")).toBe("save");
    expect(editOutcome("a\n  b", "a\nb")).toBe("save");
    expect(editOutcome(null, " \r\n \n")).toBe("abandon");
  });
});

describe("texte tapé, changé ou non (Annuler demande confirmation)", () => {
  it("rien de tapé, ou seulement des espaces et des lignes vides : pas de changement", () => {
    expect(typedChange("", "")).toBe(false);
    expect(typedChange("", "  \n ")).toBe(false);
    expect(typedChange("Vérifier", "Vérifier  ")).toBe(false);
    expect(typedChange("a\nb", "a\r\nb")).toBe(false);
  });

  it("un texte écrit ou modifié est un changement", () => {
    expect(typedChange("", "a")).toBe(true);
    expect(typedChange("Vérifier", "Vérifier le prix")).toBe(true);
    expect(typedChange("Vérifier", "")).toBe(true);
    expect(typedChange("a\nb", "a\n\nb")).toBe(true);
  });
});

describe("annonce du panneau", () => {
  it("dit la nature de chaque changement, dans les mots du catalogue", () => {
    expect(announcement([{ id: "a-1111", kind: "added" }])).toBe("Annotation ajoutée");
    expect(announcement([{ id: "a-1111", kind: "saved" }])).toBe("Annotation enregistrée");
    expect(announcement([{ id: "a-1111", kind: "removed" }])).toBe("Annotation supprimée");
    expect(announcement([{ id: "a-1111", kind: "removedWithPassage" }])).toBe(
      "Annotation retirée avec son passage",
    );
  });

  it("ne dit rien quand rien n'a changé", () => {
    expect(announcement([])).toBeNull();
  });

  it("ne répète pas une même nature, et garde l'ordre des changements", () => {
    expect(
      announcement([
        { id: "a-1111", kind: "removedWithPassage" },
        { id: "a-2222", kind: "removedWithPassage" },
        { id: "a-3333", kind: "added" },
      ]),
    ).toBe("Annotation retirée avec son passage. Annotation ajoutée");
  });
});

describe("raison d'un refus", () => {
  const TEXTS: Readonly<Record<AnnotationRefusalItem, string>> = {
    notAnnotable: "Seule une note ordinaire s'annote",
    position: "La sélection a changé : sélectionnez de nouveau le passage",
    noSelection: "Sélectionnez d'abord un passage à annoter",
    notInOneBlock: "Sélectionnez un passage dans un seul paragraphe",
    code: "Le code ne s'annote pas",
    overlap: "Ce passage recoupe un passage déjà annoté",
    marks: "La sélection coupe une mise en forme ou contient « == »",
    cutMarkup: "La sélection coupe une mise en forme ou contient « == »",
    header: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    noteTitle: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    table: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    noteLink: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    webAddress: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    comment: "Ce passage est dans l'en-tête, le titre, un tableau, un lien ou un commentaire",
    unreadEnd: "La note finit par du code ou un commentaire non fermé",
    emptyText: "Écrivez le texte de l'annotation",
    commentOpening: "Le texte de l'annotation ne peut pas contenir « <!-- »",
    codeFence: "Une ligne de l'annotation ne peut pas commencer par « ``` » ou « ~~~ »",
    unknownAnnotation: "Cette annotation n'existe plus",
  };

  it.each(Object.entries(TEXTS))("%s : le texte du catalogue", (reason, text) => {
    expect(refusalText(reason as AnnotationRefusalItem)).toBe(text);
  });
});
