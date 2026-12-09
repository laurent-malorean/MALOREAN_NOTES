// Les modèles de Codex (fiche 0176) : ceux que Codex offre au compte, lus à l'ouverture de la
// colonne, avec leur nom affiché ; le réglage du tour est gardé d'un lancement à l'autre.
import type { CodexModelItem } from "../bridge";
import type { AssistantSettings, ModelCatalog } from "./assistant";
import { defaultModel, efforts, known, labelOf } from "./claude-input-bar";
import type { PreferenceStorage } from "./focus-preference";

const KEY = "malorean.codexSettings";

/** Un nom qui peut être celui d'un modèle de Codex (le moteur refuse les autres). */
const MODEL_NAME = /^[A-Za-z0-9._][A-Za-z0-9._-]{0,63}$/;

const NOTHING: AssistantSettings = { model: null, effort: null };

/** Le catalogue des modèles de Codex, à remplir par `known` quand Codex les a donnés. */
export interface CodexCatalog extends ModelCatalog {
  known(models: readonly CodexModelItem[]): void;
}

export function createCodexCatalog(): CodexCatalog {
  let listed: readonly CodexModelItem[] = [];
  const labelFor = (id: string) => listed.find((model) => model.id === id)?.label ?? id;
  return {
    known: (models) => {
      listed = models;
    },
    models: () => listed.map(({ id, label }) => ({ value: id, label })),
    text: ({ model, effort }, used) => {
      const shown = model ?? used;
      const modelText = shown === null ? defaultModel() : labelFor(shown);
      const effortText = labelOf(efforts(), effort);
      return effortText === undefined ? modelText : `${modelText} · ${effortText}`;
    },
    load: (storage: PreferenceStorage) => {
      try {
        const stored = Object(JSON.parse(String(storage.getItem(KEY)))) as Record<string, unknown>;
        const model = stored["model"];
        return {
          model: typeof model === "string" && MODEL_NAME.test(model) ? model : null,
          effort: known(efforts(), stored["effort"]),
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
