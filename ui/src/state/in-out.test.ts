import { describe, expect, it } from "vitest";
import { inOrOut, month, tally } from "../../test-support/in-out-fixture";
import sharedYears from "../../test-support/in-out-years.json";
import {
  type Bar,
  bars,
  barsMax,
  CHART,
  CURRENT_YEAR,
  listedMonths,
  loadPeriod,
  monthKept,
  monthsOffered,
  monthX,
  OLDEST_YEAR,
  periodItem,
  periodOfText,
  periodText,
  ROLLING_MONTHS,
  savePeriod,
  shareBars,
  SIZES,
  valueY,
  yearsOffered,
} from "./in-out";

const memory = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
const refusing = {
  getItem: () => {
    throw new Error("refusé");
  },
  setItem: () => {
    throw new Error("refusé");
  },
  removeItem: () => undefined,
};

/** Les années du corpus partagé avec Rust : [année donnée, année déjà portée ou null, acceptée]. */
const yearCases = sharedYears.cases as [number, number | null, boolean][];

describe("la période de l'IN/OUT", () => {
  it("propose 3, 6 et 12 mois glissants, et les tailles dans l'ordre de l'écran", () => {
    expect(ROLLING_MONTHS).toEqual([3, 6, 12]);
    expect(SIZES).toEqual(["small", "medium", "large"]);
  });

  it("l'année en cours ne demande aucune période : Rust la choisit", () => {
    expect(periodItem(CURRENT_YEAR)).toBeNull();
    expect(periodItem({ kind: "year", year: 2025 })).toEqual({ kind: "year", year: 2025 });
    expect(periodItem({ kind: "rolling", months: 6 })).toEqual({ kind: "rolling", months: 6 });
  });

  it("se garde en texte et se relit", () => {
    expect(periodText(CURRENT_YEAR)).toBe("year");
    expect(periodText({ kind: "year", year: 2025 })).toBe("year:2025");
    expect(periodText({ kind: "rolling", months: 3 })).toBe("rolling:3");
    expect(periodOfText("year:2025")).toEqual({ kind: "year", year: 2025 });
    expect(periodOfText("rolling:12")).toEqual({ kind: "rolling", months: 12 });
    expect(periodOfText("year")).toEqual(CURRENT_YEAR);
  });

  it("un texte illisible redonne l'année en cours", () => {
    for (const text of [null, "", "rolling:4", "year:25", "year:20255", "mois:3", "rolling:"]) {
      expect(periodOfText(text)).toEqual(CURRENT_YEAR);
    }
  });

  it("le dernier choix revient à l'ouverture suivante", () => {
    const storage = memory();
    expect(loadPeriod(storage)).toEqual(CURRENT_YEAR);
    savePeriod(storage, { kind: "rolling", months: 6 });
    expect(storage.kept.get("malorean.in-out-period")).toBe("rolling:6");
    expect(loadPeriod(storage)).toEqual({ kind: "rolling", months: 6 });
  });

  it("un stockage refusé ne casse rien : l'année en cours", () => {
    expect(loadPeriod(refusing)).toEqual(CURRENT_YEAR);
    expect(() => savePeriod(refusing, CURRENT_YEAR)).not.toThrow();
  });
});

describe("la liste de l'IN/OUT", () => {
  const months = [month(1, tally(0, 3)), month(2, null), month(3, tally(1, 3))];
  const entries = [
    inOrOut({ title: "Signé" }),
    inOrOut({ title: "Retard", kind: "out", points: 3 }),
    inOrOut({ title: "Panne", kind: "out", month: 1, points: 3 }),
    inOrOut({ title: "Autre année", year: 2025, month: 3 }),
  ];

  it("groupe par mois, du plus récent au plus ancien, sans mois vide", () => {
    const listed = listedMonths(months, entries, "all");
    expect(listed.map((one) => one.month.month)).toEqual([3, 1]);
    expect(listed[0]?.entries.map((one) => one.title)).toEqual(["Signé", "Retard"]);
    expect(listed[1]?.entries.map((one) => one.title)).toEqual(["Panne"]);
  });

  it("le filtre ne garde qu'une sorte, et retire un mois qu'il vide ; les chiffres du mois restent entiers", () => {
    const ins = listedMonths(months, entries, "in");
    expect(ins.map((one) => one.month.month)).toEqual([3]);
    expect(ins[0]?.entries.map((one) => one.title)).toEqual(["Signé"]);
    expect(ins[0]?.month.tally?.pointsOut).toBe(3);
    expect(listedMonths(months, entries, "out").map((one) => one.month.month)).toEqual([3, 1]);
  });
});

