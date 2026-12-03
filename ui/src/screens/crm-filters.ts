// La rangée de recherche et de filtres (fiche 0060, spécification § 7.1) au-dessus du Kanban et de
// Ma semaine. Le champ de recherche est créé une fois : le redessiner à chaque frappe lui ferait
// perdre le curseur. Le reste est refait après chaque lecture.
import type { CompanyChoiceItem, CrmFiltersItem, CrmItem } from "../bridge";
import { t } from "../i18n";
import { compareText } from "../i18n/dates";
import { tagColor } from "../state/tag-field";
import { actionButton } from "../components/base/button";
import { h } from "../components/base/element";

/** Le nom montré de l'entreprise des personnes qui n'en ont pas. */
export const NODATA = "NODATA";

/** Ce que changent les filtres, dit par l'écran. */
export interface FilterActions {
  readonly search: (text: string) => void;
  readonly person: (reference: string | null) => void;
  readonly company: (choice: CompanyChoiceItem | null) => void;
  readonly project: (reference: string | null) => void;
  readonly tag: (tag: string) => void;
}

export interface FiltersBar {
  readonly element: HTMLElement;
  /** Redessine les listes et les boutons d'après le CRM et les filtres ; le champ de recherche reste. */
  update(crm: CrmItem, filters: CrmFiltersItem): void;
}

const NODATA_VALUE = "nodata";
const COMPANY_PREFIX = "company:";

/** Une liste d'options : le choix « tous » en tête (valeur vide), puis `choices`. */
function select(
  label: string,
  all: string,
  choices: readonly { value: string; text: string }[],
  chosen: string,
  change: (value: string) => void,
): HTMLSelectElement {
  const list = h("select", "crm-filter-select");
  list.setAttribute("aria-label", label);
  for (const { value, text } of [{ value: "", text: all }, ...choices]) {
    const option = h("option", "", text);
    option.value = value;
    list.append(option);
  }
  list.value = chosen;
  list.addEventListener("change", () => change(list.value));
  return list;
}

const byText = (a: { text: string }, b: { text: string }) => compareText(a.text, b.text);

function companyValue(choice: CompanyChoiceItem | null): string {
  if (choice === null) return "";
  return choice.kind === "noData" ? NODATA_VALUE : COMPANY_PREFIX + choice.name;
}

function companyChoice(value: string): CompanyChoiceItem | null {
  if (value === "") return null;
  if (value === NODATA_VALUE) return { kind: "noData" };
  return { kind: "company", name: value.slice(COMPANY_PREFIX.length) };
}

/** Un bouton arrondi, actif (enfoncé, aux couleurs d'accent) ou non ; avec une couleur de la palette, un point de cette couleur et un contour qui la reprend. */
function pill(text: string, color: string | null, active: boolean, click: () => void) {
  const button = actionButton("crm-pill", text);
  button.setAttribute("aria-pressed", String(active));
  if (color !== null) {
    button.classList.add("crm-pill-colored");
    button.style.setProperty("--label-color", `var(--palette-${color})`);
  }
  button.addEventListener("click", click);
  return button;
}

/**
 * « Tous les projets » (actif d'office) et un bouton par projet ; rien sans projet. Aucun projet
 * choisi, c'est « tous » : « Tous les projets » et chaque bouton de projet sont alors enfoncés,
 * alors que le filtre ne retient rien (les actions sans projet restent visibles).
 */
function projectRow(crm: CrmItem, filters: CrmFiltersItem, act: FilterActions): HTMLElement | null {
  if (crm.projects.length === 0) return null;
  const all = filters.projects.length === 0;
  const row = h("div", "crm-filter-row crm-filter-projects");
  row.append(pill(t("crm-filtre-tous-les-projets"), null, all, () => act.project(null)));
  for (const project of crm.projects)
    row.append(
      pill(project.title, project.color, all || filters.projects.includes(project.name), () =>
        act.project(project.name),
      ),
    );
  return row;
}

/** Un bouton par étiquette du CRM ; rien sans étiquette. */
function tagRow(crm: CrmItem, filters: CrmFiltersItem, act: FilterActions): HTMLElement | null {
  if (crm.tags.length === 0) return null;
  const row = h("div", "crm-filter-row crm-filter-tags");
  for (const tag of crm.tags)
    row.append(pill(tag, tagColor(tag), filters.tags.includes(tag), () => act.tag(tag)));
  return row;
}

const CONTROLS = "select, button";

/** Le rang, parmi les listes et les boutons de la rangée, de celui qui a le focus ; `-1` si aucun. */
function focusedRank(rest: HTMLElement): number {
  return [...rest.querySelectorAll(CONTROLS)].indexOf(document.activeElement as Element);
}

export function createFiltersBar(act: FilterActions): FiltersBar {
  const element = h("div", "crm-filters");
  const search = h("input", "crm-search");
  search.type = "search";
  search.placeholder = t("crm-filtre-rechercher-action");
  search.setAttribute("aria-label", t("crm-filtre-rechercher-action"));
  search.addEventListener("input", () => act.search(search.value));
  const rest = h("div", "crm-filters-rest");
  element.append(search, rest);
  return {
    element,
    update(crm, filters) {
      search.value = filters.search;
      const people = crm.people.map((p) => ({ value: p.name, text: p.title })).sort(byText);
      const companies = crm.companies.map((c) => ({
        value: COMPANY_PREFIX + c.name,
        text: c.title,
      }));
      // Les listes et boutons sont refaits : celui qui avait le focus (clavier) le garde.
      const rank = focusedRank(rest);
      rest.replaceChildren(
        select(
          t("crm-filtre-par-personne"),
          t("crm-filtre-toutes-les-personnes"),
          people,
          filters.person ?? "",
          (v) => act.person(v === "" ? null : v),
        ),
        select(
          t("crm-filtre-par-entreprise"),
          t("crm-filtre-toutes-les-entreprises"),
          [{ value: NODATA_VALUE, text: NODATA }, ...companies.sort(byText)],
          companyValue(filters.company),
          (v) => act.company(companyChoice(v)),
        ),
        ...[projectRow(crm, filters, act), tagRow(crm, filters, act)].filter((row) => row !== null),
      );
      if (rank >= 0) rest.querySelectorAll<HTMLElement>(CONTROLS)[rank]?.focus();
    },
  };
}
