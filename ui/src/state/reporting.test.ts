import { describe, expect, it } from "vitest";
import { defaultReporting } from "../../test-support/reporting-fixture";
import {
  daysFrom,
  isOnlyActiveDay,
  weekdayName,
  weekdayNames,
  WEEKDAYS,
  withDay,
} from "./reporting";

describe("réglages du reporting", () => {
  it("ont pour défaut agenda52, le lundi et du lundi au vendredi", () => {
    expect(defaultReporting()).toEqual({
      folder: "agenda52",
      weekStart: "monday",
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    });
  });

  it("disent les sept jours, du lundi au dimanche", () => {
    expect(WEEKDAYS).toHaveLength(7);
    expect(weekdayNames()).toEqual([
      "Lundi",
      "Mardi",
      "Mercredi",
      "Jeudi",
      "Vendredi",
      "Samedi",
      "Dimanche",
    ]);
    expect(weekdayName("wednesday")).toBe("Mercredi");
    expect(weekdayName("sunday")).toBe("Dimanche");
  });

  it("présentent les jours à partir du premier jour de la semaine", () => {
    expect(daysFrom("monday")).toEqual([...WEEKDAYS]);
    expect(daysFrom("wednesday")).toEqual([
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
      "monday",
      "tuesday",
    ]);
    expect(daysFrom("sunday")[0]).toBe("sunday");
    expect(daysFrom("sunday")[6]).toBe("saturday");
    expect(daysFrom("inconnu")).toEqual([...WEEKDAYS]);
  });

  it("changent l'état d'un jour en gardant les jours du lundi au dimanche", () => {
    const base = { ...defaultReporting(), activeDays: ["monday", "friday"] };
    expect(withDay(base, "saturday", true).activeDays).toEqual(["monday", "friday", "saturday"]);
    expect(withDay(base, "tuesday", true).activeDays).toEqual(["monday", "tuesday", "friday"]);
    expect(withDay(base, "friday", false).activeDays).toEqual(["monday"]);
    expect(withDay(base, "saturday", false)).toEqual(base);
  });

  it("gardent toujours un jour actif : le dernier jour coché ne se décoche pas", () => {
    const one = { ...defaultReporting(), activeDays: ["sunday"] };
    expect(isOnlyActiveDay(one, "sunday")).toBe(true);
    expect(isOnlyActiveDay(one, "monday")).toBe(false);
    expect(isOnlyActiveDay(defaultReporting(), "monday")).toBe(false);
    expect(withDay(one, "sunday", false)).toBe(one);
    expect(withDay(one, "monday", true).activeDays).toEqual(["monday", "sunday"]);
  });

  it("ne touchent ni au dossier ni au premier jour en changeant un jour", () => {
    const base = { folder: "Suivi", weekStart: "sunday", activeDays: ["monday"] };
    expect(withDay(base, "tuesday", true)).toEqual({
      folder: "Suivi",
      weekStart: "sunday",
      activeDays: ["monday", "tuesday"],
    });
  });
});
