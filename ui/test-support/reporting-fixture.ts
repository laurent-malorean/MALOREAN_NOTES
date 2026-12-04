// Les réglages du reporting par défaut, pour les tests. Code de test seulement : la valeur par défaut est celle de
// Rust (`ReportingSettings::default`), l'interface la reçoit toujours de Rust et n'en redit aucune.
import type { ReportingSettingsItem } from "../src/bridge";
import { WEEKDAYS } from "../src/state/reporting";

/** Les réglages par défaut, comme ceux de Rust : `agenda52`, lundi, du lundi au vendredi. */
export function defaultReporting(): ReportingSettingsItem {
  return {
    folder: "agenda52",
    weekStart: "monday",
    activeDays: WEEKDAYS.slice(0, 5),
  };
}
