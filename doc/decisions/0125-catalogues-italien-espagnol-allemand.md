# 0125 — Les catalogues italien, espagnol et allemand

Date : 29/11/2026. Spécification : `doc/specs/multilingue.md` (§ 9, étape 4 ; table des mots au § 11). Complète les fiches 0122 (réglage « Langue » et catalogue anglais) et 0123 (portugais du Brésil), dont elle suit la manière de faire : une langue de plus est surtout un dossier de textes.

## Ce qui est commun aux trois langues

- **`locales/<langue>/`** a exactement les clés et les paramètres de `locales/fr/` (la CI le refuse sinon, `scripts/controle-textes.mjs`), plus le nom de la langue dans sa propre langue (`reglages-langue-italiano`, `reglages-langue-espanol`, `reglages-langue-deutsch`), ajouté à tous les catalogues avec la langue. Un seul mot par notion, celui de la table du § 11 de la spécification (colonne de la langue, à relire) ; le vocabulaire est celui d'une application Mac de la langue.
- **Style** : tutoiement comme le Mac (italien « Scegli », espagnol neutre « Elige » sans « vosotros », allemand « du »). Un libellé de menu ou de bouton prend une majuscule à la première lettre seulement ; en allemand tout nom commun garde la sienne. Les termes de format (Markdown, MCP, `.md`), les noms de produits et les raccourcis ne changent pas.
- **Pluriels** : `[one]` pour 1, `*[other]` pour le reste, dont 0 (« 0 note », « 0 notas », « 0 Notizen »). Les grands nombres (`many` en espagnol et en italien pour un million) tombent sur la branche par défaut ; `catalog-languages.test.ts` joue 0, 1, 2, 21 et 1 000 000.
- **Une langue de plus ne demande que** : le dossier `locales/<langue>/`, une ligne dans `CATALOGS` (`crates/domain/src/default_names.rs`), son nom dans `names` (`ui/src/app/interface-language.ts`), une entrée de `LANGUAGES` dans `ui/e2e/languages.ts` et dans `ui/src/i18n/catalog-languages.test.ts`. Les parcours (`languages.spec.ts`, `languages-layout.spec.ts`, `language.spec.ts`) la rejouent d'après cette entrée : il n'y a pas de fichier de parcours par langue.
- **Parcours** : `foreign-texts.ts` compare maintenant l'écran à **toutes** les autres langues du catalogue (et plus seulement au français et à l'anglais) ; le Mac « dans une langue que l'application ne parle pas » du parcours de la langue automatique est désormais réglé en japonais (`ja-JP`), l'allemand étant parlé.
- **Langue automatique** : code exact puis langue de base (fiche 0122) : `it-CH` donne `it`, `es-MX` et `es-419` donneront `es`, `de-AT` et `de-CH` donneront `de`.
- **Noms par défaut** : reconnus dans toutes les langues du catalogue ; « Diario » est le nom du journal en italien et en espagnol (en portugais « Diário », distinct).
- **Pays de l'agenda 12** : `Intl.DisplayNames(<langue>)` écrit leurs noms (« Germania », « Alemania », « Deutschland ») ; la recherche d'un événement par son pays les réécrit en nom français avant de partir (fiche 0122).

## Italien

- **Mots** : « Impostazioni », « Cestino », menus « File Modifica Vista », « Annulla » (renoncer et défaire s'écrivent pareil, deux clés), « Elimina », « Sposta nel Cestino », « Riquadro comandi », « Quaderno di ricerca », « Mappa mentale », « Scheda » pour l'onglet, « Record » pour la fiche du CRM et « Card » pour la carte du canvas (« Scheda » est déjà l'onglet).
- **Jour du mois** : « 1º dicembre » pour le premier jour seulement, puis « 2 dicembre » (`Intl.PluralRules("it", { type: "ordinal" })` répond `many` pour 8, 11, 80… : le texte choisit sur le jour lui-même, comme en portugais). La touche Maj est « Maiusc ».
- **Noms par défaut** : « Senza titolo » (`senza-titolo.md`) et « Diario ».
- **Date et heure** : « 18 novembre 2026 alle 14:30 ».
- **Champs étroits** : la recherche dans toutes les notes (`commun-rechercher-dans-toutes-les-notes` = « Cerca nelle note », titre du champ de la barre du haut à 900 points) et le champ d'une étiquette (`etiquettes-ajouter` = « Etichetta ») sont plus courts que leur traduction littérale, comme en portugais. L'onglet d'une conversation de la colonne Claude passe de 9 à 10 rem (`--claude-tab-width`) pour que « Nuova conversazione » ne soit pas coupé ; le contrôle de mise en page (`languages-layout.spec.ts`) le garde.

## Preuves

- Rust : `crates/domain/src/default_names.rs` (langues du catalogue, noms, reconnaissance), `crates/domain/tests/working_language.rs`, `crates/api/tests/ipc_language.rs` (le choix gardé).
- Interface : `ui/src/i18n/catalog-languages.test.ts`, `dates.test.ts`, `countries.test.ts`, `language-choice.test.ts`, `interface-language.browser.test.ts`.
- Parcours : `ui/e2e/languages.spec.ts`, `ui/e2e/language.spec.ts`, `ui/e2e/languages-layout.spec.ts`.

## Hors de cette fiche

- Le premier jour de la semaine, le format de saisie du sélecteur de date, qui reste celui du catalogue (fiche 0122) ; les noms de pays d'`Intl` non relus (fiche 0120).
