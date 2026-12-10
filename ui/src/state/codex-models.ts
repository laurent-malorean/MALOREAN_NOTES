// Les modèles de Codex (fiche 0176) : ceux que Codex offre au compte, lus à l'ouverture de la
// colonne, avec leur nom affiché et les niveaux d'effort que chacun déclare (« Ultra » pour
// certains) ; le réglage du tour est gardé d'un lancement à l'autre.
import type { CodexEffortItem, CodexModelItem } from "../bridge";
import { t } from "../i18n";
import type { AssistantSettings, ModelCatalog, SettingChoice } from "./assistant";
import { defaultModel, efforts, known, labelOf } from "./claude-input-bar";
import type { PreferenceStorage } from "./focus-preference";

const KEY = "malorean.codexSettings";

/** Un nom qui peut être celui d'un modèle de Codex (le moteur refuse les autres). */
const MODEL_NAME = /^[A-Za-z0-9._][A-Za-z0-9._-]{0,63}$/;

const NOTHING: AssistantSettings = { model: null, effort: null };

/** Tous les niveaux d'effort de Codex, du plus bas au plus haut : ceux de Claude, puis « Ultra ». */
const allEfforts = (): readonly SettingChoice<CodexEffortItem>[] => [
  ...efforts(),
  { value: "ultra", label: t("codex-effort-ultra") },
];

/** Le catalogue des modèles de Codex, à remplir par `known` quand Codex les a donnés. */
export interface CodexCatalog extends ModelCatalog {
  known(models: readonly CodexModelItem[]): void;
}

export function createCodexCatalog(): CodexCatalog {
  let listed: readonly CodexModelItem[] = [];
  const labelFor = (id: string) => listed.find((model) => model.id === id)?.label ?? id;
  /** Les niveaux que déclare le modèle `model` ; les cinq communs pour le modèle par défaut ou un modèle qui n'en déclare aucun. */
  const effortsOf = (model: string | null) => {
    const declared = listed.find(({ id }) => id === model)?.efforts ?? [];
    const choices = allEfforts().filter(({ value }) => declared.includes(value));
    return choices.length === 0 ? efforts() : choices;
  };
  return {
    known: (models) => {
      listed = models;
    },
    models: () => listed.map(({ id, label }) => ({ value: id, label })),
    efforts: effortsOf,
    settled: (settings) => {
      const offered = effortsOf(settings.model);
      if (settings.effort === null || offered.some(({ value }) => value === settings.effort))
        return settings;
      // Le plus proche en dessous du niveau choisi (« Ultra » devient « Max »), sinon le plus bas proposé.
      const rank = (effort: CodexEffortItem) =>
        allEfforts().findIndex(({ value }) => value === effort);
      const chosen = rank(settings.effort);
      const below = offered.filter(({ value }) => rank(value) < chosen);
      return { ...settings, effort: (below.at(-1) ?? offered[0])?.value ?? null };
    },
    text: ({ model, effort }, used) => {
      const shown = model ?? used;
      const modelText = shown === null ? defaultModel() : labelFor(shown);
      const effortText = labelOf(allEfforts(), effort);
      return effortText === undefined ? modelText : `${modelText} · ${effortText}`;
    },
    load: (storage: PreferenceStorage) => {
      try {
        const stored = Object(JSON.parse(String(storage.getItem(KEY)))) as Record<string, unknown>;
        const model = stored["model"];
        return {
          model: typeof model === "string" && MODEL_NAME.test(model) ? model : null,
          effort: known(allEfforts(), stored["effort"]),
        };
      } catch {
        return NOTHING;
      }
    },
    save: (storage, settings) => {
      try {
        if (settings.model === null && settings.effort === null) storage.removeItem(KEY);
        else storage.setItem(KEY, JSON.stringify(settings));
      } catch {
        // Préférence de confort : la perdre n'empêche rien.
      }
    },
  };
}
