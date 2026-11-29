import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { type VoiceSettingState, voiceGroup } from "./voice-setting";
import "../theme.css";
import "../style.css";

const ACTIONS = {
  choose: () => undefined,
  prepare: () => undefined,
  chooseShortcut: () => undefined,
  resetShortcut: () => undefined,
  chooseBeeps: () => undefined,
};

const READY_STATE: VoiceSettingState = {
  kind: "ready",
  languages: [
    { id: "fr-FR", name: "Français (France)", ready: true },
    { id: "en-US", name: "Anglais (États-Unis)", ready: false },
  ],
  chosen: null,
  used: "en-US",
  usedName: "Anglais (États-Unis)",
  preparing: null,
  failure: null,
};

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit : le titre, l'étiquette, l'état des modèles et « Réessayer ». */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": [
      "commun-reessayer = Try again",
      "commun-saisie-vocale = Voice input",
    ].join("\n"),
    "/locales/en/saisie-vocale.ftl": [
      "saisie-vocale-langue-etiquette = Language",
      "saisie-vocale-modele-pret = ready",
      "saisie-vocale-modele-a-telecharger = to download",
    ].join("\n"),
  };
}

describe("l'onglet « Saisie vocale » lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const view = voiceGroup(ACTIONS);
    view.show(READY_STATE);
    expect(view.element.querySelector("legend")?.textContent).toBe("Saisie vocale");
    expect(view.element.querySelector("label")?.textContent).toBe("Langue");
    const options = [...view.element.querySelectorAll("option")].map(
      (option) => option.textContent,
    );
    expect(options).toEqual([
      "La langue du Mac (Anglais (États-Unis))",
      "Français (France) (prête)",
      "Anglais (États-Unis) (à télécharger)",
    ]);
    expect(view.element.querySelector(".voice-status")?.textContent).toBe(
      "Anglais (États-Unis) : à télécharger",
    );
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const view = voiceGroup(ACTIONS);
    view.show(READY_STATE);
    expect(view.element.querySelector("legend")?.textContent).toBe("Voice input");
    expect(view.element.querySelector("label")?.textContent).toBe("Language");
    const options = [...view.element.querySelectorAll("option")].map(
      (option) => option.textContent,
    );
    expect(options[1]).toBe("Français (France) (ready)");
    expect(options[2]).toBe("Anglais (États-Unis) (to download)");
    // Pas encore traduit : le français prend le relais.
    expect(options[0]).toBe("La langue du Mac (Anglais (États-Unis))");
    expect(view.element.querySelector(".voice-status")?.textContent).toBe(
      "Anglais (États-Unis) : to download",
    );
    expect(view.element.querySelector(".favorites-actions button")?.textContent).toBe(
      "Télécharger le modèle de langue",
    );
  });

  it("dit « Réessayer » avec le mot commun quand un échec précède", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const view = voiceGroup(ACTIONS);
    view.show({ ...READY_STATE, failure: "échec" });
    expect(view.element.querySelector(".favorites-actions button")?.textContent).toBe("Try again");
  });
});
