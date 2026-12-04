// L'état des composants et le diagnostic local dans les réglages (fiche 0169), côté application : la vérification se fait à la demande
// seulement (quand la catégorie « Journal technique » est montrée, ou par « Vérifier »), jamais en arrière-plan. Rust décide de
// chaque état ; l'écran l'affiche. Une réponse qui revient après une demande plus récente, ou après la fermeture des réglages,
// est ignorée. Le diagnostic est montré en entier avant que l'utilisateur l'enregistre où il veut ; rien n'est envoyé.
import type * as Bridge from "../bridge";
import { errorMessage } from "../bridge/error-message";
import { t } from "../i18n";
import { CATEGORY_SHOWN } from "../state/settings-categories";
import { componentHealthGroup } from "../screens/component-health-setting";
import { diagnosticGroup } from "../screens/diagnostic-setting";
import type { Messages } from "./messages";

export interface HealthSettingsDeps extends Pick<Messages, "run" | "show"> {
  readonly backend: Pick<typeof Bridge, "componentsHealth" | "buildDiagnostic" | "saveDiagnostic">;
}

export interface HealthSettings {
  /** Les parties « État des composants » et « Diagnostic local », refaites à chaque ouverture des réglages. */
  settingsGroups(): HTMLElement[];
}

export function createHealthSettings(deps: HealthSettingsDeps): HealthSettings {
  return {
    settingsGroups() {
      let health = 0;
      let diagnostic = 0;
      const components = componentHealthGroup(() => check());
      const report = diagnosticGroup(
        () => prepare(),
        (text) => save(text),
      );
      // Une réponse n'est montrée que si c'est la dernière demande et si la partie est encore à l'écran.
      const current = (mine: number, latest: number, part: HTMLElement) =>
        mine === latest && part.isConnected;
      const check = () => {
        const mine = ++health;
        components.show({ kind: "checking" });
        deps.backend.componentsHealth().then(
          (items) =>
            current(mine, health, components.element) && components.show({ kind: "shown", items }),
          (error) =>
            current(mine, health, components.element) &&
            components.show({ kind: "unavailable", message: errorMessage(error) }),
        );
      };
      const prepare = () => {
        const mine = ++diagnostic;
        report.show({ kind: "preparing" });
        deps.backend.buildDiagnostic().then(
          (text) =>
            current(mine, diagnostic, report.element) && report.show({ kind: "shown", text }),
          (error) =>
            current(mine, diagnostic, report.element) &&
            report.show({ kind: "unavailable", message: errorMessage(error) }),
        );
      };
      const save = (text: string) =>
        deps.run(
          deps.backend.saveDiagnostic(text).then((path) => {
            if (path !== null) deps.show(t("reglages-diagnostic-enregistre", { chemin: path }));
          }),
        );
      components.element.addEventListener(CATEGORY_SHOWN, check);
      return [components.element, report.element];
    },
  };
}
