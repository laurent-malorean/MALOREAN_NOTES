// Enregistrement : ce que les notes partagées annoncent après une lecture ou un enregistrement.
import type { SaveResult } from "../bridge";
import { t } from "../i18n";
import type { SharedNotesEvents } from "../screens/shared-notes";
import { notesMoved, noteTitled } from "../state/columns";
import type { OpenColumns } from "./columns";
import type { Messages } from "./messages";
import type { RecentNotes } from "./recent-notes";

export interface SavingDeps {
  readonly columns: Pick<OpenColumns, "update">;
  readonly messages: Pick<Messages, "show" | "error" | "run">;
  readonly workspace: {
    refreshFolders(): Promise<void>;
    refreshList(): Promise<void>;
    refreshTags(): Promise<void>;
  };
  /** Les notes récentes, qui suivent une note renommée par son titre. */
  readonly recent: Pick<RecentNotes, "moved">;
}

/** Le renommage manqué déjà annoncé pour chaque note : l'enregistrement automatique le retente à chaque pause. */
type Announced = Map<string, string>;

/** Dit une fois, par note et par nom demandé, que le fichier n'a pas pu suivre le titre. */
function announceMissedRenaming(deps: SavingDeps, announced: Announced, saved: SaveResult) {
  if (saved.renamingFailed === null) {
    announced.delete(saved.path);
    return;
  }
  if (announced.get(saved.path) === saved.renamingFailed) return;
  announced.set(saved.path, saved.renamingFailed);
  deps.messages.show(t("notifications-renommage-manque", { nom: saved.renamingFailed }), "warning");
}

/** Ce qui est tapé dans une colonne est enregistré : la note a peut-être changé de nom. */
function noteSaved(deps: SavingDeps, announced: Announced, from: string, saved: SaveResult) {
  const { run } = deps.messages;
  if (saved.path !== from) deps.recent.moved((path) => (path === from ? saved.path : path));
  run(
    deps.columns.update((now) =>
      noteTitled(
        notesMoved(now, (path) => (path === from ? saved.path : path)),
        saved.path,
        saved.title,
      ),
    ),
  );
  announceMissedRenaming(deps, announced, saved);
  if (saved.conflictCopy !== null) {
    deps.messages.show(t("notifications-conflit", { copie: saved.conflictCopy }), "warning");
    run(deps.workspace.refreshFolders());
  } else if (saved.tagsChanged) {
    run(deps.workspace.refreshTags());
  }
  run(deps.workspace.refreshList());
}

/** Les colonnes, la liste et les messages suivent ce que font les notes partagées. */
export function savingEvents(deps: SavingDeps): SharedNotesEvents {
  const announced: Announced = new Map();
  return {
    saved: (from, saved) => noteSaved(deps, announced, from, saved),
    titled: (path, title) =>
      deps.messages.run(deps.columns.update((now) => noteTitled(now, path, title))),
    deleted: () => deps.messages.show(t("notifications-supprimee"), "warning"),
    error: (error) => deps.messages.error(error),
  };
}
