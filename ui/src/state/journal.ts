// Journal : son dossier et la création de la note du jour au lancement, gardés pour chaque
// espace de travail, et le modèle dont part la note du jour.
import type { WorkspaceNoteItem } from "../bridge";
import { journalName, journalNames } from "./default-names";
import type { PreferenceStorage } from "./focus-preference";
import { templatesIn } from "./templates-folder";

const KEY = "malorean.journal:";

export interface JournalSettings {
  /** Le dossier du journal, créé au besoin. */
  readonly folder: string;
  /** Vrai si la note du jour est ouverte (et créée au besoin) au lancement. */
  readonly atLaunch: boolean;
}

/** Les réglages par défaut : le dossier porte le nom du journal dans la langue de travail (fiche 0119). */
export function defaultJournal(): JournalSettings {
  return { folder: journalName(), atLaunch: true };
}

/** Les réglages du journal de cet espace de travail ; ceux par défaut pour ce qui manque ou est illisible. */
export function loadJournal(storage: PreferenceStorage, workspace: string): JournalSettings {
  const defaults = defaultJournal();
  try {
    // Rien de gardé donne `null`, qui ne se décompose pas : les réglages par défaut, plus bas.
    const stored = JSON.parse(String(storage.getItem(KEY + workspace))) as Record<string, unknown>;
    const { folder, atLaunch } = stored;
    return {
      folder: typeof folder === "string" && folder !== "" ? folder : defaults.folder,
      atLaunch: typeof atLaunch === "boolean" ? atLaunch : defaults.atLaunch,
    };
  } catch {
    return defaults;
  }
}

/** Garde les réglages du journal de cet espace de travail ; sans effet si le stockage est refusé. */
export function saveJournal(
  storage: PreferenceStorage,
  workspace: string,
  settings: JournalSettings,
): void {
  try {
    storage.setItem(KEY + workspace, JSON.stringify(settings));
  } catch {
    // Confort : les perdre redonne seulement les réglages par défaut.
  }
}

/** Le modèle de la note du jour : la note titrée du nom du journal (dans une langue du catalogue) du dossier des modèles, s'il y en a une. */
export function journalTemplate(
  notes: readonly WorkspaceNoteItem[],
  templatesFolder: string,
): string | null {
  const template = templatesIn(notes, templatesFolder).find((n) =>
    journalNames().includes(n.title),
  );
  return template?.path ?? null;
}
