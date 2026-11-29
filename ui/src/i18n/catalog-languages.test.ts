// Les catalogues des langues ajoutées au français et à l'anglais, tels qu'ils sont écrits dans `locales/<langue>/`
// (spécification multilingue, étapes 3 et 4) : langue reconnue sur un Mac réglé dans cette langue ou une variante, pluriels
// de la langue, noms par défaut et nom de la langue. Une langue de plus : une entrée de `LANGUAGES`.
import { afterEach, describe, expect, it } from "vitest";
import { currentLanguage, setLanguage, supportedLanguages, t } from "./index";
import { automaticLanguage } from "./language-choice";

afterEach(() => setLanguage("fr"));

interface Expected {
  /** Les langues préférées d'un Mac que cette langue reconnaît : le code exact, sa langue de base, des variantes. */
  readonly macs: readonly string[];
  /** « 0, 1, 2, 21 et 1 000 000 notes » : les pluriels de la langue (0 est au singulier en portugais seulement). */
  readonly notes: readonly string[];
  readonly untitled: string;
  readonly journal: string;
  readonly name: string;
  readonly automatic: string;
  readonly shift: string;
}

const LANGUAGES: Readonly<Record<string, Expected>> = {
  "pt-BR": {
    macs: ["pt-BR", "pt", "pt-PT"],
    notes: ["0 nota", "1 nota", "2 notas", "21 notas", "1000000 notas"],
    untitled: "Sem título",
    journal: "Diário",
    name: "Português (Brasil)",
    automatic: "Automático",
    shift: "Shift",
  },
  it: {
    macs: ["it", "it-IT", "it-CH"],
    notes: ["0 note", "1 nota", "2 note", "21 note", "1000000 note"],
    untitled: "Senza titolo",
    journal: "Diario",
    name: "Italiano",
    automatic: "Automatico",
    shift: "Maiusc",
  },
  es: {
    macs: ["es", "es-ES", "es-MX", "es-419"],
    notes: ["0 notas", "1 nota", "2 notas", "21 notas", "1000000 notas"],
    untitled: "Sin título",
    journal: "Diario",
    name: "Español",
    automatic: "Automático",
    shift: "Mayús",
  },
  de: {
    macs: ["de", "de-DE", "de-AT", "de-CH"],
    notes: ["0 Notizen", "1 Notiz", "2 Notizen", "21 Notizen", "1000000 Notizen"],
    untitled: "Ohne Titel",
    journal: "Tagebuch",
    name: "Deutsch",
    automatic: "Automatisch",
    shift: "Umschalt",
  },
};

describe.each(Object.entries(LANGUAGES))("le catalogue %s", (language, expected) => {
  it("est une langue du catalogue, reconnue pour son code et pour toute variante de sa langue", () => {
    expect(supportedLanguages()).toContain(language);
    for (const tag of expected.macs)
      expect(automaticLanguage([tag, "ja"], supportedLanguages())).toBe(language);
  });

  it("applique les pluriels de la langue, y compris pour un million", () => {
    setLanguage(language);
    expect(currentLanguage()).toBe(language);
    expect(
      [0, 1, 2, 21, 1000000].map((nombre) => t("etiquettes-nombre-notes", { nombre })),
    ).toEqual(expected.notes);
  });

  it("écrit les noms par défaut, le nom de la langue et la touche Maj comme le prévoit la spécification", () => {
    setLanguage(language);
    expect(t("fichiers-sans-titre")).toBe(expected.untitled);
    expect(t("fichiers-journal")).toBe(expected.journal);
    expect(t(`reglages-langue-${nameKey(language)}`)).toBe(expected.name);
    expect(t("commun-automatique")).toBe(expected.automatic);
    expect(t("commun-touche-maj")).toBe(expected.shift);
  });
});

function nameKey(language: string): string {
  return { "pt-BR": "portugues-do-brasil", it: "italiano", es: "espanol", de: "deutsch" }[
    language
  ] as string;
}

describe("la langue automatique d'un Mac dans une langue que le catalogue ne parle pas", () => {
  it("donne l'anglais", () => {
    expect(automaticLanguage(["ja-JP", "ko"], supportedLanguages())).toBe("en");
  });
});
