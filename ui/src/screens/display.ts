// Réglages d'affichage : posés sur l'interface, que le thème traduit en polices, tailles et couleurs.
import type { PreferenceStorage } from "../state/focus-preference";
import { loadSettings, type Appearance, type Settings } from "../state/settings";

/** Claire ou sombre : en « Système », comme le Mac. */
export function resolvedAppearance(appearance: Appearance, systemDark: boolean): "light" | "dark" {
  if (appearance === "system") return systemDark ? "dark" : "light";
  return appearance;
}

/** Pose les réglages d'affichage sur `root` ; le thème (theme.css) fait le reste. */
export function showDisplay(root: HTMLElement, settings: Settings, systemDark: boolean): void {
  root.dataset.font = settings.font;
  root.dataset.textSize = settings.textSize;
  root.dataset.textWidth = settings.textWidth;
  root.dataset.appearance = resolvedAppearance(settings.appearance, systemDark);
}

/** Au démarrage, avant le premier affichage : pose l'apparence gardée, pour qu'aucun thème clair ne passe avant le sombre. */
export function startAppearance(
  root: HTMLElement,
  storage: PreferenceStorage,
  systemDark: boolean,
): void {
  root.dataset.appearance = resolvedAppearance(loadSettings(storage).appearance, systemDark);
}
