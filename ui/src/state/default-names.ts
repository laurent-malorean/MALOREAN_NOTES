// Les noms par défaut écrits dans les fichiers de l'utilisateur que l'interface doit connaître (fiche 0119) : le nom du
// journal (son dossier, le titre de son modèle). Rust les lit au catalogue dans la langue de travail ; il les donne
// au démarrage ([`useJournalNames`]). Avant, ou si Rust ne répond pas, le catalogue de l'interface fait foi.
import { t } from "../i18n";

let given: readonly string[] = [];

/** Prend les noms du journal que Rust a donnés : celui de la langue de travail d'abord, puis ceux des autres langues. */
export function useJournalNames(names: readonly string[]): void {
  given = names;
}

/** Le nom du journal dans la langue de travail : le dossier proposé et le titre du modèle créé. */
export function journalName(): string {
  return given[0] ?? t("fichiers-journal");
}

/** Les noms du journal de toutes les langues : le titre d'un modèle de journal écrit dans l'une d'elles se reconnaît. */
export function journalNames(): readonly string[] {
  return given.length > 0 ? given : [t("fichiers-journal")];
}
