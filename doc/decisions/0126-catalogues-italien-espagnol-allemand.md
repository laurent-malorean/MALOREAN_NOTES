# 0126 — Les catalogues italien, espagnol et allemand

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

## Espagnol

- **Espagnol neutre** : tutoiement et impératif comme macOS (« Elige », « Escribe »), jamais « vosotros » ni « vos » ; pas de régionalisme (« Mac », pas « ordenador » ni « computadora »). La langue automatique donne `es` pour `es-ES`, `es-MX`, `es-419`, `es-AR`… (langue de base).
- **Mots** : « Ajustes » (macOS en Espagne ; « Configuración » en Amérique latine : à relire), « Papelera », menus « Archivo Edición Visualización Ventana », « Deshacer » (défaire) et « Cancelar » (renoncer), « Eliminar », « Mover a la Papelera », « Paleta de comandos », « Cuaderno de investigación », « Pantalla » pour l'onglet « Affichage » (« Visualización » est déjà le menu de présentation), « Finalizar » pour clore (« Cerrar » est fermer), « Ficha » pour la fiche du CRM, « Tarjeta » pour la carte du canvas.
- **Jour du mois** : pas d'ordinal, le jour est écrit seul (« 1 de diciembre », « 2 de diciembre ») ; le texte garde ses deux paramètres comme en portugais. Les dates d'événement s'assemblent avec « de » et « al » (« 5 al 11 de octubre de 2026 »).
- **Noms par défaut** : « Sin título » (`sin-titulo.md`) et « Diario » (le même nom que l'italien : un seul dossier de journal reconnu pour les deux).
- **Pluriels** : `[one]` pour 1, `*[other]` pour le reste (0 compris) ; un million est `many` pour `Intl.PluralRules("es")` et tombe sur la branche par défaut (« 1000000 notas », testé).
- **Champs étroits** : « Buscar en notas » (champ de recherche de la barre du haut à 900 points) et « Etiqueta » (champ d'une étiquette), plus courts que leur traduction littérale ; le reste tient aux trois largeurs de `languages-layout.spec.ts`.
- **Date et heure** : « 18 de noviembre de 2026 a las 14:30 » ; à une heure du matin on lirait « a las 1:00 » au lieu de « a la 1:00 » : accepté.

## Allemand

- **Style** : « du » comme macOS (« Wähle », « Gib … ein »). Tout nom commun garde sa majuscule (« Neue Notiz », « Notiz in den Papierkorb legen ») ; les composés prennent le trait d'union quand l'un des mots est un sigle ou un nom étranger (« MCP-Server », « App-Werkzeuge »).
- **Mots** : « Einstellungen », « Papierkorb », menus « Datei Bearbeiten Darstellung Fenster », « Widerrufen » (défaire) et « Abbrechen » (renoncer), « Löschen », « In den Papierkorb legen », « Sichern » (enregistrer, comme macOS), « Tag » pour l'étiquette, « Befehlspalette », « Forschungsheft » pour le cahier de recherche, « Mindmap », « Datensatz » pour la fiche du CRM, « Anzeige » pour l'onglet « Affichage » (« Darstellung » est le menu de présentation), « KI » pour l'IA, « Abschließen » pour clore, « Veranstaltung » pour l'événement de l'agenda 12.
- **Jour du mois** : le jour est écrit seul (`commun-jour-du-mois` sans point) ; le point d'ordinal vient d'`Intl` dans « 1. Dezember 2026 » et est écrit par les textes `agenda-date-…` (« 5.–11. Oktober 2026 », « 30. Januar – 2. Februar 2027 » : `agenda-date-intervalle` reçoit deux dates déjà écrites, il ne met pas de point). `ui/src/state/agenda-12-dates.test.ts` joue les dates d'un événement avec le vrai catalogue de chaque langue. La touche Maj est « Umschalt ».
- **Noms par défaut** : « Ohne Titel » (`ohne-titel.md`) et « Tagebuch » pour le journal (« Journal » est celui du français et de l'anglais).
- **Pluriels** : « 0 Notizen », « 1 Notiz », « 2 Notizen ».
- **Date et heure** : « 18. November 2026 um 14:30 ».
- **Champs étroits** : « Notizen suchen » (champ de recherche de la barre du haut à 900 points) et « Tag » (champ d'une étiquette) ; le reste tient aux trois largeurs de `languages-layout.spec.ts`.
- **Parcours** : un mot d'une autre langue qui est aussi un mot de la langue jouée n'est pas une fuite (`foreign-texts.ts` compare aux mots des textes de la langue : « alle » est allemand et italien, « Medium » anglais et allemand).

## Preuves

- Rust : `crates/domain/src/default_names.rs` (langues du catalogue, noms, reconnaissance), `crates/domain/tests/working_language.rs`, `crates/api/tests/ipc_commands/language.rs` (le choix gardé).
- Interface : `ui/src/i18n/catalog-languages.test.ts`, `dates.test.ts`, `countries.test.ts`, `language-choice.test.ts`, `ui/src/state/agenda-12-dates.test.ts`, `interface-language.browser.test.ts`.
- Parcours : `ui/e2e/languages.spec.ts`, `ui/e2e/language.spec.ts`, `ui/e2e/languages-layout.spec.ts`.

## Hors de cette fiche

- Le premier jour de la semaine, le format de saisie du sélecteur de date, qui reste celui du catalogue (fiche 0122) ; les noms de pays d'`Intl` non relus (fiche 0120).
