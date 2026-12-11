// L'écran de l'IN/OUT (spécification `doc/specs/in-out.md` § 9.1) : la bande (titre, choix de la période, « + IN » et
// « + OUT »), la période en clair, les chiffres, les deux graphiques, puis la liste des IN et des OUT groupée par mois,
// avec son filtre et l'encadré des fichiers illisibles ; ou l'état vide. Tout vient de ce que Rust a lu : l'écran ne
// calcule aucun chiffre.
import type { InOrOutItem, InOrOutKindItem, InOutItem, InOutTallyItem } from "../bridge";
import { t } from "../i18n";
import { monthName, upperFirst } from "../i18n/dates";
import { textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { formatIcon } from "../components/base/icon";
import { type ListFilter, listedMonths, type PeriodChoice, ROLLING_MONTHS } from "../state/in-out";
import { charts } from "./in-out-charts";
import { sizeName } from "./in-out-setting";
import "./in-out.css";

/** Ce que l'écran montre : l'IN/OUT lu, le choix de la période et le filtre de la liste. */
export interface InOutViewState {
  readonly item: InOutItem;
  readonly period: PeriodChoice;
  readonly filter: ListFilter;
}

/** Les gestes de l'écran. */
export interface InOutViewActions {
  choosePeriod(choice: PeriodChoice): void;
  chooseFilter(filter: ListFilter): void;
  add(kind: InOrOutKindItem): void;
  edit(entry: InOrOutItem): void;
  /** Ouvre un fichier illisible comme une note, pour le corriger. */
  openFile(path: string): void;
}

/** La raison d'un fichier illisible, telle que Rust la nomme. */
const REASONS: Readonly<Record<string, () => string>> = {
  title: () => t("in-out-raison-title"),
  size: () => t("in-out-raison-size"),
  month: () => t("in-out-raison-month"),
  year: () => t("in-out-raison-year"),
  future: () => t("in-out-raison-future"),
};

const kindName = (kind: InOrOutKindItem) => t(kind === "in" ? "commun-type-in" : "commun-type-out");
const points = (count: number) => t("in-out-points", { nombre: count });
const monthTitle = (year: number, month: number) =>
  t("commun-mois-annee", { mois: monthName(month), annee: String(year) });

/** Un bouton d'un groupe de boutons à choix (période, filtre), marqué quand il est le choix en vigueur. */
function choice(text: string, pressed: boolean, choose: () => void): HTMLButtonElement {
  const button = textButton(text, { className: "in-out-choice" });
  button.setAttribute("aria-pressed", String(pressed));
  button.addEventListener("click", choose);
  return button;
}

function group(label: string, className: string, ...items: HTMLElement[]): HTMLElement {
  const element = h("div", `in-out-choices ${className}`);
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", label);
  element.append(...items);
  return element;
}

/** « + IN » ou « + OUT », avec sa pastille et sa bulle d'aide. */
function addButton(kind: InOrOutKindItem, actions: InOutViewActions): HTMLButtonElement {
  const button = textButton(
    [
      h("i", `in-out-dot-mark ${kind}`),
      t(kind === "in" ? "in-out-ajouter-in" : "in-out-ajouter-out"),
    ],
    {
      className: `in-out-add tool ${kind}`,
      help: t(kind === "in" ? "in-out-ajouter-in-aide" : "in-out-ajouter-out-aide"),
    },
  );
  button.addEventListener("click", () => actions.add(kind));
  return button;
}

/** Le choix de la période : « Année » et la liste des années, puis 3, 6 et 12 mois. */
function periodChoice(state: InOutViewState, actions: InOutViewActions): HTMLElement {
  const { period, item } = state;
  const shownYear = period.kind === "year" ? (period.year ?? item.currentYear) : item.currentYear;
  const years = document.createElement("select");
  years.className = "in-out-years";
  years.setAttribute("aria-label", t("in-out-annee"));
  for (const year of item.years) years.add(new Option(String(year), String(year)));
  years.value = String(shownYear);
  const chosenYear = () => (Number(years.value) === item.currentYear ? null : Number(years.value));
  years.addEventListener("change", () =>
    actions.choosePeriod({ kind: "year", year: chosenYear() }),
  );
  const year = choice(t("in-out-annee"), period.kind === "year", () =>
    actions.choosePeriod({ kind: "year", year: chosenYear() }),
  );
  const rolling = ROLLING_MONTHS.map((months) =>
    choice(
      t("in-out-mois-glissants", { nombre: months }),
      period.kind === "rolling" && period.months === months,
      () => actions.choosePeriod({ kind: "rolling", months }),
    ),
  );
  return group(t("in-out-periode"), "in-out-period", year, years, ...rolling);
}

function band(state: InOutViewState, actions: InOutViewActions): HTMLElement {
  const element = h("header", "in-out-band");
  element.append(
    h("h2", "in-out-title", t("commun-type-in-out")),
    periodChoice(state, actions),
    h("span", "in-out-grow"),
    addButton("in", actions),
    addButton("out", actions),
  );
  return element;
}

/** La période en clair : « Janvier à décembre 2026 », ou le premier et le dernier mois glissants. */
function rangeText(state: InOutViewState): string {
  const { months } = state.item;
  const first = months[0];
  const last = months.at(-1);
  if (state.period.kind === "year" || first === undefined || last === undefined)
    return t("in-out-plage-annee", { annee: String(first?.year ?? state.item.currentYear) });
  return t("in-out-plage-mois", {
    debut: monthTitle(first.year, first.month),
    fin: monthTitle(last.year, last.month),
  });
}

/** La barre de l'équilibre : la part IN en bleu, la part OUT en orange. */
function balanceBar(tally: InOutTallyItem, className: string): HTMLElement {
  const bar = h("span", className);
  bar.setAttribute("aria-hidden", "true");
  for (const [kind, share] of [
    ["in", tally.percentIn],
    ["out", tally.percentOut],
  ] as const) {
    const part = h("span", `in-out-share ${kind}`);
    part.style.width = `${share ?? 0}%`;
    bar.append(part);
  }
  return bar;
}

function tile(kind: InOrOutKindItem, tally: InOutTallyItem): HTMLElement {
  const element = h("div", `in-out-tile ${kind}`);
  const counts = kind === "in" ? tally.countIn : tally.countOut;
  const key = h("div", "in-out-tile-key");
  key.append(
    h("i", `in-out-dot-mark ${kind}`),
    t(kind === "in" ? "in-out-points-in" : "in-out-points-out"),
  );
  element.append(
    key,
    h("div", "in-out-tile-value", String(kind === "in" ? tally.pointsIn : tally.pointsOut)),
    h(
      "div",
      "in-out-tile-sub",
      t("in-out-nombres", { small: counts[0] ?? 0, medium: counts[1] ?? 0, large: counts[2] ?? 0 }),
    ),
  );
  return element;
}

function figures(tally: InOutTallyItem): HTMLElement {
  const element = h("div", "in-out-figures");
  const balance = h("div", "in-out-tile in-out-balance");
  const labels = h("div", "in-out-balance-labels");
  labels.append(
    h("span", "", t("in-out-part-in", { pourcent: tally.percentIn ?? 0 })),
    h("span", "", t("in-out-part-out", { pourcent: tally.percentOut ?? 0 })),
  );
  balance.append(
    h("div", "in-out-tile-key", t("in-out-equilibre")),
    balanceBar(tally, "in-out-bar"),
    labels,
  );
  element.append(tile("in", tally), tile("out", tally), balance);
  return element;
}

/** Une ligne de la liste : pastille, taille, titre, icône de lien, points ; un clic ou Entrée la modifie. */
function row(entry: InOrOutItem, actions: InOutViewActions): HTMLButtonElement {
  const link = h("span", "in-out-link");
  if (entry.link !== null) {
    link.append(formatIcon("link"));
    link.setAttribute("role", "img");
    link.setAttribute("aria-label", t("in-out-a-un-lien"));
  }
  const button = textButton(
    [
      h("span", `in-out-chip ${entry.kind}`, kindName(entry.kind)),
      h("span", "in-out-size", sizeName(entry.size)),
      h("span", "in-out-row-title", entry.title),
      link,
      h("span", "in-out-points", points(entry.points)),
    ],
    { className: "in-out-row", help: t("commun-modifier") },
  );
  button.dataset.path = entry.path;
  button.addEventListener("click", () => actions.edit(entry));
  return button;
}

/** L'en-tête d'un mois : son nom, ses points IN et OUT, la petite barre de son équilibre et ses parts. */
function monthHead(year: number, month: number, tally: InOutTallyItem): HTMLElement {
  const head = h("div", "in-out-month-head");
  const totals = h("span", "in-out-month-totals");
  totals.append(
    h("span", "in-out-total in", t("in-out-mois-in", { points: points(tally.pointsIn) })),
    h("span", "in-out-total out", t("in-out-mois-out", { points: points(tally.pointsOut) })),
    balanceBar(tally, "in-out-month-bar"),
    h(
      "span",
      "in-out-month-shares",
      t("in-out-mois-parts", { in: tally.percentIn ?? 0, out: tally.percentOut ?? 0 }),
    ),
  );
  head.append(h("h4", "in-out-month-name", upperFirst(monthTitle(year, month))), totals);
  return head;
}

/** L'encadré des fichiers illisibles : leur nombre, puis chaque fichier et sa raison ; un clic l'ouvre comme une note. */
function unreadable(state: InOutViewState, actions: InOutViewActions): HTMLElement | null {
  const files = state.item.unreadable;
  if (files.length === 0) return null;
  const box = h("div", "in-out-unreadable");
  box.setAttribute("role", "note");
  const list = h("ul", "in-out-unreadable-list");
  for (const file of files) {
    const open = textButton(
      t("commun-fichier-illisible", {
        chemin: file.path,
        raison: REASONS[file.reason]?.() ?? file.reason,
      }),
      { look: "link", className: "in-out-unreadable-file" },
    );
    open.addEventListener("click", () => actions.openFile(file.path));
    const item = h("li", "");
    item.append(open);
    list.append(item);
  }
  box.append(
    h("p", "in-out-unreadable-title", t("in-out-illisibles", { nombre: files.length })),
    list,
  );
  return box;
}

function list(state: InOutViewState, actions: InOutViewActions): HTMLElement {
  const element = h("section", "in-out-list");
  const head = h("div", "in-out-list-head");
  const filters = (["all", "in", "out"] as const).map((filter) =>
    choice(
      filter === "all" ? t("in-out-filtre-tous") : kindName(filter),
      state.filter === filter,
      () => actions.chooseFilter(filter),
    ),
  );
  head.append(
    h("h3", "in-out-list-title", t("in-out-liste-titre")),
    group(t("in-out-filtre"), "", ...filters),
  );
  element.append(head);
  const box = unreadable(state, actions);
  if (box !== null) element.append(box);
  for (const listed of listedMonths(state.item.months, state.item.entries, state.filter)) {
    const month = h("div", "in-out-month");
    const { year, month: number, tally } = listed.month;
    month.append(monthHead(year, number, tally as InOutTallyItem));
    month.append(...listed.entries.map((entry) => row(entry, actions)));
    element.append(month);
  }
  return element;
}

function empty(state: InOutViewState, actions: InOutViewActions): HTMLElement {
  const element = h("div", "in-out-empty");
  const buttons = h("div", "in-out-empty-buttons");
  buttons.append(addButton("in", actions), addButton("out", actions));
  element.append(h("p", "", t("in-out-vide")), h("p", "", t("in-out-vide-rappel")), buttons);
  const box = unreadable(state, actions);
  return box === null ? element : (element.prepend(box), element);
}

/** Dessine l'écran de l'IN/OUT dans `root`, à la place de ce qu'il montrait. */
export function renderInOut(
  root: HTMLElement,
  state: InOutViewState,
  actions: InOutViewActions,
): void {
  const body = h("div", "in-out-body");
  body.append(h("p", "in-out-range", rangeText(state)));
  const { total } = state.item;
  if (total.percentIn === null) body.append(empty(state, actions));
  else body.append(figures(total), charts(state.item.months), list(state, actions));
  root.replaceChildren(band(state, actions), body);
}
