// Ce que montre la fenêtre du sélecteur de période d'un événement (spécification § 4.3) : la barre d'année
// (◀ 2027 ▶, un clic sur l'année ouvre la liste des années), la grille des 12 mois, le calendrier du mois montré
// (semaines, lundi en premier) avec sa plage surlignée, puis « Mois entier » et « Effacer la fin » ; deux colonnes
// en large, une seule en étroit (voir la feuille de style). Chaque
// bouton porte `data-focus`, sa place pour que le curseur y revienne après le nouveau dessin, et ceux d'une grille
// `data-grid` et `data-n`, leur rang pour les flèches.
import type { Agenda12EventItem } from "../bridge";
import { t } from "../i18n";
import { dateText, monthName } from "../i18n/dates";
import {
  dayEnabled,
  dayMark,
  MAX_OFFSET,
  monthAbbreviations,
  monthWeeks,
  REFERENCE_YEAR,
  viewMonth,
  viewYear,
  weekdayList,
} from "../state/agenda-12-calendar";
import { yearChoices } from "../state/agenda-12-when";
import { actionButton } from "../components/base/button";
import { h } from "../components/base/element";

/** Ce que la fenêtre montre. */
export interface PopupModel {
  readonly event: Agenda12EventItem;
  readonly currentYear: number;
  /** Le mois du calendrier, en mois après le mois de début. */
  readonly offset: number;
  /** Le début est fixé, la fin est attendue. */
  readonly awaitingEnd: boolean;
  /** La liste des années remplace la grille des mois. */
  readonly yearList: boolean;
}

/** Ce que les boutons de la fenêtre déclenchent. */
export interface PopupHandlers {
  readonly stepYear: (delta: -1 | 1) => void;
  readonly toggleYears: () => void;
  readonly chooseYear: (year: number | null) => void;
  readonly chooseMonth: (month: number) => void;
  readonly stepView: (delta: -1 | 1) => void;
  readonly chooseDay: (day: number) => void;
  readonly wholeMonth: () => void;
  readonly clearEnd: () => void;
}

/** Un bouton de la fenêtre : son texte, son nom lu, sa place pour le curseur, son action. */
function control(
  className: string,
  text: string,
  focus: string,
  run: () => void,
  label?: string,
): HTMLButtonElement {
  const button = actionButton(className, text, label);
  button.dataset.focus = focus;
  button.addEventListener("click", run);
  return button;
}

/** Un bouton d'une grille : son rang `n` pour les flèches. */
function cell(grid: string, n: number, className: string, text: string): HTMLButtonElement {
  const button = actionButton(className, text);
  button.dataset.grid = grid;
  button.dataset.n = String(n);
  button.dataset.focus = `${grid}:${String(n)}`;
  button.tabIndex = -1;
  return button;
}

function yearBar({ event, yearList }: PopupModel, on: PopupHandlers): HTMLElement {
  const year = control(
    "agenda-period-year",
    event.year === null ? t("agenda-periode-sans-annee") : String(event.year),
    "year",
    on.toggleYears,
    event.year === null
      ? t("agenda-periode-sans-annee-lue")
      : t("agenda-periode-annee-lue", { annee: String(event.year) }),
  );
  year.setAttribute("aria-expanded", String(yearList));
  const bar = h("div", "agenda-period-bar");
  bar.append(
    control(
      "agenda-period-step",
      "‹",
      "year-previous",
      () => on.stepYear(-1),
      t("agenda-periode-annee-precedente"),
    ),
    year,
    control(
      "agenda-period-step",
      "›",
      "year-next",
      () => on.stepYear(1),
      t("agenda-periode-annee-suivante"),
    ),
  );
  return bar;
}

function yearOptions({ event, currentYear }: PopupModel, on: PopupHandlers): HTMLElement {
  const list = h("div", "agenda-period-years");
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", t("agenda-periode-annees"));
  const years: (number | null)[] = [null, ...yearChoices(currentYear, event.year)];
  years.forEach((year, index) => {
    const text = year === null ? t("agenda-periode-sans-annee") : String(year);
    const option = cell("years", index, "agenda-period-option", text);
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(year === event.year));
    option.addEventListener("click", () => on.chooseYear(year));
    list.append(option);
  });
  return list;
}

function monthGrid({ event }: PopupModel, on: PopupHandlers): HTMLElement {
  const grid = h("div", "agenda-period-months");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", t("agenda-periode-mois"));
  monthAbbreviations().forEach((abbreviation, index) => {
    const month = index + 1;
    const button = cell("months", month, "agenda-period-month", abbreviation);
    button.setAttribute("aria-label", monthName(month));
    button.setAttribute("aria-pressed", String(month === event.month));
    button.addEventListener("click", () => on.chooseMonth(month));
    grid.append(button);
  });
  return grid;
}

