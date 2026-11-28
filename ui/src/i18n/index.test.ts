import { afterEach, describe, expect, it } from "vitest";
import { currentLanguage, setLanguage, t, useCatalog } from "./index";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

describe("t, le texte de l'interface", () => {
  it("lit le catalogue français de locales/", () => {
    expect(currentLanguage()).toBe("fr");
    expect(t("commun-reessayer")).toBe("Réessayer");
    expect(t("saisie-vocale-langue-du-mac-nommee", { nom: "Français (France)" })).toBe(
      "La langue du Mac (Français (France))",
    );
  });

  it("change de langue : un texte absent de la langue reste en français", () => {
    useCatalog({
      "/locales/fr/commun.ftl": "commun-reessayer = Réessayer\ncommun-fermer = Fermer",
      "/locales/en/commun.ftl": "commun-reessayer = Try again",
    });
    setLanguage("en");
    expect(currentLanguage()).toBe("en");
    expect(t("commun-reessayer")).toBe("Try again");
    expect(t("commun-fermer")).toBe("Fermer");
  });

  it("garde la langue choisie quand le catalogue est remplacé", () => {
    setLanguage("en");
    useCatalog({ "/locales/fr/commun.ftl": "commun-fermer = Fermer" });
    expect(currentLanguage()).toBe("en");
  });
});
