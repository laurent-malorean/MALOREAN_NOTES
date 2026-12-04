// Le journal technique dans les réglages (fiche 0153) : le dossier où il est, lu à chaque ouverture des réglages, le bouton
// qui l'ouvre dans le Finder, et la version de l'application avec son commit (fiche 0165), puis l'état des composants et le
// diagnostic local (fiche 0169, `health-settings.ts`). L'écran ne montre jamais le journal lui-même, seulement le diagnostic expurgé.
import type * as Bridge from "../bridge";
import { errorMessage } from "../bridge/error-message";
import { technicalLogGroup } from "../screens/technical-log-setting";
import { createHealthSettings, type HealthSettingsDeps } from "./health-settings";
import type { Messages } from "./messages";

export interface TechnicalLogSettingsDeps extends Pick<Messages, "run" | "show"> {
  readonly backend: Pick<
    typeof Bridge,
    "appBuildInfo" | "technicalLogFolder" | "openTechnicalLogFolder"
  > &
    HealthSettingsDeps["backend"];
}

export interface TechnicalLogSettings {
  /** Les parties de la catégorie « Journal technique », refaites à chaque ouverture des réglages. */
  settingsGroups(): HTMLElement[];
}

export function createTechnicalLogSettings(deps: TechnicalLogSettingsDeps): TechnicalLogSettings {
  let latest = 0;
  const health = createHealthSettings(deps);
  return {
    settingsGroups() {
      const setting = technicalLogGroup(() => deps.run(deps.backend.openTechnicalLogFolder()));
      // Une lecture lente d'une ouverture précédente ne montre rien dans la partie de la suivante.
      const mine = ++latest;
      deps.backend.technicalLogFolder().then(
        (folder) => mine === latest && setting.show({ kind: "shown", folder }),
        (error) =>
          mine === latest && setting.show({ kind: "unavailable", message: errorMessage(error) }),
      );
      deps.backend.appBuildInfo().then(
        (build) => mine === latest && setting.showBuild({ kind: "shown", build }),
        (error) =>
          mine === latest &&
          setting.showBuild({ kind: "unavailable", message: errorMessage(error) }),
      );
      return [setting.element, ...health.settingsGroups()];
    },
  };
}
