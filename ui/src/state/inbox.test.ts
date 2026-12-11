import { afterEach, describe, expect, it } from "vitest";
import { imageItem, NOW, pdfItem, textItem, webItem } from "../../test-support/inbox-fixture";
import { setLanguage } from "../i18n";
import {
  addedDate,
  addedText,
  cardText,
  fileOrigin,
  isCurrentWeek,
  isoWeekOf,
  itemName,
  mondayOf,
  plainLine,
  weekDatesText,
} from "./inbox";

afterEach(() => setLanguage("fr"));

const spaces = (text: string) => text.replace(/\s/g, " ");

describe("semaines ISO 8601", () => {
  it("l'année d'une semaine est celle de son jeudi", () => {
    expect(isoWeekOf(new Date(2026, 11, 10))).toEqual({ year: 2026, number: 50 });
    expect(isoWeekOf(new Date(2026, 11, 13))).toEqual({ year: 2026, number: 50 });
    expect(isoWeekOf(new Date(2026, 11, 14))).toEqual({ year: 2026, number: 51 });
    expect(isoWeekOf(new Date(2025, 11, 29))).toEqual({ year: 2026, number: 1 });
    expect(isoWeekOf(new Date(2027, 0, 1))).toEqual({ year: 2026, number: 53 });
    expect(isoWeekOf(new Date(2026, 0, 4))).toEqual({ year: 2026, number: 1 });
    expect(isoWeekOf(new Date(2026, 0, 5))).toEqual({ year: 2026, number: 2 });
  });

  it("le lundi d'une semaine, et ses jours du lundi au dimanche", () => {
    expect(new Date(mondayOf({ year: 2026, number: 50 })).toISOString()).toBe(
      "2026-12-07T00:00:00.000Z",
    );
    expect(new Date(mondayOf({ year: 2026, number: 1 })).toISOString()).toBe(
      "2025-12-29T00:00:00.000Z",
    );
    expect(new Date(mondayOf({ year: 2021, number: 1 })).toISOString()).toBe(
      "2021-01-04T00:00:00.000Z",
    );
    expect(spaces(weekDatesText({ year: 2026, number: 50 }))).toBe("7–13 décembre");
    expect(spaces(weekDatesText({ year: 2026, number: 49 }))).toBe("30 novembre – 6 décembre");
  });

  it("la semaine en cours est celle du jour", () => {
    expect(isCurrentWeek({ year: 2026, number: 50 }, NOW)).toBe(true);
    expect(isCurrentWeek({ year: 2026, number: 49 }, NOW)).toBe(false);
    expect(isCurrentWeek({ year: 2025, number: 50 }, NOW)).toBe(false);
  });
});

describe("moment d'ajout", () => {
  it("se lit en heure locale ; illisible, il reste tel quel", () => {
    expect(addedDate("2026-12-10T18:30")).toEqual(new Date(2026, 11, 10, 18, 30));
    expect(addedDate("hier")).toBeNull();
    expect(addedText("hier", NOW)).toBe("hier");
  });

  it("aujourd'hui, hier, un autre jour de l'année, une autre année", () => {
    expect(addedText("2026-12-10T09:42", NOW)).toBe("aujourd'hui, 09:42");
    expect(addedText("2026-12-09T21:05", NOW)).toBe("hier, 21:05");
    expect(spaces(addedText("2026-12-08T18:30", NOW))).toBe("mardi 8 déc., 18:30");
    expect(spaces(addedText("2025-12-22T10:03", NOW))).toBe("lundi 22 déc. 2025, 10:03");
    expect(addedText("2025-12-10T09:42", NOW)).not.toContain("aujourd'hui");
    expect(addedText("2026-11-10T09:42", NOW)).not.toContain("aujourd'hui");
    expect(addedText("2026-12-11T09:42", NOW)).not.toContain("aujourd'hui");
  });
});

describe("carte d'un élément", () => {
  it("une ligne de Markdown perd ses marques de titre, de liste et de citation", () => {
    expect(plainLine("## Titre")).toBe("Titre");
    expect(plainLine("- [ ] à faire")).toBe("à faire");
    expect(plainLine("* point")).toBe("point");
    expect(plainLine("12. douze")).toBe("douze");
    expect(plainLine("> cité")).toBe("cité");
    expect(plainLine("#étiquette")).toBe("#étiquette");
  });

  it("un texte : la première ligne en titre, les suivantes dessous", () => {
    expect(cardText(textItem())).toEqual({
      title: "Idée : trier par couleur",
      lines: ["Pouvoir trier la liste.", "garder l'ordre"],
      address: null,
      unavailable: false,
    });
    expect(cardText(textItem({ preview: [] })).title).toBe("");
  });

  it("une adresse web lue : titre, résumé et site ; sans site, l'adresse ; sans page lue, l'adresse seule", () => {
    expect(cardText(webItem())).toEqual({
      title: "Local-first software",
      lines: ["Cloud apps like Google Docs are popular."],
      address: "inkandswitch.com",
      unavailable: false,
    });
    expect(cardText(webItem({ site: null, summary: null }))).toMatchObject({
      lines: [],
      address: "https://www.inkandswitch.com/local-first/",
    });
    expect(cardText(webItem({ title: null }))).toEqual({
      title: "",
      lines: [],
      address: "https://www.inkandswitch.com/local-first/",
      unavailable: true,
    });
    expect(cardText(webItem({ title: null, address: null })).address).toBe("");
  });

  it("une image ou un PDF : le nom du fichier", () => {
    expect(cardText(imageItem()).title).toBe("capture.png");
    expect(cardText(pdfItem()).title).toBe("facture.pdf");
    expect(cardText(pdfItem({ fileName: null })).title).toBe("");
  });

  it("le nom d'un élément dans un message", () => {
    expect(itemName(textItem())).toBe("Idée : trier par couleur");
    expect(itemName(webItem({ title: null }))).toBe("https://www.inkandswitch.com/local-first/");
    expect(itemName(pdfItem())).toBe("facture.pdf");
    expect(itemName(imageItem({ fileName: null }))).toBe("inbox/2026-12-08-1830.md");
  });
});

describe("fichier collé ou glissé", () => {
  const file = (name: string, type: string) => new File(["x"], name, { type });
  it("glissé, il part par son nom", () => {
    expect(fileOrigin(file("image.png", "image/png"), false)).toEqual({
      kind: "dropped",
      fileName: "image.png",
    });
  });
  it("collé : une capture sans vrai nom part par son type, un fichier nommé garde son nom", () => {
    expect(fileOrigin(file("image.png", "image/png"), true)).toEqual({
      kind: "pasted",
      mediaType: "image/png",
    });
    expect(fileOrigin(file("", "image/tiff"), true)).toEqual({
      kind: "pasted",
      mediaType: "image/tiff",
    });
    expect(fileOrigin(file("facture.pdf", "application/pdf"), true)).toEqual({
      kind: "dropped",
      fileName: "facture.pdf",
    });
    expect(fileOrigin(file("image.png", ""), true)).toEqual({
      kind: "dropped",
      fileName: "image.png",
    });
  });
});
