// Les fichiers du catalogue de textes (`locales/<langue>/<module>.ftl`, fiche 0110), lus à la construction : Vite les
// range dans l'application, aucun accès au disque au lancement. Le test de mutation (Stryker) ne touche pas ce fichier :
// `import.meta.glob` n'accepte que des arguments écrits en toutes lettres.
import type { CatalogSources } from "./translator";

export const CATALOG_FILES: CatalogSources = import.meta.glob<string>("@locales/*/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});
