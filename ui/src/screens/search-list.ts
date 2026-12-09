// La liste de la fenêtre de recherche (fiche 0132) : les filtres par type, les deux sections (« Contient « mot » »,
// « Proche par le sens »), l'aperçu du résultat choisi.
import { t } from "../i18n";
import { numberText } from "../i18n/dates";
import {
  type Chip,
  type Filter,
  type Row,
  SEARCH_LIMIT,
  type SearchRows,
} from "../state/search-rows";
import {
  inAnnotationLine,
  message,
  type ResultContext,
  resultElement,
  type SearchResultActions,
} from "./search-results";
import { textButton } from "../components/base/button";

/** Ce que la liste demande en plus de ce que demande un résultat : les Réglages > Index quand le sens manque. */
export interface SearchListActions extends SearchResultActions {
  readonly openIndexSettings: () => void;
}

/** Ce que la liste sait de la recherche : ses mots, le résultat choisi, le calcul du sens à dire sous le titre du sens. */
export interface ListContext extends ResultContext {
  readonly chosen: string | null;
  readonly compute: HTMLElement;
}

/** Une puce de filtre : son nom et son nombre ; un clic filtre. */
function chipElement(chip: Chip, active: boolean, choose: (filter: Filter) => void): HTMLElement {
  const count = document.createElement("span");
  count.className = "search-chip-count";
  count.textContent = numberText(chip.count);
  const button = textButton([chip.label, count], { className: "search-chip" });
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", String(active));
  button.addEventListener("click", () => choose(chip.id));
  return button;
}

/** Les puces de filtre ; aucune tant qu'il n'y a pas de résultat. */
export function renderFilters(
  container: HTMLElement,
  rows: SearchRows,
  choose: (filter: Filter) => void,
): void {
  const total = rows.chips[0]?.count ?? 0;
  container.replaceChildren(
    ...(total === 0
      ? []
      : rows.chips.map((chip) => chipElement(chip, chip.id === rows.filter, choose))),
  );
}

/** Une section : son titre discret avec son nombre (un repère : ni bouton ni focalisable), puis son contenu. */
function section(
  className: string,
  title: string,
  count: string | null,
  content: readonly Node[],
): HTMLElement {
  const group = document.createElement("div");
  group.className = `search-section ${className}`;
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", title);
  const heading = document.createElement("h3");
  heading.className = "search-section-title";
  // Le groupe porte déjà le titre : le lecteur d'écran ne le lit pas deux fois.
  heading.setAttribute("aria-hidden", "true");
  heading.append(title);
  if (count !== null) {
    const number = document.createElement("span");
    number.className = "search-count";
    number.textContent = count;
    heading.append(number);
  }
  group.append(heading, ...content);
  return group;
}

function rowsOf(
  rows: readonly Row[],
  context: ListContext,
  meaning: boolean,
  actions: SearchListActions,
): Node[] {
  if (rows.length === 0) return [message(t("recherche-aucun-resultat"))];
  return rows.map((row) =>
    resultElement(row, context, meaning, row.key === context.chosen, actions),
  );
}

/** Le plafond atteint : la section a peut-être été coupée, on le dit sous ses résultats. */
function capNotice(capped: boolean): Node[] {
  if (!capped) return [];
  const notice = message(t("recherche-plafond", { nombre: numberText(SEARCH_LIMIT) }));
  notice.classList.add("search-cap");
  return [notice];
}

/** La section des mots : « Contient « mot » · N ». */
function wordsSection(rows: SearchRows, context: ListContext, actions: SearchListActions) {
  const title = t("recherche-contient", { mots: context.query.trim() });
  if (rows.words === null)
    return section("search-words", title, null, [message(t("recherche-en-cours"))]);
  const content = [...rowsOf(rows.words, context, false, actions), ...capNotice(rows.wordsCapped)];
  return section("search-words", title, numberText(rows.words.length), content);
}

/** Le sens manque : une seule ligne, qui ouvre les Réglages > Index. */
function missingLine(actions: SearchListActions): HTMLElement {
  const button = textButton(t("recherche-sens-indisponible"), {
    look: "tool",
    className: "search-index-settings",
  });
  button.addEventListener("click", () => actions.openIndexSettings());
  return button;
}

/** La section du sens : « Proche par le sens · N de plus », ou la raison pour laquelle il n'y en a pas. */
function meaningSection(rows: SearchRows, context: ListContext, actions: SearchListActions) {
  const title = t("recherche-proche-sens");
  const part = rows.meaning;
  const class_ = "search-meaning";
  switch (part.kind) {
    case "missing":
      return section(class_, title, null, [context.compute, missingLine(actions)]);
    case "pending":
      return section(class_, title, null, [context.compute, message(t("recherche-en-cours"))]);
    case "notice": {
      const notice = message(part.text);
      notice.classList.add("search-notice");
      notice.setAttribute("role", "note");
      return section(class_, title, null, [context.compute, notice]);
    }
    case "found": {
      // Rien de proche : pas de « 0 de plus », la section le dit (le plafond n'y a rien coupé de visible).
      if (part.rows.length === 0) {
        const none = message(t("recherche-rien-de-proche"));
        none.classList.add("search-nothing-close");
        return section(class_, title, null, [context.compute, none]);
      }
      const count = t("recherche-de-plus", { nombre: numberText(part.rows.length) });
      return section(class_, title, count, [
        context.compute,
        ...rowsOf(part.rows, context, true, actions),
        ...capNotice(rows.meaningCapped),
      ]);
    }
  }
}

/** Les deux sections, l'une sous l'autre. */
export function renderList(
  container: HTMLElement,
  rows: SearchRows,
  context: ListContext,
  actions: SearchListActions,
): void {
  container.replaceChildren(
    wordsSection(rows, context, actions),
    meaningSection(rows, context, actions),
  );
}

/** L'annotation trouvée, en tête de l'aperçu d'un résultat « Dans une annotation » : sa ligne, puis son texte. */
function foundAnnotation(remark: string): HTMLElement {
  const text = document.createElement("p");
  text.className = "search-preview-remark";
  text.textContent = remark;
  const block = document.createElement("div");
  block.className = "search-preview-annotation";
  block.append(inAnnotationLine(), text);
  return block;
}

/**
 * L'aperçu du résultat choisi : son titre, l'annotation trouvée s'il y en a une, puis le début de son contenu en texte
 * propre ; vide sans résultat.
 */
export function renderPreview(container: HTMLElement, chosen: Row | null): void {
  const label = document.createElement("h2");
  label.className = "search-preview-label";
  label.textContent = t("recherche-apercu");
  if (chosen === null) return container.replaceChildren(label);
  const title = document.createElement("h3");
  title.className = "search-preview-title";
  title.textContent = chosen.result.title;
  const text = document.createElement("p");
  text.className = "search-preview-text";
  text.textContent = chosen.result.preview;
  const { inAnnotation } = chosen.result;
  container.replaceChildren(
    ...[label, title, ...(inAnnotation === null ? [] : [foundAnnotation(inAnnotation)]), text],
  );
}