/** « octobre 2027 » ; sans année, le nom du mois seul. */
function viewTitle(model: PopupModel): string {
  const { event, offset } = model;
  const month = viewMonth(event.month, offset);
  const year = viewYear(event.year, event.month, offset);
  if (year === null) return monthName(month);
  return dateText(Date.UTC(year, month - 1, 1), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Le nom d'un jour pour les lecteurs d'écran : « 5 octobre 2027 » ; sans année, « 5 octobre ». */
function dayLabel(day: number, month: number, year: number | null): string {
  // Sans année, une année bissextile : le 29 février existe.
  const at = Date.UTC(year ?? REFERENCE_YEAR, month - 1, day);
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", timeZone: "UTC" };
  return dateText(at, year === null ? options : { ...options, year: "numeric" });
}

function calendarBar(model: PopupModel, on: PopupHandlers): HTMLElement {
  const previous = control(
    "agenda-period-step",
    "‹",
    "view-previous",
    () => on.stepView(-1),
    t("commun-mois-precedent"),
  );
  const next = control(
    "agenda-period-step",
    "›",
    "view-next",
    () => on.stepView(1),
    t("commun-mois-suivant"),
  );
  previous.disabled = model.offset === 0;
  next.disabled = model.offset >= MAX_OFFSET;
  const title = h("span", "agenda-period-view", viewTitle(model));
  title.setAttribute("aria-live", "polite");
  const bar = h("div", "agenda-period-bar");
  bar.append(previous, title, next);
  return bar;
}

function dayGrid(model: PopupModel, on: PopupHandlers): HTMLElement {
  const { event, offset } = model;
  const month = viewMonth(event.month, offset);
  const year = viewYear(event.year, event.month, offset);
  const grid = h("div", "agenda-period-days");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", t("agenda-periode-jours-lus", { mois: viewTitle(model) }));
  for (const { initial, name } of weekdayList()) {
    const weekday = h("span", "agenda-period-weekday", initial);
    weekday.title = name;
    grid.append(weekday);
  }
  for (const day of monthWeeks(year, month).flat()) {
    if (day === null) {
      grid.append(h("span", "agenda-period-blank"));
      continue;
    }
    const mark = dayMark(event, offset, day);
    const button = cell("days", day, "agenda-period-day", String(day));
    button.dataset.mark = mark;
    button.disabled = !dayEnabled(event, offset);
    button.setAttribute("aria-pressed", String(mark === "start" || mark === "end"));
    button.setAttribute("aria-label", dayLabel(day, month, year));
    button.addEventListener("click", () => on.chooseDay(day));
    grid.append(button);
  }
  return grid;
}

function hint({ awaitingEnd, event, offset }: PopupModel): HTMLElement {
  const text = awaitingEnd
    ? t("agenda-periode-attente-fin")
    : offset > 0 && event.day === null
      ? t("agenda-periode-debut-d-abord")
      : "";
  const element = h("p", "agenda-period-hint", text);
  element.setAttribute("aria-live", "polite");
  element.hidden = text === "";
  return element;
}

function footer({ event }: PopupModel, on: PopupHandlers): HTMLElement {
  const whole = control(
    "agenda-period-action",
    t("agenda-periode-mois-entier"),
    "whole",
    on.wholeMonth,
  );
  const clear = control(
    "agenda-period-action",
    t("agenda-periode-effacer-fin"),
    "clear-end",
    on.clearEnd,
  );
  whole.disabled = event.day === null;
  clear.disabled = event.end === null;
  const foot = h("div", "agenda-period-foot");
  foot.append(whole, clear);
  return foot;
}

/** Le calendrier : son en-tête (mois montré, flèches) et ses jours, dans une seule zone (la colonne de droite en large). */
function calendar(model: PopupModel, on: PopupHandlers): HTMLElement {
  const zone = h("div", "agenda-period-calendar");
  zone.append(calendarBar(model, on), dayGrid(model, on));
  return zone;
}

/**
 * Tout ce que la fenêtre montre, prêt à être posé dedans : la barre d'année, les mois (ou la liste des années), le
 * calendrier, la consigne, « Mois entier » et « Effacer la fin ». En large la feuille de style les met en deux
 * colonnes (année et mois à gauche, calendrier à droite) ; en étroit, les uns sous les autres, dans cet ordre.
 */
export function drawPeriodPopup(model: PopupModel, on: PopupHandlers): HTMLElement[] {
  const choice = model.yearList ? yearOptions(model, on) : monthGrid(model, on);
  return [yearBar(model, on), choice, calendar(model, on), hint(model), footer(model, on)];
}
