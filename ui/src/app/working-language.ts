// La langue de travail de Rust (fiche 0119) : Rust écrit des noms par défaut dans les fichiers (« Sans titre »), il
// parle donc la langue de l'interface avant d'ouvrir un espace de travail. Une erreur est dite, jamais rejetée.
import type * as Bridge from "../bridge";
import { currentLanguage } from "../i18n";

export interface WorkingLanguageDeps {
  readonly bridge: Pick<typeof Bridge, "setWorkingLanguage">;
  readonly error: (error: unknown) => void;
}

/** Donne à Rust la langue de l'interface ; l'application se lance ensuite, que Rust l'ait prise ou non. */
export function fixWorkingLanguage(deps: WorkingLanguageDeps): Promise<void> {
  return deps.bridge
    .setWorkingLanguage(currentLanguage())
    .then(() => undefined)
    .catch(deps.error);
}
