// La fenêtre de recherche : une seule liste en deux sections (les mots, puis le sens), des filtres par type, l'aperçu du
// résultat choisi, posée sous le champ de recherche par-dessus l'application assombrie (doc/specs/recherche-en-fenetre.md).
import type { Search } from "../state/screen";
import {
  chosenRow,
  type Filter,
  movedChoice,
  type SearchRows,
  searchRows,
} from "../state/search-rows";
import type { Layout } from "./layout";
import { renderFilters, renderList, renderPreview, type SearchListActions } from "./search-list";
import "./search-window.css";
import { composingKey } from "../components/base/composition";

/** Ce que la fenêtre peut demander : ce que demande un résultat, fermer la recherche, ouvrir Réglages > Index. */
export interface SearchWindowActions extends SearchListActions {
  readonly closeSearch: () => void;
}

type WindowLayout = Pick<
  Layout,
  | "searchWindow"
  | "searchBackdrop"
  | "searchField"
  | "searchFilters"
  | "searchList"
  | "searchPreview"
  | "ideasCompute"
>;

type KeyLayout = Pick<Layout, "searchWindow" | "searchField">;

/** Espace, en pixels, entre le champ de recherche et la fenêtre. */
const SPACE_UNDER_FIELD = 24;

/** Marge, en pixels, entre le bas de la fenêtre et le bas de l'écran. */
const SPACE_AT_BOTTOM = 24;

/** Ce que la fenêtre garde d'un affichage à l'autre : la recherche montrée, le filtre et le résultat choisis. */
interface View {
  readonly layout: WindowLayout;
  readonly workspaceName: string;
  readonly search: Search;
  readonly actions: SearchWindowActions;
  filter: Filter;
  chosen: string | null;
}

const views = new WeakMap<HTMLDialogElement, View>();

/** Dessine les filtres, la liste et l'aperçu pour l'état de `view`. */
function draw(view: View): SearchRows {
  const { layout, search } = view;
  const rows = searchRows(search, view.filter);
  view.filter = rows.filter;
  const chosen = chosenRow(rows, view.chosen);
  view.chosen = chosen?.key ?? null;
  renderFilters(layout.searchFilters, rows, (filter) => {
    view.filter = filter;
    view.chosen = null;
    draw(view);
  });
  const context = {
    workspaceName: view.workspaceName,
    query: search.query,
    chosen: view.chosen,
    compute: layout.ideasCompute,
  };
  renderList(layout.searchList, rows, context, view.actions);
  renderPreview(layout.searchPreview, chosen);
  return rows;
}

/** Pose la fenêtre sous le champ, où que la bande du haut le range (elle passe à la ligne en fenêtre étroite). */
function open(layout: WindowLayout): void {
  const { searchWindow: window } = layout;
  const top = layout.searchField.getBoundingClientRect().bottom + SPACE_UNDER_FIELD;
  window.style.top = `${top}px`;
  // Elle descend jusqu'en bas de l'écran, en laissant une marge.
  window.style.height = `calc(100vh - ${top}px - ${SPACE_AT_BOTTOM}px)`;
  layout.searchBackdrop.hidden = false;
  // `show` donne le focus à la fenêtre ; le champ garde le sien pour qu'on continue de taper.
  const typing = document.activeElement as HTMLElement;
  window.show();
  typing.focus();
}

/** Montre la fenêtre avec la liste de la recherche ; la ferme quand il n'y a plus de recherche. */
export function renderSearchWindow(
  layout: WindowLayout,
  workspaceName: string,
  search: Search | null,
  actions: SearchWindowActions,
): void {
  const { searchWindow: window } = layout;
  if (search === null) {
    views.delete(window);
    layout.searchFilters.replaceChildren();
    layout.searchList.replaceChildren();
    layout.searchPreview.replaceChildren();
    layout.searchBackdrop.hidden = true;
    if (window.open) window.close();
    return;
  }
  // Une nouvelle saisie remet « Tout » et le premier résultat ; la même saisie, qui reçoit une réponse, les garde.
  const previous = views.get(window);
  const same = previous?.search.query === search.query;
  const view: View = {
    layout,
    workspaceName,
    search,
    actions,
    filter: same ? previous.filter : "all",
    chosen: same ? previous.chosen : null,
  };
  views.set(window, view);
  draw(view);
  if (!window.open) open(layout);
}

/** Change le résultat choisi d'un cran, et le garde visible dans la liste. */
function moveChoice(view: View, step: 1 | -1): void {
  const rows = searchRows(view.search, view.filter);
  view.chosen = movedChoice(rows, view.chosen, step);
  draw(view);
  view.layout.searchList.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
}

/** Entrée ouvre le résultat choisi, Cmd+Entrée l'ouvre dans un nouvel onglet : c'est un clic, avec ou sans Cmd. */
function openChosen(view: View, newTab: boolean): void {
  const chosen = view.layout.searchList.querySelector(".search-result.selected");
  chosen?.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: newTab }),
  );
}

/** Relie le clavier : flèches haut et bas choisissent, Entrée ouvre (dans le champ), Échap ferme. */
function connectKeys(layout: KeyLayout, close: () => void): void {
  const { searchWindow: window, searchField: field } = layout;
  const view = () => (window.open ? views.get(window) : undefined);
  const arrows = (event: KeyboardEvent) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as const)[event.key as "ArrowDown" | "ArrowUp"];
    const current = view();
    if (step === undefined || current === undefined || composingKey(event)) return false;
    event.preventDefault();
    moveChoice(current, step);
    return true;
  };
  field.addEventListener("keydown", (event) => {
    const current = view();
    if (arrows(event) || event.key !== "Enter" || current === undefined || composingKey(event))
      return;
    event.preventDefault();
    openChosen(current, event.metaKey);
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
    else arrows(event);
  });
}

/** Relie la fermeture : la croix, Échap, un clic en dehors (ni la fenêtre, ni le champ, ni un menu), un clic sur le fond. */
export function connectSearchWindow(
  layout: KeyLayout & Pick<Layout, "searchClose">,
  close: () => void,
): void {
  const { searchWindow: window, searchField: field, searchClose } = layout;
  searchClose.addEventListener("click", close);
  connectKeys(layout, close);
  document.addEventListener("pointerdown", (event) => {
    if (!window.open) return;
    const target = event.target as Element;
    const inside = window.contains(target) || field.contains(target);
    if (!inside && target.closest('[role="menu"]') === null) close();
  });
}
