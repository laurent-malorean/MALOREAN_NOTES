// Les deux graphiques de l'IN/OUT (spécification `doc/specs/in-out.md` § 7.3 et § 9.1) : les barres des % IN et % OUT
// (une barre pleine par mois, IN en bas, OUT au-dessus) et les barres des points IN et OUT, mois par mois. Un mois sans
// IN ni OUT n'a aucune barre ; un mois de l'année en cours pas encore arrivé est grisé. Au survol d'une barre, la bulle
// d'aide donne le mois et la valeur.
import type { InOutMonthItem } from "../bridge";
import { t } from "../i18n";
import { monthName } from "../i18n/dates";
import { h } from "../components/base/element";
import { type Bar, barsMax, bars, CHART, monthX, shareBars, valueY } from "../state/in-out";

const SVG = "http://www.w3.org/2000/svg";

function svgElement<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Readonly<Record<string, string | number>>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** Le nom d'un mois du graphique, avec son année : « octobre 2026 ». */
const monthTitle = (month: InOutMonthItem) =>
  t("commun-mois-annee", { mois: monthName(month.month), annee: String(month.year) });

/** La bulle d'aide d'une barre : le mois et la valeur (la bulle de l'application lit `title`). */
function withHelp(element: SVGElement, month: InOutMonthItem, value: string): SVGElement {
  element.setAttribute("title", t("in-out-bulle", { mois: monthTitle(month), valeur: value }));
  element.classList.add("in-out-mark");
  return element;
}

/** Une étiquette d'axe, en HTML au-dessus du dessin étiré : `x` et `y` en unités de la `viewBox`. */
function label(text: string, x: number, y: number, className: string): HTMLElement {
  const element = h("span", `in-out-axis ${className}`, text);
  element.style.left = `${(x * 100) / CHART.width}%`;
  element.style.top = `${(y * 100) / CHART.height}%`;
  return element;
}

/** Le fond et les axes : les mois futurs grisés, le nom de chaque mois, trois lignes de repère. */
function axes(plot: Plot, months: readonly InOutMonthItem[], max: number, unit: string) {
  const { svg } = plot;
  const step = (CHART.width - CHART.left - CHART.right) / months.length;
  months.forEach((month, index) => {
    if (month.future) {
      const height = CHART.height - CHART.top - CHART.bottom;
      const x = CHART.left + step * index;
      svg.append(
        svgElement("rect", { x, y: CHART.top, width: step, height, class: "in-out-future" }),
      );
    }
    const first = index === 0 || month.month === 1;
    const name = `${monthName(month.month, "short")}${first ? ` ${String(month.year).slice(2)}` : ""}`;
    plot.element.append(label(name, monthX(months.length, index), CHART.height - 10, "month"));
  });
  for (const share of [0, 0.5, 1]) {
    const y = valueY(max * share, max);
    svg.append(
      svgElement("line", {
        x1: CHART.left,
        x2: CHART.width - CHART.right,
        y1: y,
        y2: y,
        class: "in-out-grid",
      }),
    );
    plot.element.append(label(`${Math.round(max * share)}${unit}`, CHART.left - 4, y, "value"));
  }
}

/** Un graphique : le dessin, étiré à la largeur du cadre, et ses étiquettes en HTML, qui ne s'étirent pas. */
interface Plot {
  readonly element: HTMLElement;
  readonly svg: SVGSVGElement;
}

function surface(): Plot {
  const svg = svgElement("svg", {
    viewBox: `0 0 ${CHART.width} ${CHART.height}`,
    preserveAspectRatio: "none",
    class: "in-out-chart-surface",
    "aria-hidden": "true",
  });
  const element = h("div", "in-out-plot");
  element.append(svg);
  return { element, svg };
}

/** Dessine les barres d'un graphique, chacune avec sa bulle d'aide : `help` donne sa valeur. */
function drawBars(
  svg: SVGSVGElement,
  months: readonly InOutMonthItem[],
  drawn: readonly Bar[],
  help: (bar: Bar) => string,
) {
  for (const bar of drawn) {
    const rect = svgElement("rect", {
      ...{ x: bar.x, y: bar.y, width: bar.width, height: bar.height },
      rx: 2,
      class: `in-out-chart-bar ${bar.kind}`,
    });
    svg.append(withHelp(rect, months[bar.index] as InOutMonthItem, help(bar)));
  }
}

/** Les barres des % IN et % OUT, mois par mois : chaque partie porte le nom du mois et ses deux parts. */
export function shareChart(months: readonly InOutMonthItem[]): HTMLElement {
  const plot = surface();
  axes(plot, months, 100, " %");
  drawBars(plot.svg, months, shareBars(months), (bar) => {
    const tally = months[bar.index]?.tally;
    return t("in-out-parts", {
      pourcentIn: tally?.percentIn ?? 0,
      pourcentOut: tally?.percentOut ?? 0,
    });
  });
  return plot.element;
}

/** Les barres des points IN et OUT, mois par mois. */
export function barChart(months: readonly InOutMonthItem[]): HTMLElement {
  const plot = surface();
  axes(plot, months, barsMax(months), "");
  drawBars(plot.svg, months, bars(months), (bar) => {
    const kind = t(bar.kind === "in" ? "commun-type-in" : "commun-type-out");
    return `${t("in-out-points", { nombre: bar.value })} ${kind}`;
  });
  return plot.element;
}

/** Une légende : une pastille et un nom par série, puis ce que dit un mois vide. */
function legend(kind: "shares" | "points"): HTMLElement {
  const element = h("div", "in-out-legend");
  const entries =
    kind === "shares"
      ? [
          ["in", t("in-out-legende-in")],
          ["out", t("in-out-legende-out")],
        ]
      : [
          ["in", t("in-out-points-in")],
          ["out", t("in-out-points-out")],
        ];
  for (const [series, name] of entries) {
    const entry = h("span", "in-out-legend-entry");
    entry.append(h("i", `in-out-swatch ${series}`), name as string);
    element.append(entry);
  }
  element.append(h("span", "", t("in-out-barres-vide")));
  return element;
}

/** Les deux graphiques, chacun dans son cadre avec son titre et sa légende. */
export function charts(months: readonly InOutMonthItem[]): HTMLElement {
  const both = h("div", "in-out-charts");
  const frame = (title: string, kind: "shares" | "points", chart: HTMLElement) => {
    const element = h("figure", "in-out-chart");
    const caption = h("figcaption", "in-out-chart-title", title);
    element.append(caption, legend(kind), chart);
    return element;
  };
  both.append(
    frame(t("in-out-parts-titre"), "shares", shareChart(months)),
    frame(t("in-out-barres-titre"), "points", barChart(months)),
  );
  return both;
}
