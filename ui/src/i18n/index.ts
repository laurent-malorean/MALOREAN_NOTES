// L'interface parle par une seule fonction, `t(clé, paramètres)` : tout texte que voit l'utilisateur vient du catalogue
// (`locales/`, fiche 0110). Le catalogue est lu à la construction (import Vite) : aucun accès au disque au lancement.
// La langue se choisit au démarrage (changer de langue recharge la fenêtre : les textes sont lus à la construction des écrans).
import { CATALOG_FILES } from "./catalog-files";
import {
  type CatalogSources,
  createTranslator,
  languagesOf,
  REFERENCE_LANGUAGE,
  type TextParams,
  type Translator,
} from "./translator";

export type { CatalogSources, TextParams } from "./translator";
export { REFERENCE_LANGUAGE } from "./translator";

let sources: CatalogSources = CATALOG_FILES;
let translator: Translator = createTranslator(sources, REFERENCE_LANGUAGE);

/** Le texte d'une clé dans la langue de l'interface. Une clé inconnue du français est une erreur du code, jamais de l'utilisateur. */
export function t(key: string, params?: TextParams): string {
  return translator(key, params);
}

/** La langue de l'interface. */
export function currentLanguage(): string {
  return translator.language;
}

/** Les langues que le catalogue sait parler (celles de `locales/`), dans l'ordre alphabétique. */
export function supportedLanguages(): string[] {
  return languagesOf(sources);
}

/** Change la langue de l'interface : les textes lus ensuite sont dans cette langue. */
export function setLanguage(language: string): void {
  translator = createTranslator(sources, language);
}

/** Remplace le catalogue (les tests y mettent un catalogue réduit) ; sans argument, remet celui de `locales/`. */
export function useCatalog(replacement: CatalogSources = CATALOG_FILES): void {
  sources = replacement;
  translator = createTranslator(sources, translator.language);
}
