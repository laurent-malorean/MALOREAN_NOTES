// Les actions d'une note que son menu offre : l'export, l'historique et le renommage, créés ensemble
// avec ce que l'application leur partage (les colonnes, l'espace de travail, les fenêtres).
import type { Layout } from "../screens/layout";
import type { NoteRenaming } from "../screens/note-menu";
import { createExport, type Exporting, type ExportDeps } from "./export";
import { createHistory, type HistoryDeps, type NoteHistory } from "./history";
import { createNoteRenaming, type RenamingDeps } from "./renaming";

export interface NoteActionsDeps
  extends Pick<ExportDeps, "show" | "run" | "storage">, Pick<HistoryDeps, "error"> {
  readonly backend: ExportDeps["backend"] & HistoryDeps["backend"] & RenamingDeps["backend"];
  readonly columns: ExportDeps["columns"] & HistoryDeps["columns"] & RenamingDeps["columns"];
  readonly recent: RenamingDeps["recent"];
  readonly workspace: RenamingDeps["workspace"] & { path(): string };
  readonly layout: Pick<Layout, "picker" | "printSheet" | "confirmation">;
}

export interface NoteActions {
  readonly exporting: Exporting;
  readonly history: NoteHistory;
  readonly renaming: NoteRenaming;
}

/** L'export, l'historique et le renommage, prêts à être branchés sur le menu d'une note. */
export function createNoteActions(deps: NoteActionsDeps): NoteActions {
  const { backend, columns, layout, workspace, recent, show, run, error } = deps;
  return {
    exporting: createExport({
      ...{ backend, columns, workspacePath: workspace.path, picker: layout.picker, show, run },
      ...{ sheet: layout.printSheet, storage: deps.storage },
    }),
    history: createHistory({ backend, columns, layout, show, error, run }),
    renaming: createNoteRenaming({
      ...{ backend, columns, recent, workspace, dialog: layout.confirmation, run },
    }),
  };
}
