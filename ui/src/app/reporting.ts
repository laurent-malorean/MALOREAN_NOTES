// Reporting de la semaine : la commande qui ouvre le reporting de la semaine d'aujourd'hui (créé par Rust seulement
// s'il n'existe pas), et ses réglages, gardés par Rust pour chaque espace de travail.
import type * as Bridge from "../bridge";
import { loadingReportingGroup } from "../screens/reporting-setting";
import { noteOpened } from "../state/columns";
import type { OpenColumns } from "./columns";
import type { CurrentScreen } from "./current-screen";
import type { Workspace } from "./workspace";

export interface ReportingDeps {
  readonly backend: Pick<
    typeof Bridge,
    "openWeeklyReporting" | "reportingSettings" | "setReportingSettings"
  >;
  readonly screen: CurrentScreen;
  readonly columns: Pick<OpenColumns, "update" | "activePane">;
  readonly workspace: Pick<Workspace, "refreshFolders" | "refreshList">;
  run(action: Promise<unknown>): void;
}

export interface Reporting {
  /** Ouvre le reporting de la semaine d'aujourd'hui dans la colonne active, créé au besoin. */
  open(): Promise<void>;
  /** La partie des réglages du reporting ; rien sans espace de travail ouvert. */
  settingsGroups(): HTMLElement[];
}

async function open(deps: ReportingDeps) {
  if (deps.screen.get().kind !== "workspace") return;
  const week = await deps.backend.openWeeklyReporting();
  // Le dossier des reportings et celui de l'année viennent peut-être d'être créés, avec le fichier.
  if (week.created) {
    await deps.workspace.refreshFolders();
    await deps.workspace.refreshList();
  }
  await deps.columns.update((now) => noteOpened(now, week.path));
  deps.columns.activePane().editor.focus();
}

export function createReporting(deps: ReportingDeps): Reporting {
  return {
    open: () => open(deps),
    settingsGroups: () => {
      const screen = deps.screen.get();
      if (screen.kind !== "workspace") return [];
      const current = deps.backend.reportingSettings();
      deps.run(current);
      return [
        loadingReportingGroup(screen.folders, current, (settings) =>
          deps.run(deps.backend.setReportingSettings(settings)),
        ),
      ];
    },
  };
}
