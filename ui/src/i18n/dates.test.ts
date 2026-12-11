import { afterEach, describe, expect, it } from "vitest";
import {
  compareText,
  dateRangeText,
  dateText,
  dayOfMonthText,
  longDateText,
  lowerCase,
  momentText,
  monthName,
  numberText,
  percentText,
  relativeDateText,
  upperFirst,
  weekdayName,
} from "./dates";
import { setLanguage, useCatalog } from "./index";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

describe("les mois et les jours en français, comme avant", () => {
  it("les mois en toutes lettres", () => {
    expect(Array.from({ length: 12 }, (_, i) => monthName(i + 1))).toEqual([
      ...["janvier", "février", "mars", "avril", "mai", "juin"],
      ...["juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    ]);
  });

  it("les mois abrégés", () => {
    expect(Array.from({ length: 12 }, (_, i) => monthName(i + 1, "short"))).toEqual([
      ...["janv.", "févr.", "mars", "avr.", "mai", "juin"],
      ...["juil.", "août", "sept.", "oct.", "nov.", "déc."],
    ]);
  });

  it("les jours de la semaine, du lundi au dimanche, en toutes lettres et par leur initiale", () => {
    expect(Array.from({ length: 7 }, (_, i) => weekdayName(i))).toEqual([
      ...["lundi", "mardi", "mercredi", "jeudi"],
      ...["vendredi", "samedi", "dimanche"],
    ]);
    expect(Array.from({ length: 7 }, (_, i) => weekdayName(i, "narrow")).join("")).toBe("LMMJVSD");
  });

  it("le jour du mois : « 1er » le premier seulement", () => {
    expect([1, 2, 11, 21, 31].map(dayOfMonthText)).toEqual(["1er", "2", "11", "21", "31"]);
  });

  it("la date en toutes lettres, avec « 1er »", () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    };
    expect(longDateText(Date.UTC(2026, 10, 25), options)).toBe("mercredi 25 novembre 2026");
    expect(longDateText(Date.UTC(2026, 10, 1), options)).toBe("dimanche 1er novembre 2026");
  });

  it("une date courte avec l'heure", () => {
    expect(dateText(new Date(2026, 10, 5, 9, 7), { dateStyle: "short", timeStyle: "short" })).toBe(
      "05/11/2026 09:07",
    );
  });

  it("un moment gardé par Rust, dans la langue : comme Rust l'écrivait en français", () => {
    expect(momentText("2026-11-18 14h30")).toBe("18 novembre 2026 à 14:30");
    expect(momentText("2026-11-01 09h05")).toBe("1er novembre 2026 à 09:05");
    expect(momentText("2026-11-18 14h30 (2)")).toBe("18 novembre 2026 à 14:30 (2)");
    expect(momentText("pas un moment")).toBe("pas un moment");
  });

  it("un nombre avec les séparateurs français", () => {
    // Espace fine insécable (U+202F) entre les milliers, comme l'ancien `Intl.NumberFormat("fr-FR")`.
    expect(numberText(1234567.5)).toBe("1\u202f234\u202f567,5");
    expect(numberText(1234567.5)).toBe(new Intl.NumberFormat("fr-FR").format(1234567.5));
    expect(numberText(12)).toBe("12");
  });

  it("une échelle en pourcentage entier, l'espace avant « % » insécable en français", () => {
    // La forme de l'espace (U+00A0 ou U+202F) dépend du moteur ; elle est insécable (« _ » ici).
    const shown = (scale: number) => percentText(scale).replace(/\s/g, "_");
    expect(shown(1)).toBe("100_%");
    expect(shown(1.25)).toBe("125_%");
    expect(shown(0.204)).toBe("20_%");
    expect(shown(0.206)).toBe("21_%");
    expect(shown(4)).toBe("400_%");
    expect(percentText(1)).not.toContain(" ");
    setLanguage("en");
    expect(percentText(1.5)).toBe("150%");
  });

  it("l'ordre alphabétique compte les accents comme le français", () => {
    expect(["b", "é", "e", "a", "Z"].sort(compareText)).toEqual(["a", "b", "e", "é", "Z"]);
  });

  it("la majuscule et la minuscule de la langue", () => {
    expect(upperFirst("février")).toBe("Février");
    expect(upperFirst("")).toBe("");
    expect(lowerCase("Février")).toBe("février");
  });
});

describe("les dates suivent la langue de l'interface", () => {
  it("en anglais : mois, jours, nombres et ordre propres à l'anglais", () => {
    setLanguage("en");
    expect(monthName(11)).toBe("November");
    expect(monthName(11, "short")).toBe("Nov");
    expect(weekdayName(0)).toBe("Monday");
    expect(numberText(1234567.5)).toBe("1,234,567.5");
    expect(dateText(Date.UTC(2026, 10, 28), { dateStyle: "medium", timeZone: "UTC" })).toBe(
      "Nov 28, 2026",
    );
  });

  it("en portugais du Brésil", () => {
    setLanguage("pt-BR");
    expect(monthName(11)).toBe("novembro");
    expect(weekdayName(2)).toBe("quarta-feira");
    expect(numberText(1234567.5)).toBe("1.234.567,5");
  });

  it("en portugais du Brésil, « 1º » le premier jour seulement, comme le catalogue l'écrit", () => {
    setLanguage("pt-BR");
    expect([1, 2, 11, 21, 31].map(dayOfMonthText)).toEqual(["1º", "2", "11", "21", "31"]);
    expect(
      longDateText(Date.UTC(2026, 11, 1), { day: "numeric", month: "long", timeZone: "UTC" }),
    ).toBe("1º de dezembro");
    expect(
      longDateText(Date.UTC(2026, 11, 2), { day: "numeric", month: "long", timeZone: "UTC" }),
    ).toBe("2 de dezembro");
  });

  it("en italien, « 1º » le premier jour seulement, et la date à l'italienne", () => {
    setLanguage("it");
    expect(monthName(11)).toBe("novembre");
    expect(weekdayName(2)).toBe("mercoledì");
    expect(numberText(1234567.5)).toBe("1.234.567,5");
    // 11, 8 et 80 sont des ordinaux « many » pour Intl : seul le premier jour prend « º ».
    expect([1, 2, 8, 11, 21, 31].map(dayOfMonthText)).toEqual(["1º", "2", "8", "11", "21", "31"]);
    expect(
      longDateText(Date.UTC(2026, 11, 1), { day: "numeric", month: "long", timeZone: "UTC" }),
    ).toBe("1º dicembre");
    expect(
      longDateText(Date.UTC(2026, 11, 11), {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    ).toBe("11 dicembre 2026");
  });

  it("en espagnol, le jour sans ordinal et la date avec « de »", () => {
    setLanguage("es");
    expect(monthName(11)).toBe("noviembre");
    expect(weekdayName(2)).toBe("miércoles");
    expect(numberText(1234567.5)).toBe("1.234.567,5");
    expect([1, 2, 31].map(dayOfMonthText)).toEqual(["1", "2", "31"]);
    expect(
      longDateText(Date.UTC(2026, 11, 1), {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    ).toBe("1 de diciembre de 2026");
  });

  it("en allemand, le jour sans ordinal (le point vient d'Intl et des textes de date)", () => {
    setLanguage("de");
    expect(monthName(11)).toBe("November");
    expect(weekdayName(2)).toBe("Mittwoch");
    expect(numberText(1234567.5)).toBe("1.234.567,5");
    expect([1, 2, 31].map(dayOfMonthText)).toEqual(["1", "2", "31"]);
    expect(
      longDateText(Date.UTC(2026, 11, 1), {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    ).toBe("1. Dezember 2026");
  });

  it("le jour du mois suit l'ordinal du catalogue de la langue", () => {
    useCatalog({
      "/locales/fr/commun.ftl": `commun-jour-du-mois = { $categorie ->
    [one] { $jour }er
   *[other] { $jour }
  }`,
      "/locales/en/commun.ftl": `commun-jour-du-mois = { $categorie ->
    [one] { $jour }st
    [two] { $jour }nd
    [few] { $jour }rd
   *[other] { $jour }th
  }`,
    });
    setLanguage("en");
    expect([1, 2, 3, 4, 11, 21, 22].map(dayOfMonthText)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "21st",
      "22nd",
    ]);
    expect(
      longDateText(Date.UTC(2026, 10, 1), { month: "long", day: "numeric", timeZone: "UTC" }),
    ).toBe("November 1st");
  });

  it("un formateur est refait quand la langue change", () => {
    expect(monthName(1)).toBe("janvier");
    setLanguage("en");
    expect(monthName(1)).toBe("January");
    setLanguage("fr");
    expect(monthName(1)).toBe("janvier");
  });
});

describe("la date relative d'un résultat de recherche", () => {
  const now = new Date(2026, 10, 30, 15, 0, 0).getTime();
  // `Intl` écrit une espace insécable avant « min » : les attentes sont écrites avec des espaces simples.
  const spaced = (text: string) => text.replace(/\s/g, " ");
  const ago = (milliseconds: number) => spaced(relativeDateText(now - milliseconds, now));
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;

  it("dit « maintenant » sous la minute, puis les minutes, puis les heures du jour", () => {
    expect(ago(0)).toBe("maintenant");
    expect(ago(59_999)).toBe("maintenant");
    expect(ago(MINUTE)).toBe("il y a 1 min");
    expect(ago(2 * MINUTE)).toBe("il y a 2 min");
    expect(ago(59 * MINUTE + 59_000)).toBe("il y a 59 min");
    expect(ago(HOUR)).toBe("il y a 1 h");
    expect(ago(3 * HOUR + 30 * MINUTE)).toBe("il y a 3 h");
  });

  it("dit « hier » pour la veille, même à quelques heures d'écart, et pas pour avant-hier", () => {
    expect(relativeDateText(new Date(2026, 10, 29, 23, 0).getTime(), now)).toBe("hier");
    expect(relativeDateText(new Date(2026, 10, 29, 0, 0).getTime(), now)).toBe("hier");
    expect(spaced(relativeDateText(new Date(2026, 10, 28, 23, 59).getTime(), now))).toBe("28 nov.");
  });

  it("écrit le jour et le mois abrégés, avec l'année pour une autre année, jamais en ISO", () => {
    expect(spaced(relativeDateText(new Date(2026, 10, 24, 9, 0).getTime(), now))).toBe("24 nov.");
    expect(spaced(relativeDateText(new Date(2025, 10, 24, 9, 0).getTime(), now))).toBe(
      "24 nov. 2025",
    );
  });

  it("ne dit pas le futur : une date plus récente que maintenant est « maintenant »", () => {
    expect(relativeDateText(now + 5 * MINUTE, now)).toBe("maintenant");
  });

  it("suit la langue de l'interface", () => {
    setLanguage("en");
    expect(ago(2 * MINUTE)).toBe("2 min. ago");
    expect(relativeDateText(new Date(2026, 10, 29, 23, 0).getTime(), now)).toBe("yesterday");
    expect(relativeDateText(new Date(2026, 10, 24, 9, 0).getTime(), now)).toBe("Nov 24");
  });
});

describe("plage de deux dates", () => {
  it("s'écrit comme la langue l'écrit, d'un mois à l'autre aussi", () => {
    const options = { day: "numeric", month: "long", timeZone: "UTC" } as const;
    const range = (a: number, b: number) => dateRangeText(a, b, options).replace(/\s/g, " ");
    expect(range(Date.UTC(2026, 11, 7), Date.UTC(2026, 11, 13))).toBe("7–13 décembre");
    expect(range(Date.UTC(2026, 10, 30), Date.UTC(2026, 11, 6))).toBe("30 novembre – 6 décembre");
    setLanguage("en");
    expect(range(Date.UTC(2026, 11, 7), Date.UTC(2026, 11, 13))).toBe("December 7 – 13");
  });
});
