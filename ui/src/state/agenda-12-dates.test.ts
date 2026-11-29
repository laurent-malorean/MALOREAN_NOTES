// La date d'un événement de l'agenda 12 écrite avec le catalogue de chaque langue (spécification multilingue, § 4.2) : le
// jour du mois, l'ordre et les petits mots (« de », « al », le point allemand) sont ceux de la langue.
import { afterEach, describe, expect, it } from "vitest";
import { eventItem } from "../../test-support/agenda-12-fixture";
import { setLanguage } from "../i18n";
import { summaryDate } from "./agenda-12";

afterEach(() => setLanguage("fr"));

const SINGLE = { month: 10, day: 5, year: 2026, end: null };
const RANGE = { month: 10, day: 5, year: 2026, end: { day: 11, month: 10 } };
const ACROSS = { month: 1, day: 30, year: 2027, end: { day: 2, month: 2 } };
const MONTH = { month: 10, day: null, year: 2026, end: null };
const FIRST = { month: 12, day: 1, year: null, end: null };

const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  // Un jour, une période dans le mois, une période sur deux mois, un mois seul, le premier jour sans année.
  fr: [
    "5 octobre 2026",
    "5 – 11 octobre 2026",
    "30 janvier – 2 février 2027",
    "octobre 2026",
    "1er décembre",
  ],
  "pt-BR": [
    "5 de outubro de 2026",
    "5 a 11 de outubro de 2026",
    "30 de janeiro a 2 de fevereiro de 2027",
    "outubro de 2026",
    "1º de dezembro",
  ],
  it: [
    "5 ottobre 2026",
    "5 – 11 ottobre 2026",
    "30 gennaio – 2 febbraio 2027",
    "ottobre 2026",
    "1º dicembre",
  ],
  es: [
    "5 de octubre de 2026",
    "5 al 11 de octubre de 2026",
    "30 de enero al 2 de febrero de 2027",
    "octubre de 2026",
    "1 de diciembre",
  ],
  de: [
    "5. Oktober 2026",
    "5.–11. Oktober 2026",
    "30. Januar – 2. Februar 2027",
    "Oktober 2026",
    "1. Dezember",
  ],
};

describe.each(Object.entries(EXPECTED))("la date d'un événement en %s", (language, expected) => {
  it("se lit comme la langue l'écrit", () => {
    setLanguage(language);
    const dates = [SINGLE, RANGE, ACROSS, MONTH, FIRST].map((when) => summaryDate(eventItem(when)));
    expect(dates).toEqual(expected);
  });
});
