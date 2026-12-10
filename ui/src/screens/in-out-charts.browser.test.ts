// Les deux graphiques de l'IN/OUT (spécification `doc/specs/in-out.md` § 9.1) : courbe des parts, barres des points ;
// chaque point et chaque barre ont leur bulle d'aide ; un mois futur est grisé ; un mois vide n'a ni point ni barre.
import { describe, expect, it } from "vitest";
import { month, tally } from "../../test-support/in-out-fixture";
import { barChart, charts, lineChart } from "./in-out-charts";
import "../theme.css";
import "../style.css";

const MONTHS = [month(1, tally(1, 3)), month(2, null), month(3, tally(2, 2)), month(4, null, true)];

describe("les graphiques de l'IN/OUT", () => {
  it("la courbe a un point par mois compté et par part, avec sa bulle", () => {
    const svg = lineChart(MONTHS);
    const dots = [...svg.querySelectorAll(".in-out-dot")];
    expect(dots).toHaveLength(4);
    expect(dots[0]?.getAttribute("title")).toBe("janvier 2026 : 25 % IN");
    expect(svg.querySelectorAll(".in-out-future")).toHaveLength(1);
  });

  it("un morceau de courbe ne se trace qu'entre deux mois comptés qui se suivent", () => {
    expect(lineChart(MONTHS).querySelectorAll("polyline")).toHaveLength(0);
    const joined = lineChart([month(1, tally(1, 1)), month(2, tally(1, 3))]);
    expect(joined.querySelectorAll("polyline")).toHaveLength(2);
  });

  it("les barres : une par sorte qui a des points, avec sa bulle", () => {
    const svg = barChart(MONTHS);
    const marks = [...svg.querySelectorAll(".in-out-bar")];
    expect(marks).toHaveLength(4);
    expect(marks[1]?.getAttribute("title")).toBe("janvier 2026 : 3 pts OUT");
  });

  it("chaque graphique a son titre et sa légende", () => {
    const both = charts(MONTHS);
    const titles = [...both.querySelectorAll("figcaption")].map((one) => one.textContent);
    expect(titles).toHaveLength(2);
    const legends = [...both.querySelectorAll(".in-out-legend")].map((one) => one.textContent);
    expect(legends[0]).toContain("% IN");
    expect(legends[0]).toContain("aucun point");
    expect(legends[1]).toContain("aucune barre");
  });
});
