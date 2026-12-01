import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { microphoneOf } from "../state/voice-input";
import { conflictOf, macSymbols } from "../state/voice-shortcut";
import { downloadProgress } from "./download-progress";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function shown(): string[] {
  const progress = downloadProgress({ percent: 27, text: "120 Mo" }, () => undefined);
  const microphone = (session: "preparing" | "listening", editable = true) =>
    microphoneOf({ engine: null, session, denied: false, editable }).title;
  return [
    progress.querySelector("progress")?.getAttribute("aria-label") ?? "",
    progress.querySelector("button")?.textContent ?? "",
    microphone("preparing"),
    microphone("listening"),
    microphoneOf({ engine: null, session: "idle", denied: false, editable: false }).title,
    microphoneOf({ engine: null, session: "idle", denied: true, editable: true }).title,
    macSymbols("Cmd droite"),
    macSymbols("Maj gauche"),
    conflictOf("Cmd+C") ?? "",
  ];
}

describe("la saisie vocale lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(shown()).toEqual([
      "Téléchargement du modèle",
      "Annuler le téléchargement",
      "Saisie vocale : préparation de la langue…",
      "Arrêter la saisie vocale",
      "Saisie vocale : placez le curseur dans un champ de texte",
      "Saisie vocale : accès au micro refusé",
      "⌘ droite",
      "⇧ gauche",
      "Ce raccourci est déjà pris par « Copier ».",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": "commun-copier = Copy",
      "/locales/en/saisie-vocale.ftl": [
        "saisie-vocale-telechargement = Downloading the model",
        "saisie-vocale-cote-droite = right",
        "saisie-vocale-raccourci-pris = This shortcut is already used by “{ $commande }”.",
      ].join("\n"),
    });
    setLanguage("en");
    expect(shown()).toEqual([
      "Downloading the model",
      "Annuler le téléchargement",
      "Saisie vocale : préparation de la langue…",
      "Arrêter la saisie vocale",
      "Saisie vocale : placez le curseur dans un champ de texte",
      "Saisie vocale : accès au micro refusé",
      "⌘ right",
      "⇧ gauche",
      "This shortcut is already used by “Copy”.",
    ]);
  });
});
