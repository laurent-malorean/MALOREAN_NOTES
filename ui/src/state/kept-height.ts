// Une hauteur réglée en tirant une poignée de hauteur ; gardée d'un lancement à l'autre, la même pour tous les espaces
// de travail (comme la largeur d'un panneau). Le minimum et le maximum viennent de la mise en page : ici, seulement ce
// qui est gardé.
import type { PreferenceStorage } from "./focus-preference";

/**
 * Les hauteurs gardées : l'arborescence des dossiers, la zone du message de Claude Code et celle de Codex, la zone de saisie
 * des cahiers de recherche.
 */
export type HeightName =
  "folders-tree-height" | "claude-input-height" | "codex-input-height" | "notebook-entry-height";

export interface KeptHeight {
  /** La hauteur gardée, en pixels ; rien s'il n'y en a pas, si elle est illisible ou refusée. */
  load(): number | null;
  /** Garde la hauteur, arrondie au pixel ; sans effet si le stockage est refusé. */
  save(height: number): void;
  /** Oublie la hauteur gardée : la zone reprend la hauteur par défaut. */
  forget(): void;
}

export function keptHeight(storage: PreferenceStorage, name: HeightName): KeptHeight {
  const key = `malorean.${name}`;
  return {
    load: () => {
      try {
        const height = Number(storage.getItem(key));
        return Number.isFinite(height) && height > 0 ? height : null;
      } catch {
        return null;
      }
    },
    save: (height) => {
      try {
        storage.setItem(key, String(Math.round(height)));
      } catch {
        // Préférence de confort : la perdre n'empêche rien.
      }
    },
    forget: () => {
      try {
        storage.removeItem(key);
      } catch {
        // Préférence de confort : la perdre n'empêche rien.
      }
    },
  };
}
