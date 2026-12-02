// Ce que l'application dit d'elle-même, simulé pour les parcours (fiche 0153) : les avertissements du moment et le
// dossier du journal technique. Paramètres d'adresse : `warnings` = `index` (l'index est à reconstruire), `preferences`
// (des préférences illisibles ont été mises de côté) ou `both` ; `technicalLog` = `silent` (le journal est muet : aucun
// dossier). Reconstruire l'index retire l'avertissement sur l'index, comme le moteur.
import type { AppWarningsItem } from "../src/bridge";

type Handler = (args: Record<string, unknown>) => unknown;

export interface FakeAppStatusState {
  /** Les avertissements que le moteur donne à la prochaine lecture ; un parcours les change en direct. */
  warnings: AppWarningsItem;
  /** Faux : le journal technique est muet (aucun dossier). */
  technicalLog: boolean;
  /** Le chemin du dossier du journal technique, tel que le Finder le montre. */
  technicalLogFolder: string;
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
      technicalLogOpened: 0,
    },
  };
}

export function fakeAppStatus(state: FakeAppStatus): Record<string, Handler> {
  const { appStatus } = state;
  return {
    app_warnings: () => ({ ...appStatus.warnings }),
    technical_log_folder: () => {
      if (!appStatus.technicalLog) throw { message: "journal technique indisponible" };
      return appStatus.technicalLogFolder;
    },
    open_technical_log_folder: () => {
      appStatus.technicalLogOpened += 1;
      return null;
    },
  };
}
