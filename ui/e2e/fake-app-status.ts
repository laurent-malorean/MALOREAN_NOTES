// Ce que l'application dit d'elle-même, simulé pour les parcours (fiche 0153) : les avertissements du moment, le
// dossier du journal technique, la version avec son commit (fiche 0165), l'état des composants et le diagnostic local (fiche 0169). Paramètres d'adresse : `warnings` = `index` (l'index est à reconstruire), `preferences`
// (des préférences illisibles ont été mises de côté) ou `both` ; `technicalLog` = `silent` (le journal est muet : aucun
// dossier) ; `build` = `unknown` (commit inconnu) ou `modified` (modifications non commitées). Reconstruire l'index retire l'avertissement sur l'index, comme le moteur.
import type { AppBuildItem, AppWarningsItem } from "../src/bridge";

type Handler = (args: Record<string, unknown>) => unknown;

export interface FakeAppStatusState {
  /** Les avertissements que le moteur donne à la prochaine lecture ; un parcours les change en direct. */
  warnings: AppWarningsItem;
  /** Faux : le journal technique est muet (aucun dossier). */
  technicalLog: boolean;
  /** Le chemin du dossier du journal technique, tel que le Finder le montre. */
  technicalLogFolder: string;
  /** La version et le commit que Rust a fixés à la compilation. */
  build: AppBuildItem;
  /** Combien de fois le dossier du journal a été ouvert dans le Finder. */
  technicalLogOpened: number;
}

export interface FakeAppStatus {
  appStatus: FakeAppStatusState;
}

export function fakeAppStatusState(params: URLSearchParams): FakeAppStatus {
  const mode = params.get("warnings");
  return {
    appStatus: {
      warnings: {
        indexToRebuild: mode === "index" || mode === "both",
        preferencesSetAside: mode === "preferences" || mode === "both",
      },
      technicalLog: params.get("technicalLog") !== "silent",
      technicalLogFolder: "/Users/essai/Library/Application Support/MALOREAN Notes/logs",
      build: {
        version: "1.2.3",
        commit: params.get("build") === "unknown" ? null : "0aa67dc2e1ab",
        modified: params.get("build") === "modified",
      },
      technicalLogOpened: 0,
    },
  };
}

export function fakeAppStatus(state: FakeAppStatus): Record<string, Handler> {
  const { appStatus } = state;
  return {
    app_warnings: () => ({ ...appStatus.warnings }),
    app_build_info: () => ({ ...appStatus.build }),
    technical_log_folder: () => {
      if (!appStatus.technicalLog) throw { message: "journal technique indisponible" };
      return appStatus.technicalLogFolder;
    },
    open_technical_log_folder: () => {
      appStatus.technicalLogOpened += 1;
      return null;
    },
    components_health: () => [
      { component: "workspace", status: "operational", reason: "workspace-readable" },
      {
        component: "notes-index",
        ...(appStatus.warnings.indexToRebuild
          ? { status: "degraded", reason: "index-to-rebuild" }
          : { status: "operational", reason: "index-answers" }),
      },
      { component: "meaning-search", status: "unavailable", reason: "meaning-model-missing" },
      { component: "app-tools", status: "operational", reason: "tools-listening" },
      appStatus.technicalLog
        ? { component: "technical-log", status: "operational", reason: "log-writable" }
        : { component: "technical-log", status: "degraded", reason: "log-mute" },
      { component: "preferences", status: "operational", reason: "preferences-readable" },
    ],
    build_diagnostic: () => "MALOREAN Notes diagnostic\nversion: 1.2.3\n",
    save_diagnostic: () => "/Users/essai/Documents/malorean-diagnostic.txt",
  };
}
