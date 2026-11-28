import { afterEach, describe, expect, it } from "vitest";
import type { Agenda12LineItem } from "../bridge";
import { lineParts } from "./agenda-12-line";
import "../theme.css";
import "../style.css";

// La ligne d'un événement tient sur UN rang, en colonnes fixes (date, pastille d'année, drapeau, ville, titre) :
// un élément absent laisse sa place, le titre commence au même endroit d'une ligne à l'autre.

afterEach(() => document.body.replaceChildren());

const base: Agenda12LineItem = {
  ...{ date: null, year: null, yearTone: null, flag: null, city: null },
  ...{ title: "Audit ISO", text: "" },
};
const full = (over: Partial<Agenda12LineItem> = {}): Agenda12LineItem => ({
  ...base,
  ...{ date: "10–13/02", year: 2027, yearTone: "next", flag: "🇵🇹", city: "Lisbonne" },
  ...{ title: "WebSubmit" },
  ...over,
});
/** Le jeu mixte : complet, sans date, sans pays, sans ville, sans année, titre seul. */
const MIXED: Agenda12LineItem[] = [
  full(),
  full({ date: null }),
  full({ flag: null }),
  full({ city: null }),
  full({ year: null, yearTone: null }),
  base,
];

/** Une liste de lignes dans une largeur donnée, comme la liste d'une case. */
function mount(lines: Agenda12LineItem[], width = 400, container = "agenda-events") {
  const list = document.createElement("ul");
  list.className = container;
  list.style.cssText = `width:${width}px;margin:0;padding:0;overflow:hidden`;
  for (const item of lines) {
    const line = document.createElement("button");
    line.className = "agenda-line";
    line.title = item.title;
    line.append(...lineParts(item));
    const row = document.createElement("li");
    row.className = "agenda-event";
    row.append(line);
    list.append(row);
  }
  document.body.append(list);
  return list;
}

const lines = (list: Element) => [...list.querySelectorAll<HTMLElement>(".agenda-line")];
const part = (line: Element, name: string) => line.querySelector<HTMLElement>(`.agenda-${name}`);
const left = (element: Element | null) =>
  Math.round((element as Element).getBoundingClientRect().left);
const lefts = (list: Element, name: string) =>
  lines(list)
    .filter((line) => part(line, name) !== null)
    .map((line) => left(part(line, name)));

