// Le moteur de la fenêtre de l'application (WebKit) écrit les dates, les nombres et l'ordre alphabétique en français
// exactement comme les textes écrits en dur avant la fiche 0120.
import { describe, expect, it } from "vitest";
import {
  compareText,
  dateText,
  dayOfMonthText,
  longDateText,
  monthName,
  numberText,
  weekdayName,
} from "./dates";

describe("WebKit écrit le français comme avant", () => {
  it("les mois, en toutes lettres et abrégés", () => {
    expect(Array.from({ length: 12 }, (_, i) => monthName(i + 1))).toEqual([
      ...["janvier", "février", "mars", "avril", "mai", "juin"],
      ...["juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    ]);
    expect(Array.from({ length: 12 }, (_, i) => monthName(i + 1, "short"))).toEqual([
      ...["janv.", "févr.", "mars", "avr.", "mai", "juin"],
      ...["juil.", "août", "sept.", "oct.", "nov.", "déc."],
    ]);
  });

  it("les jours de la semaine, en toutes lettres et par leur initiale", () => {
    expect(Array.from({ length: 7 }, (_, i) => weekdayName(i))).toEqual([
      ...["lundi", "mardi", "mercredi", "jeudi"],
      ...["vendredi", "samedi", "dimanche"],
    ]);
    expect(Array.from({ length: 7 }, (_, i) => weekdayName(i, "narrow")).join("")).toBe("LMMJVSD");
  });

  it("le jour du mois, la date en toutes lettres, la date courte et le nombre", () => {
    expect(dayOfMonthText(1)).toBe("1er");
    expect(dayOfMonthText(21)).toBe("21");
    expect(
      longDateText(Date.UTC(2026, 10, 1), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    ).toBe("dimanche 1er novembre 2026");
    expect(dateText(new Date(2026, 10, 5, 9, 7), { dateStyle: "short", timeStyle: "short" })).toBe(
      new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(
        new Date(2026, 10, 5, 9, 7),
      ),
    );
    expect(numberText(1234567.5)).toBe(new Intl.NumberFormat("fr-FR").format(1234567.5));
    expect(numberText(1234567.5)).toBe("1 234 567,5");
  });

  it("l'ordre alphabétique est celui de localeCompare en français", () => {
    const words = ["zèbre", "Écureuil", "ecureuil", "abeille", "Zèbre", "été", "ete"];
    expect([...words].sort(compareText)).toEqual(
      [...words].sort((a, b) => a.localeCompare(b, "fr")),
    );
  });
});
