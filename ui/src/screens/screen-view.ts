import { t } from "../i18n";
import { nameOf } from "../state/folders";
import { type Screen, searchable } from "../state/screen";
import { type FolderActions, renderFoldersList } from "./folders-list";
import type { Layout } from "./layout";
import { type NoteOrderActions, renderNoteOrder } from "./note-order-view";
import { type NoteActions, renderNotesList } from "./notes-list";
import { type RecentActions, renderRecentEntry } from "./recent-view";
import { renderSearchWindow, type SearchWindowActions } from "./search-window";
import { renderTagFilter, renderTagsList, type TagActions } from "./tags-view";
import { renderTrash, type TrashActions } from "./trash-view";

/** Ce que l'utilisateur peut demander depuis l'espace de travail. */
export type ScreenActions = FolderActions &
  NoteActions &
  TrashActions &
  TagActions &
  NoteOrderActions &
  RecentActions &
  SearchWindowActions;

/** La première lettre d'un nom, que la pastille de l'espace de travail montre (en majuscule par la mise en page). */
const initialOf = (name: string): string => Array.from(name.trim())[0] ?? "";

/** Le nom du dossier affiché : « Toutes les notes » pour la racine (l'espace de travail se nomme en tête de la barre latérale). */
function folderName(folder: string): string {
  return folder === "" ? t("commun-toutes-les-notes") : nameOf(folder);
}

type WorkspaceScreen = Extract<Screen, { kind: "workspace" }>;

/** Le titre de la liste : la corbeille, Récentes, l'étiquette du filtre ou le dossier affiché. */
function listTitle(screen: WorkspaceScreen, tag: string | null, recent: boolean): string {
  if (screen.trash) return t("commun-corbeille");
  if (recent) return t("commun-recentes");
  return tag === null ? folderName(screen.folder) : `#${tag}`;
}

/** La liste des notes : la corbeille, ou celles du dossier, du filtre ou de Récentes. */
function renderList(layout: Layout, screen: WorkspaceScreen, actions: ScreenActions) {
  if (screen.trash) {
    renderTrash(layout.notesList, screen.workspace.name, screen.trash, actions);
  } else {
    renderNotesList(layout.notesList, screen.notes, screen.selected, actions);
  }
}

/** La liste des dossiers : le dossier en évidence (aucun hors de ses notes), Récentes, les étiquettes. */
function renderNavigation(
  layout: Layout,
  screen: WorkspaceScreen,
  shown: { readonly tag: string | null; readonly recent: boolean },
  actions: ScreenActions,
) {
  renderFoldersList(
    layout.foldersList,
    screen.folders,
    screen.trash || screen.tag !== null || screen.recent ? null : screen.folder,
    actions,
    screen.folded,
    screen.counts,
  );
  renderRecentEntry(layout.recentButton, shown.recent, actions.showRecent);
  renderTagsList(layout.tagsList, screen.tags, shown.tag, actions.selectTag);
  renderTagFilter(layout.tagFilter, shown.tag, actions.clearTag);
}

function renderWorkspace(layout: Layout, screen: WorkspaceScreen, actions: ScreenActions) {
  layout.welcome.hidden = true;
  layout.mainArea.hidden = false;
  const search = screen.search && searchable(screen.search.query) ? screen.search : null;
  // Le filtre et Récentes se voient quand la liste montre leurs notes : pas la corbeille.
  const aside = screen.trash !== null;
  const shown = { tag: aside ? null : screen.tag, recent: !aside && screen.recent };
  layout.workspaceName.textContent = screen.workspace.name;
  layout.workspaceSwitcher.dataset.initial = initialOf(screen.workspace.name);
  layout.workspaceSwitcher.setAttribute(
    "aria-label",
    t("notes-espace", { nom: screen.workspace.name }),
  );
  layout.listHeading.textContent = listTitle(screen, shown.tag, shown.recent);
  renderNavigation(layout, screen, shown, actions);
  // La corbeille n'a pas de tri : ses notes sont rangées par chemin ; les récentes, par ouverture.
  renderNoteOrder(
    layout.noteOrder,
    screen.trash || shown.recent ? null : screen.order,
    actions.sortNotes,
  );
  layout.trashButton.classList.toggle("selected", screen.trash !== null);
  // Remettre la même valeur ne déplace pas le curseur du champ.
  layout.searchField.value = screen.search?.query ?? "";
  renderList(layout, screen, actions);
  renderSearchWindow(layout, screen.workspace.name, search, actions);
}

/** Met la fenêtre en accord avec l'état de l'écran ; chaque cas est traité. */
export function renderScreen(layout: Layout, screen: Screen, actions: ScreenActions): void {
  switch (screen.kind) {
    case "welcome":
      layout.welcome.hidden = false;
      layout.mainArea.hidden = true;
      return;
    case "workspace":
      return renderWorkspace(layout, screen, actions);
    // Stryker disable all: cas impossible, le compilateur vérifie que tous les cas sont traités.
    /* istanbul ignore next -- cas impossible : le compilateur vérifie que tous les cas sont traités */
    default: {
      const unhandled: never = screen;
      return unhandled;
    }
    // Stryker restore all
  }
}
