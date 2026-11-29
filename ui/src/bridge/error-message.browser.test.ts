import { describe, expect, it } from "vitest";
import { errorMessage } from "./error-message";

describe("errorMessage : le texte d'une erreur de Rust", () => {
  it("traduit la clé et les paramètres, mot pour mot comme avant", () => {
    expect(errorMessage({ key: "erreurs-aucun-espace-ouvert", params: {} })).toBe(
      "aucun espace de travail n'est ouvert",
    );
    expect(errorMessage({ key: "erreurs-note-introuvable", params: { chemin: "a/note.md" } })).toBe(
      "la note « a/note.md » n'existe pas",
    );
    expect(errorMessage({ key: "erreurs-detail", params: { detail: "boum" } })).toBe("boum");
  });

  it("écrit le moment d'une version disparue dans la langue, comme Rust l'écrivait en français", () => {
    const params = { version: "2026-11-18 14h30" };
    expect(errorMessage({ key: "erreurs-version-disparue", params })).toBe(
      "la version du 18 novembre 2026 à 14:30 n'existe plus",
    );
  });

  it("dit une erreur interne, jamais une clé nue, quand la clé n'est pas au catalogue", () => {
    expect(errorMessage({ key: "erreurs-inventee", params: {} })).toBe(
      "erreur interne : erreurs-inventee",
    );
  });

  it("dit le message d'une erreur sans clé, ou le texte de toute autre erreur", () => {
    expect(errorMessage({ message: "disque plein" })).toBe("disque plein");
    expect(errorMessage(new Error("réseau"))).toBe("réseau");
    expect(errorMessage("panne")).toBe("panne");
    expect(errorMessage(null)).toBe("null");
  });
});
