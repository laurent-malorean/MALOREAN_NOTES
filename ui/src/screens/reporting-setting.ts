// Réglages du reporting de la semaine : une partie de l'écran de réglages, propre à l'espace de travail ouvert. Le
// dossier des reportings (la même liste en arborescence que le journal), le premier jour de la semaine, et les sept
// cases des jours actifs, présentées à partir du premier jour.
import type { ReportingSettingsItem } from "../bridge";
import { t } from "../i18n";
import {
  daysFrom,
  isOnlyActiveDay,
  type Weekday,
  weekdayName,
  WEEKDAYS,
  withDay,
} from "../state/reporting";
import { folderChoiceLine } from "./folder-choice";

/** Une ligne de réglage : son nom, son champ, et son aide s'il en a une. */
function line(...parts: HTMLElement[]): HTMLElement {
  const element = document.createElement("div");
  element.className = "setting";
  element.append(...parts);
  return element;
}

function help(id: string, text: string): HTMLParagraphElement {
  const element = document.createElement("p");
  element.id = id;
  element.className = "setting-help";
  element.textContent = text;
  return element;
}

/** Le choix du premier jour : les sept jours, du lundi au dimanche. */
function weekStartLine(current: string, choose: (day: Weekday) => void): HTMLElement {
  const select = document.createElement("select");
  select.id = "setting-reportingWeekStart";
  select.name = "reportingWeekStart";
  for (const day of WEEKDAYS) select.add(new Option(weekdayName(day), day));
  select.value = current;
  const label = document.createElement("label");
  label.htmlFor = select.id;
  label.textContent = t("reglages-reporting-premier-jour-etiquette");
  const hint = help(`${select.id}-help`, t("reglages-reporting-premier-jour-aide"));
  select.setAttribute("aria-describedby", hint.id);
  select.addEventListener("change", () => choose(select.value as Weekday));
  return line(label, select, hint);
}

/** Les sept cases des jours actifs, à partir du premier jour ; la dernière case cochée est grisée, avec sa raison. */
function activeDaysLine(
  settings: () => ReportingSettingsItem,
  change: (day: Weekday, active: boolean) => void,
): { element: HTMLElement; refresh: () => void } {
  const group = line();
  group.classList.add("reporting-days");
  group.setAttribute("role", "group");
  const title = document.createElement("span");
  title.id = "setting-reportingDays-title";
  title.className = "setting-label";
  title.textContent = t("reglages-reporting-jours-actifs-etiquette");
  group.setAttribute("aria-labelledby", title.id);
  const boxes = document.createElement("div");
  boxes.className = "reporting-days-boxes";
  const hint = help("setting-reportingDays-help", t("reglages-reporting-jours-actifs-aide"));
  const locked = help("setting-reportingDays-locked", t("reglages-reporting-dernier-jour"));
  locked.hidden = true;
  group.append(title, boxes, hint, locked);

  const refresh = () => {
    const current = settings();
    boxes.replaceChildren();
    for (const day of daysFrom(current.weekStart)) {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.id = `setting-reportingDay-${day}`;
      box.name = `reportingDay-${day}`;
      box.checked = current.activeDays.includes(day);
      const onlyOne = isOnlyActiveDay(current, day);
      box.disabled = onlyOne;
      if (onlyOne) box.setAttribute("aria-describedby", locked.id);
      box.addEventListener("change", () => change(day, box.checked));
      const label = document.createElement("label");
      label.htmlFor = box.id;
      label.textContent = weekdayName(day);
      if (onlyOne) label.title = t("reglages-reporting-dernier-jour");
      const item = document.createElement("span");
      item.className = "setting-check";
      item.append(box, label);
      boxes.append(item);
    }
    locked.hidden = current.activeDays.length !== 1;
  };
  refresh();
  return { element: group, refresh };
}

/**
 * La partie « Reporting » de l'écran de réglages : le dossier des reportings (parmi `folders`, ou un nouveau), le premier
 * jour de la semaine et les jours actifs. Chaque changement est passé à `change` dès qu'il est fait.
 */
export function reportingGroup(
  folders: readonly string[],
  current: ReportingSettingsItem,
  change: (next: ReportingSettingsItem) => void,
): HTMLElement {
  let settings = current;
  const apply = (next: ReportingSettingsItem) => ((settings = next), change(next));
  const folder = folderChoiceLine({
    ...{
      id: "setting-reportingFolder",
      name: "reportingFolder",
      label: t("reglages-reporting-dossier-etiquette"),
    },
    help: t("reglages-reporting-dossier-aide"),
    ...{ folders, current: settings.folder, creation: true },
    // Sans entrée « Aucun », le choix est toujours un dossier.
    choose: (chosen) => apply({ ...settings, folder: chosen as string }),
  });
  const days = activeDaysLine(
    () => settings,
    (day, active) => {
      apply(withDay(settings, day, active));
      days.refresh();
    },
  );
  const weekStart = weekStartLine(settings.weekStart, (day) => {
    apply({ ...settings, weekStart: day });
    days.refresh();
  });
  const fieldset = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = t("commun-type-reporting");
  fieldset.append(legend, folder, weekStart, days.element);
  return fieldset;
}

/**
 * La même partie, dessinée aussitôt et remplie quand les réglages en cours sont connus (le moteur les garde) ; si
 * `current` échoue, les lignes ne paraissent pas.
 */
export function loadingReportingGroup(
  folders: readonly string[],
  current: Promise<ReportingSettingsItem>,
  change: (next: ReportingSettingsItem) => void,
): HTMLElement {
  const group = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = t("commun-type-reporting");
  group.append(legend);
  void current.then(
    (settings) => {
      const loaded = reportingGroup(folders, settings, change);
      group.append(...[...loaded.children].filter((child) => child !== loaded.firstChild));
    },
    () => undefined,
  );
  return group;
}