describe("agenda 12 : la ligne d'un événement sur un seul rang", () => {
  it("chaque ligne n'a qu'un rang : date, pastille, drapeau, ville et titre sur la même hauteur", () => {
    const list = mount(MIXED);
    for (const line of lines(list)) {
      const title = part(line, "title") as HTMLElement;
      const lineHeight = Number.parseFloat(getComputedStyle(title).fontSize) * 1.5;
      expect(title.getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5);
      for (const name of ["date", "year", "flag", "city"]) {
        const element = part(line, name);
        if (element === null) continue;
        const middle = (e: Element) =>
          e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2;
        expect(Math.abs(middle(element) - middle(title))).toBeLessThan(lineHeight / 2);
      }
    }
  });

  it("toutes les lignes ont la même hauteur compacte : celle d'un élément de liste", () => {
    const heights = lines(mount(MIXED)).map((line) =>
      Math.round(line.getBoundingClientRect().height),
    );
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBeLessThanOrEqual(34);
    expect(heights[0]).toBeGreaterThanOrEqual(24);
  });

  it("de gauche à droite : date, pastille d'année, drapeau, ville, titre", () => {
    const [line] = lines(mount([full()])) as [HTMLElement];
    const order = ["day", "year", "flag", "city", "title"].map((name) => left(part(line, name)));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(5);
  });

  it("le titre commence au même endroit, qu'il manque la date, l'année, le pays, la ville ou tout", () => {
    const list = mount(MIXED);
    expect(new Set(lefts(list, "title")).size).toBe(1);
  });

  it("la date, la pastille, le drapeau et la ville ont chacun leur colonne, la même d'une ligne à l'autre", () => {
    const list = mount(MIXED);
    for (const name of ["day", "year", "flag", "city"]) {
      expect(new Set(lefts(list, name)).size, name).toBe(1);
    }
  });

  it("les colonnes sont les mêmes dans deux cases de même largeur", () => {
    const first = mount(MIXED);
    const second = mount([full(), full({ date: null })]);
    expect(left(part(lines(second)[0] as HTMLElement, "title"))).toBe(
      left(part(lines(first)[0] as HTMLElement, "title")),
    );
  });

  it("une colonne que personne n'utilise dans la case se réduit : le titre remonte, pour toutes les lignes", () => {
    const withAll = left(part(lines(mount([full()]))[0] as HTMLElement, "title"));
    const noCity = mount([full({ city: null, flag: null }), base]);
    const titles = new Set(lefts(noCity, "title"));
    expect(titles.size).toBe(1);
    expect([...titles][0]).toBeLessThan(withAll);
    const onlyTitles = mount([base, { ...base, title: "Renouveler" }]);
    expect(lefts(onlyTitles, "title")).toEqual([left(onlyTitles) + 8, left(onlyTitles) + 8]);
  });

  it("un long titre se coupe par une ellipse, sur un seul rang, sans déborder", () => {
    const list = mount(
      [full({ title: "Un titre extraordinairement long ".repeat(6) }), full()],
      360,
    );
    const [line] = lines(list) as [HTMLElement];
    const title = part(line, "title") as HTMLElement;
    expect(getComputedStyle(title).textOverflow).toBe("ellipsis");
    expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(
      list.getBoundingClientRect().right,
    );
    expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
    expect(title.getBoundingClientRect().height).toBeLessThan(
      Number.parseFloat(getComputedStyle(title).fontSize) * 1.8,
    );
  });

  it("une ville trop longue s'abrège par une ellipse, avant le titre", () => {
    const list = mount(
      [full({ city: "Saint-Jean-Pied-de-Port-en-Montagne", title: "Salon" })],
      360,
    );
    const city = part(lines(list)[0] as HTMLElement, "city") as HTMLElement;
    expect(getComputedStyle(city).textOverflow).toBe("ellipsis");
    expect(city.scrollWidth).toBeGreaterThan(city.clientWidth);
    const title = part(lines(list)[0] as HTMLElement, "title") as HTMLElement;
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
  });

  it("dans une case étroite, la ville s'abrège d'abord, puis le titre ; la date, la pastille et le drapeau restent entiers", () => {
    const list = mount([full({ city: "Lisbonne", title: "WebSubmit Europe" })], 230);
    const [line] = lines(list) as [HTMLElement];
    const city = part(line, "city") as HTMLElement;
    const title = part(line, "title") as HTMLElement;
    expect(city.scrollWidth).toBeGreaterThan(city.clientWidth);
    expect(title.clientWidth).toBeGreaterThan(0);
    for (const name of ["day", "year", "flag"]) {
      const element = part(line, name) as HTMLElement;
      expect(element.scrollWidth, name).toBeLessThanOrEqual(element.clientWidth + 1);
      expect(element.getBoundingClientRect().right, name).toBeLessThanOrEqual(left(city) + 1);
    }
    expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  });

  it("une date d'un mois à l'autre (« 30/01 → 02/02 ») n'est jamais coupée : la colonne s'élargit pour toute la case", () => {
    const list = mount([full({ date: "30/01 → 02/02" }), full()], 520);
    for (const line of lines(list)) {
      const day = part(line, "day") as HTMLElement;
      expect(day.scrollWidth).toBeLessThanOrEqual(day.clientWidth + 1);
    }
    expect(new Set(lefts(list, "year")).size).toBe(1);
  });

  it("le texte accessible reste celui d'avant : les « – » masqués à l'écran restent dans le texte", () => {
    const [line] = lines(mount([full()])) as [HTMLElement];
    expect(line.textContent).toBe("10–13/02 2027 – 🇵🇹 (Lisbonne) – WebSubmit");
    for (const separator of line.querySelectorAll<HTMLElement>(".agenda-sep"))
      expect(getComputedStyle(separator).display).toBe("none");
  });

  it("la date, la pastille et la ville sont plus discrètes que le titre", () => {
    const [line] = lines(mount([full()])) as [HTMLElement];
    const size = (name: string) =>
      Number.parseFloat(getComputedStyle(part(line, name) as Element).fontSize);
    expect(size("date")).toBeLessThan(size("title"));
    expect(size("city")).toBeLessThan(size("title"));
  });

  it("le survol teinte la ligne et le focus clavier la cerne, comme avant", () => {
    const [line] = lines(mount([full()])) as [HTMLElement];
    line.focus();
    expect(line.matches(":focus-visible")).toBe(true);
    expect(getComputedStyle(line).outlineStyle).not.toBe("none");
  });
});

describe("agenda 12 : la ligne dans les archives et la liste étroite", () => {
  it("dans les archives, les colonnes de chaque ligne sont alignées d'une archive à l'autre", () => {
    const list = mount(MIXED, 600, "agenda-archives");
    expect(new Set(lefts(list, "title")).size).toBe(1);
    expect(new Set(lefts(list, "year")).size).toBe(1);
  });

  it("dans la liste étroite, une ligne tient aussi sur un rang", () => {
    const list = mount(MIXED, 320, "agenda-month-events");
    expect(new Set(lefts(list, "title")).size).toBe(1);
    const heights = lines(list).map((line) => Math.round(line.getBoundingClientRect().height));
    expect(new Set(heights).size).toBe(1);
  });
});
