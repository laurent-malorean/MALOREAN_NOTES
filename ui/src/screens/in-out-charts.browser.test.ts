// Les deux graphiques de l'IN/OUT (spécification `doc/specs/in-out.md` § 9.1) : barres des parts, barres des points ;
// chaque point et chaque barre ont leur bulle d'aide ; un mois futur est grisé ; un mois vide n'a aucune barre.
import { describe, expect, it } from "vitest";
import { month, tally } from "../../test-support/in-out-fixture";
import { barChart, charts, shareChart } from "./in-out-charts";
import "../theme.css";
import "../style.css";
import "./in-out.css";

const MONTHS = [month(1, tally(1, 3)), month(2, null), month(3, tally(2, 2)), month(4, null, true)];

describe("les graphiques de l'IN/OUT", () => {
  it("les parts : une barre par mois compté, IN en bas et OUT au-dessus, avec le nom du mois et ses deux parts", () => {
    const svg = shareChart(MONTHS);
    const parts = [...svg.querySelectorAll(".in-out-chart-bar")];
    expect(parts.map((part) => part.getAttribute("class"))).toEqual([
      "in-out-chart-bar in in-out-mark",
      "in-out-chart-bar out in-out-mark",
      "in-out-chart-bar in in-out-mark",
      "in-out-chart-bar out in-out-mark",
    ]);
    expect(parts[0]?.getAttribute("title")).toBe("janvier 2026 : 25 % IN, 75 % OUT");
    expect(parts[1]?.getAttribute("title")).toBe("janvier 2026 : 25 % IN, 75 % OUT");
    expect(svg.querySelectorAll(".in-out-future")).toHaveLength(1);
  });

  it("une barre des parts est pleine : de la ligne du 0 à celle des 100 %, chaque partie à sa part", () => {
    const plot = shareChart([month(1, tally(3, 10))]);
    plot.style.width = "600px";
    document.body.replaceChildren(plot);
    const [zero, , full] = [...plot.querySelectorAll(".in-out-grid")].map((line) =>
      line.getBoundingClientRect(),
    ) as [DOMRect, DOMRect, DOMRect];
    const [low, high] = [...plot.querySelectorAll(".in-out-chart-bar")].map((bar) =>
      bar.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    expect(low.bottom).toBeCloseTo(zero.top, 0);
    expect(high.top).toBeCloseTo(full.top, 0);
    expect(high.bottom).toBeCloseTo(low.top, 0);
    expect(low.height / (low.height + high.height)).toBeCloseTo(0.23, 2);
  });

  it("les barres : une par sorte qui a des points, avec sa bulle", () => {
    const svg = barChart(MONTHS);
    const marks = [...svg.querySelectorAll(".in-out-chart-bar")];
    expect(marks).toHaveLength(4);
    expect(marks[1]?.getAttribute("title")).toBe("janvier 2026 : 3 pts OUT");
  });

  it("chaque barre part de 0 : son pied est sur la ligne du 0, sa hauteur suit ses points", () => {
    const plot = barChart([month(1, tally(10, 5))]);
    plot.style.width = "600px";
    document.body.replaceChildren(plot);
    const zero = [...plot.querySelectorAll(".in-out-grid")].map((line) =>
      line.getBoundingClientRect(),
    )[0] as DOMRect;
    const [high, low] = [...plot.querySelectorAll(".in-out-chart-bar")].map((bar) =>
      bar.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    expect(high.bottom).toBeCloseTo(zero.top, 0);
    expect(low.bottom).toBeCloseTo(zero.top, 0);
    expect(high.height).toBeCloseTo(low.height * 2, 0);
  });

  it("chaque graphique a son titre et sa légende", () => {
    const both = charts(MONTHS);
    const titles = [...both.querySelectorAll("figcaption")].map((one) => one.textContent);
    expect(titles).toHaveLength(2);
    const legends = [...both.querySelectorAll(".in-out-legend")].map((one) => one.textContent);
    expect(legends[0]).toContain("% IN");
    expect(legends[0]).toContain("aucune barre");
    expect(legends[1]).toContain("aucune barre");
  });
});
