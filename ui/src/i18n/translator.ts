// Le traducteur : lit le catalogue de textes (`locales/<langue>/<module>.ftl`, format Fluent, fiche 0110) et rend le
// texte d'une clé, avec ses paramètres et ses pluriels, dans la langue de l'interface. Un texte absent de la langue
// retombe sur le français, la langue de référence : jamais une clé nue ni un blanc (spécification multilingue, § 5).
import { FluentBundle, FluentResource } from "@fluent/bundle";

/** Les valeurs qu'un texte reçoit : un nom, un nombre. Le texte les nomme `{ $nom }`. */
export type TextParams = Readonly<Record<string, string | number>>;

/** Les fichiers du catalogue : le chemin de chaque fichier `.ftl` (`…/locales/fr/commun.ftl`) et son contenu. */
export type CatalogSources = Readonly<Record<string, string>>;

/** Le texte d'une clé : `translate("commun-annuler")`, `translate("notes-compte", { nombre: 2 })`. */
export interface Translator {
  (key: string, params?: TextParams): string;
  /** La langue demandée (la langue de référence si le catalogue n'a pas celle-là). */
  readonly language: string;
}

/** La langue de référence : tout texte manquant ailleurs s'affiche dans celle-là. */
export const REFERENCE_LANGUAGE = "fr";

const CATALOG_FILE = /\/locales\/([^/]+)\/([^/]+)\.ftl$/;

/** Les langues que le catalogue sait parler, dans l'ordre alphabétique. */
export function languagesOf(sources: CatalogSources): string[] {
  const found = Object.keys(sources).map((path) => CATALOG_FILE.exec(path)?.[1]);
  return [
    ...new Set(found.filter((language): language is string => language !== undefined)),
  ].sort();
}

/** Tous les fichiers d'une langue, lus ensemble : deux fichiers qui portent la même clé sont une erreur. */
function bundleOf(language: string, sources: CatalogSources): FluentBundle {
  // Sans les marques d'isolation de Fluent : elles ne servent qu'aux langues écrites de droite à gauche, hors périmètre.
  const bundle = new FluentBundle(language, { useIsolating: false });
  for (const [path, text] of Object.entries(sources)) {
    if (CATALOG_FILE.exec(path)?.[1] !== language) continue;
    const errors = bundle.addResource(new FluentResource(text));
    if (errors.length > 0) throw new Error(`text catalog ${path}: ${messagesOf(errors)}`);
  }
  return bundle;
}

function messagesOf(errors: readonly Error[]): string {
  return errors.map((error) => error.message).join(" ; ");
}

/** Le texte d'une clé dans ce bundle, ou rien si la clé n'y est pas. Une valeur manquante est une erreur. */
function format(bundle: FluentBundle, key: string, params: TextParams | undefined): string | null {
  const value = bundle.getMessage(key)?.value;
  if (!value) return null;
  const errors: Error[] = [];
  const text = bundle.formatPattern(value, params, errors);
  if (errors.length > 0)
    throw new Error(`text "${key}" (${bundle.locales[0]}): ${messagesOf(errors)}`);
  return text;
}

/** Le traducteur d'une langue : le français prend le relais pour tout texte qu'elle n'a pas. */
export function createTranslator(sources: CatalogSources, language: string): Translator {
  const bundles = [bundleOf(language, sources), bundleOf(REFERENCE_LANGUAGE, sources)];
  const translate = (key: string, params?: TextParams): string => {
    for (const bundle of bundles) {
      const text = format(bundle, key, params);
      if (text !== null) return text;
    }
    throw new Error(`unknown text key: "${key}"`);
  };
  return Object.assign(translate, { language });
}
