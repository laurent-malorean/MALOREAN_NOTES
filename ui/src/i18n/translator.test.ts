import { describe, expect, it } from "vitest";
import { createTranslator, languagesOf, REFERENCE_LANGUAGE } from "./translator";

const FR = "/locales/fr/notes.ftl";
const EN = "/locales/en/notes.ftl";

const PLURAL = `notes-compte = { $nombre ->
    [one] { $nombre } note
   *[other] { $nombre } notes
  }
`;

describe("le traducteur", () => {
  it("rend le texte d'une clé, avec ses paramètres", () => {
    const t = createTranslator(
      { [FR]: "notes-supprimee = La note « { $titre } » est supprimée." },
      "fr",
    );
    expect(t("notes-supprimee", { titre: "Courses" })).toBe("La note « Courses » est supprimée.");
  });

  it("n'entoure pas les valeurs de marques d'isolation (les textes restent comparables à l'octet)", () => {
    const t = createTranslator({ [FR]: "notes-nom = { $nom }" }, "fr");
    expect(t("notes-nom", { nom: "abc" })).toBe("abc");
  });

  it("accorde le pluriel selon la langue", () => {
    const t = createTranslator({ [FR]: PLURAL, [EN]: PLURAL }, "fr");
    expect(t("notes-compte", { nombre: 1 })).toBe("1 note");
    expect(t("notes-compte", { nombre: 2 })).toBe("2 notes");
    // Le français compte 0 au singulier, l'anglais non : chaque langue applique ses propres règles.
    expect(t("notes-compte", { nombre: 0 })).toBe("0 note");
    expect(
      createTranslator({ [FR]: PLURAL, [EN]: PLURAL }, "en")("notes-compte", { nombre: 0 }),
    ).toBe("0 notes");
  });

  it("choisit un texte selon une valeur écrite", () => {
    const text = `notes-etat = { $etat ->
    [pret] prête
   *[autre] à télécharger
  }`;
    const t = createTranslator({ [FR]: text }, "fr");
    expect(t("notes-etat", { etat: "pret" })).toBe("prête");
    expect(t("notes-etat", { etat: "x" })).toBe("à télécharger");
  });

  it("lit la langue demandée, et retombe sur le français pour un texte qu'elle n'a pas", () => {
    const sources = {
      [FR]: "notes-titre = Notes\nnotes-vide = Aucune note",
      [EN]: "notes-titre = Notes (english)",
    };
    const t = createTranslator(sources, "en");
    expect(t("notes-titre")).toBe("Notes (english)");
    expect(t("notes-vide")).toBe("Aucune note");
    expect(t.language).toBe("en");
  });

  it("retombe sur le français quand la langue n'a aucun fichier", () => {
    const t = createTranslator({ [FR]: "notes-titre = Notes" }, "pt-BR");
    expect(t("notes-titre")).toBe("Notes");
    expect(t.language).toBe("pt-BR");
  });

  it("lit ensemble tous les fichiers d'une langue, sans mélanger les langues", () => {
    const t = createTranslator(
      {
        "/locales/fr/a.ftl": "a-un = un",
        "/locales/fr/b.ftl": "b-deux = deux",
        "/locales/en/a.ftl": "a-un = one",
      },
      "fr",
    );
    expect(t("a-un")).toBe("un");
    expect(t("b-deux")).toBe("deux");
  });

  it("ignore ce qui n'est pas un fichier du catalogue", () => {
    const t = createTranslator({ "/autre.ftl": "autre = x", [FR]: "notes-titre = Notes" }, "fr");
    expect(t("notes-titre")).toBe("Notes");
    expect(() => t("autre")).toThrow("unknown text key");
  });

  it("refuse une clé inconnue du français : c'est une erreur du code", () => {
    const t = createTranslator({ [FR]: "notes-titre = Notes" }, "fr");
    expect(() => t("notes-absente")).toThrow('unknown text key: "notes-absente"');
  });

  it("refuse un paramètre manquant, au lieu d'afficher un texte troué", () => {
    const t = createTranslator({ [FR]: "notes-nom = Bonjour { $nom }" }, "fr");
    expect(() => t("notes-nom")).toThrow('text "notes-nom" (fr): Unknown variable: $nom');
  });

  it("refuse deux fichiers qui portent la même clé", () => {
    const sources = {
      "/locales/fr/a.ftl": "dup = un\nbis = un",
      "/locales/fr/b.ftl": "dup = deux\nbis = deux",
    };
    expect(() => createTranslator(sources, "fr")).toThrow(
      'text catalog /locales/fr/b.ftl: Attempt to override an existing message: "dup" ; Attempt to override an existing message: "bis"',
    );
  });

  it("liste les langues du catalogue, dans l'ordre alphabétique", () => {
    const sources = {
      "/x/locales/pt-BR/a.ftl": "",
      "/x/locales/fr/a.ftl": "",
      "/x/locales/fr/b.ftl": "",
      "/x/locales/de/a.ftl.bak": "",
      "/x/autre.ftl": "",
    };
    expect(languagesOf(sources)).toEqual(["fr", "pt-BR"]);
    expect(REFERENCE_LANGUAGE).toBe("fr");
  });
});
