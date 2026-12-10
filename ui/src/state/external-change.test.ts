import { describe, expect, it } from "vitest";
import {
  differingPart,
  isNoteNotFound,
  isNoteUnreadable,
  keptPosition,
  reactionToChange,
  touchesNote,
} from "./external-change";

const disk = (content: string, fingerprint: string) => ({
  path: "a.md",
  content,
  title: "A",
  fingerprint,
});

describe("note ouverte changée hors de l'application", () => {
  it("ne fait rien quand le disque a la version que l'on connaît", () => {
    expect(reactionToChange(disk("texte", "f1"), "f1", true)).toEqual({ kind: "ignore" });
  });

  it("recharge la note quand rien n'attend d'être enregistré", () => {
    expect(reactionToChange(disk("nouveau", "f2"), "f1", true)).toEqual({
      kind: "reload",
      content: "nouveau",
      title: "A",
      fingerprint: "f2",
    });
  });

  it("enregistre tout de suite ce qui est tapé quand la note a changé des deux côtés", () => {
    expect(reactionToChange(disk("nouveau", "f2"), "f1", false)).toEqual({ kind: "conflict" });
  });

  it("garde le texte quand la note a été supprimée", () => {
    expect(reactionToChange(null, "f1", true)).toEqual({ kind: "deleted" });
    expect(reactionToChange(null, "f1", false)).toEqual({ kind: "deleted" });
  });
});

describe("changement qui concerne la note ouverte", () => {
  it("la concerne si son chemin est annoncé", () => {
    expect(touchesNote(["b.md", "Travail/a.md"], "Travail/a.md")).toBe(true);
    expect(touchesNote(["b.md"], "Travail/a.md")).toBe(false);
    expect(touchesNote(["a.md"], null)).toBe(false);
  });
});

describe("curseur gardé au rechargement", () => {
  it("reste à la même ligne et à la même colonne", () => {
    expect(keptPosition("un\ndeux\ntrois", 2, 3)).toBe("un\n".length + 3);
  });

  it("revient en fin de ligne si elle est devenue plus courte", () => {
    expect(keptPosition("un\nd\ntrois", 2, 3)).toBe("un\nd".length);
  });

  it("va à la dernière ligne si la note est devenue plus courte", () => {
    expect(keptPosition("un\ndeux", 5, 1)).toBe("un\nd".length);
  });

  it("compte les fins de ligne Windows comme une seule", () => {
    expect(keptPosition("un\r\ndeux", 2, 1)).toBe("un\n".length + 1);
  });
});

describe("lecture ratée au changement du disque", () => {
  it("seule l'erreur « introuvable » de Rust veut dire que la note n'existe plus", () => {
    expect(isNoteNotFound({ key: "erreurs-note-introuvable", params: {} })).toBe(true);
    expect(isNoteNotFound({ key: "erreurs-stockage-indisponible", params: {} })).toBe(false);
    expect(isNoteNotFound(new Error("disque illisible"))).toBe(false);
    expect(isNoteNotFound(null)).toBe(false);
    expect(isNoteNotFound("erreurs-note-introuvable")).toBe(false);
  });

  it("seule l'erreur « pas un texte lisible » de Rust dit la note illisible", () => {
    expect(isNoteUnreadable({ key: "erreurs-note-illisible", params: {} })).toBe(true);
    expect(isNoteUnreadable({ key: "erreurs-note-introuvable", params: {} })).toBe(false);
    expect(isNoteUnreadable(new Error("disque illisible"))).toBe(false);
    expect(isNoteUnreadable(null)).toBe(false);
    expect(isNoteUnreadable("erreurs-note-illisible")).toBe(false);
  });
});

describe("seul ce qui diffère est remplacé à la relecture", () => {
  it("garde le début et la fin communs", () => {
    expect(differingPart("# A\n\nLe texte.\n", "# A bis\n\nLe texte.\n")).toEqual({
      from: 3,
      to: 3,
      insert: " bis",
    });
    expect(differingPart("abcXdef", "abcYYdef")).toEqual({ from: 3, to: 4, insert: "YY" });
    expect(differingPart("abcdef", "abef")).toEqual({ from: 2, to: 4, insert: "" });
  });

  it("ne change rien pour un texte identique, et remplace tout ce qui n'a rien de commun", () => {
    expect(differingPart("même", "même")).toEqual({ from: 4, to: 4, insert: "" });
    expect(differingPart("abc", "xyz")).toEqual({ from: 0, to: 3, insert: "xyz" });
    expect(differingPart("", "neuf")).toEqual({ from: 0, to: 0, insert: "neuf" });
    expect(differingPart("vieux", "")).toEqual({ from: 0, to: 5, insert: "" });
  });

  it("ne compte pas deux fois un morceau à la fois au début et à la fin (texte répété)", () => {
    expect(differingPart("aa", "aaa")).toEqual({ from: 2, to: 2, insert: "a" });
    expect(differingPart("aaa", "aa")).toEqual({ from: 2, to: 3, insert: "" });
  });

  it("ne coupe jamais un caractère écrit sur deux (émoji)", () => {
    expect(differingPart("x😀y", "x😁y")).toEqual({ from: 1, to: 3, insert: "😁" });
    expect(differingPart("x😀y", "x😀z")).toEqual({ from: 3, to: 4, insert: "z" });
    expect(differingPart("\ud83d\ude00", "\ud83e\ude00")).toEqual({
      from: 0,
      to: 2,
      insert: "\ud83e\ude00",
    });
  });
});
