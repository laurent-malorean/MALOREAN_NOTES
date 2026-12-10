// Modifications extérieures : l'espace de travail a changé hors de l'application.
import type * as Bridge from "../bridge";
import type { WorkspaceChanged } from "../bridge";
import { type Columns, notesChangedOutside } from "../state/columns";
import { isNoteUnreadable, touchesNote } from "../state/external-change";
import type { OpenColumns } from "./columns";
import type { CurrentScreen } from "./current-screen";
import type { Messages } from "./messages";

export interface ExternalChangesDeps {
  readonly backend: Pick<typeof Bridge, "onWorkspaceChanged" | "listAllNotes" | "readNote">;
  readonly screen: CurrentScreen;
  readonly columns: Pick<OpenColumns, "current" | "update" | "panes">;
  readonly workspace: {
    refreshFolders(): Promise<void>;
    refreshList(): Promise<void>;
  };
  readonly messages: Pick<Messages, "run" | "error">;
}

/**
 * Les notes annoncées, ouvertes dans un onglet, qui ne sont plus un texte lisible (UTF-8) : leurs onglets gardent leur
 * titre (fiche 0014). Seule l'erreur « illisible » de Rust compte ; une autre erreur de lecture sera dite par la colonne.
 */
async function unreadableOpenNotes(
  deps: ExternalChangesDeps,
  changed: readonly string[],
  columns: Columns,
): Promise<Set<string>> {
  const open = new Set(columns.list.flatMap((column) => column.tabs.map((tab) => tab.note)));
  const unreadable = new Set<string>();
  for (const path of changed.filter((note) => open.has(note))) {
    await deps.backend.readNote(path).catch((error: unknown) => {
      if (isNoteUnreadable(error)) unreadable.add(path);
    });
  }
  return unreadable;
}

/** Dossiers, liste, onglets et notes des colonnes suivent ce qui a changé. */
async function followWorkspaceChange(deps: ExternalChangesDeps, change: WorkspaceChanged) {
  if (deps.screen.get().kind !== "workspace") return;
  await deps.workspace.refreshFolders();
  await deps.workspace.refreshList();
  const workspace = await deps.backend.listAllNotes();
  const unreadable = await unreadableOpenNotes(deps, change.notes, deps.columns.current());
  // Avant de relire les notes des colonnes : une note renommée ailleurs n'y passe pas pour supprimée. Les colonnes
  // sont prises après la lecture, pas avant : une note ouverte pendant ce temps reste ouverte (réponse tardive).
  await deps.columns.update((now) => notesChangedOutside(now, change.notes, workspace, unreadable));
  for (const pane of deps.columns.panes().values()) {
    // Chaque relecture dit son propre échec sans couper la suite : un refus des liens entrants d'une note supprimée
    // ou illisible a deux fois empêché la colonne de relire sa note et de dire ce qui lui arrive (fiche 0014).
    const { error } = deps.messages;
    await pane.showBacklinks().catch(error);
    await pane.showRelated().catch(error);
    // La note des favoris a pu changer à la main : l'étoile de chaque colonne se relit.
    await pane.showStar().catch(error);
    if (touchesNote(change.notes, pane.note())) await pane.followDisk();
    else await pane.followCrm(change.notes);
  }
}

/** Écoute les modifications faites hors de l'application. */
export function connectExternalChanges(deps: ExternalChangesDeps): void {
  void deps.backend
    .onWorkspaceChanged((change) => deps.messages.run(followWorkspaceChange(deps, change)))
    .catch(deps.messages.error);
}