describe("les mois et les années de la fenêtre", () => {
  it("aucun mois futur : l'année en cours s'arrête au mois courant, une année passée a ses douze mois", () => {
    expect(monthsOffered(2026, 2026, 3)).toEqual([1, 2, 3]);
    expect(monthsOffered(2025, 2026, 3)).toHaveLength(12);
    expect(monthsOffered(2027, 2026, 3)).toEqual([]);
  });

  it("propose les années que Rust accepte (corpus partagé avec Rust)", () => {
    for (const [year, kept, accepted] of yearCases)
      expect(
        yearsOffered(sharedYears.currentYear, kept).includes(year),
        JSON.stringify([year, kept]),
      ).toBe(accepted);
  });

  it("les années vont de l'année en cours à 1900, plus celle d'un IN ou d'un OUT plus ancien", () => {
    expect(OLDEST_YEAR).toBe(1900);
    const years = yearsOffered(2026);
    expect(years[0]).toBe(2026);
    expect(years.at(-1)).toBe(1900);
    expect(years).toHaveLength(127);
    expect(yearsOffered(2026, 1890).at(-1)).toBe(1890);
    expect(yearsOffered(2026, 2020).at(-1)).toBe(1900);
  });

  it("changer d'année garde le mois s'il reste permis, sinon prend le dernier permis", () => {
    expect(monthKept(5, [1, 2, 3, 4, 5, 6])).toBe(5);
    expect(monthKept(9, [1, 2, 3])).toBe(3);
    expect(monthKept(9, [])).toBe(1);
  });
});

describe("la géométrie des graphiques", () => {
  it("place les mois au milieu de leur part de largeur, et les valeurs de bas en haut", () => {
    expect(CHART).toEqual({ width: 600, height: 190, left: 34, right: 8, top: 10, bottom: 24 });
    expect(monthX(1, 0)).toBe(34 + 558 / 2);
    expect(monthX(2, 1)).toBe(34 + (558 * 1.5) / 2);
    expect(valueY(0, 100)).toBe(166);
    expect(valueY(100, 100)).toBe(10);
    expect(valueY(50, 100)).toBe(88);
  });

  it("une barre des parts par mois compté, pleine : IN en bas à sa part, OUT au-dessus", () => {
    const drawn = shareBars([
      month(1, tally(3, 10)),
      month(2, null),
      month(3, tally(0, 1)),
      month(4, tally(1, 1), true),
    ]);
    expect(drawn.map((bar) => [bar.index, bar.kind, bar.value])).toEqual([
      [0, "in", 23],
      [0, "out", 77],
      [2, "out", 100],
    ]);
    const [low, high, alone] = drawn as [Bar, Bar, Bar];
    expect([low.width, low.x, high.x]).toEqual([14, monthX(4, 0) - 7, monthX(4, 0) - 7]);
    expect([low.y, low.height]).toEqual([valueY(23, 100), 166 - valueY(23, 100)]);
    expect([high.y, high.height]).toEqual([10, valueY(23, 100) - 10]);
    expect([alone.y, alone.height]).toEqual([10, 156]);
  });

  it("les barres des parts ont la largeur des barres des points", () => {
    const many = Array.from({ length: 13 }, (_, index) => month(index + 1, tally(1, 0)));
    expect(shareBars(many)[0]?.width).toBe(bars(many)[0]?.width);
  });

  it("le haut de l'axe des barres est le plus grand nombre de points, pair, 2 au moins", () => {
    expect(barsMax([month(1, null)])).toBe(2);
    expect(barsMax([month(1, tally(1, 0))])).toBe(2);
    expect(barsMax([month(1, tally(3, 1)), month(2, tally(0, 7))])).toBe(8);
    expect(barsMax([month(1, tally(4, 1))])).toBe(4);
  });

  it("une barre par sorte qui a des points ; aucune pour un mois vide ou futur", () => {
    const drawn = bars([
      month(1, tally(2, 0)),
      month(2, null),
      month(3, tally(1, 2)),
      month(4, tally(1, 1), true),
    ]);
    expect(drawn.map((bar) => [bar.index, bar.kind, bar.value])).toEqual([
      [0, "in", 2],
      [2, "in", 1],
      [2, "out", 2],
    ]);
    const [first, , last] = drawn;
    expect(first?.width).toBe(14);
    expect(first?.x).toBe(monthX(4, 0) - 15);
    expect(last?.x).toBe(monthX(4, 2) + 1);
    expect(first?.y).toBe(valueY(2, 2));
    expect(first?.height).toBe(166 - valueY(2, 2));
  });

  it("des barres étroites quand les mois sont nombreux", () => {
    const many = Array.from({ length: 13 }, (_, index) => month(index + 1, tally(1, 0)));
    expect(bars(many)[0]?.width).toBeCloseTo((558 / 13) * 0.32);
  });
});
