# 0123 — Le catalogue portugais du Brésil

Date : 29/11/2026. Spécification : `doc/specs/multilingue.md` (§ 9, étape 3). Complète la fiche 0122 (réglage « Langue » et catalogue anglais).

## Le catalogue

- **`locales/pt-BR/`** a exactement les clés et les paramètres de `locales/fr/` et `locales/en/` (la CI le refuse sinon, `scripts/controle-textes.mjs`), plus `reglages-langue-portugues-do-brasil` (« Português (Brasil) », écrit dans sa propre langue comme « Français » et « English », ajouté aux trois catalogues). Un seul mot par notion, celui de la table du § 11 de la spécification (colonne portugaise, à relire) ; le vocabulaire est celui d'une application Mac brésilienne (« Ajustes » pour les réglages, « Lixeira », « Arquivo / Editar / Visualizar » dans la barre des menus). Un libellé de menu ou de bouton prend une majuscule à la première lettre seulement, comme le Mac brésilien.
- **Pluriels** : `[one]` / `*[other]`, avec 0 et 1 au singulier (« 0 nota », « 1 nota », « 2 notas »), règle du portugais du Brésil dans `Intl.PluralRules` et donc dans Fluent.
- **Jour du mois** (`commun-jour-du-mois`) : seul le premier jour est écrit en ordinal (« 1º de dezembro », puis « 2 de dezembro »), comme on l'écrit au Brésil ; le portugais n'a pas de catégorie d'ordinal utile (`Intl.PluralRules` répond `other` pour tout jour), le texte choisit donc sur le jour lui-même, dans la branche `other` de la catégorie (les deux paramètres de `fr` et `en` restent ceux du texte).
- **Noms par défaut** : « Sem título » (`sem-titulo.md`) et « Diário » (dossier `diario`), dans le catalogue `fichiers.ftl` que Rust embarque (`CATALOGS` de `crates/domain/src/default_names.rs`). Une note neuve est reconnue sous ses trois noms (`sans-titre`, `untitled`, `sem-titulo`), dans toute langue de travail. Pour Rust, le code de la langue de travail est celui du catalogue, lu sans tenir compte de la casse (`pt-BR`, `PT-br`) ; `pt-PT` n'est pas un code du catalogue, c'est l'interface qui le ramène à `pt-BR` (langue automatique).
- **Pays de l'agenda 12** : `Intl.DisplayNames("pt-BR")` écrit leurs noms (« Alemanha ») ; la recherche d'un événement par son pays les réécrit en nom français avant de partir, comme en anglais (fiche 0122).
- **Textes d'une langue plus longue** : le portugais est la plus longue des trois langues. Deux textes du catalogue sont plus courts que leur traduction littérale parce que leur champ est étroit : la recherche dans toutes les notes (`commun-rechercher-dans-toutes-les-notes` = « Buscar nas notas », titre du champ de la barre du haut à 900 points de large, aussi nom de la commande) et le champ d'une étiquette (`etiquettes-ajouter` = « Etiqueta »). Les onglets des réglages ne passent plus à la ligne : un onglet tient sur une ligne et c'est la rangée qui passe à la ligne quand tous ne tiennent pas (`.settings-tabs`).

## La langue automatique

- Un Mac réglé sur `pt-BR`, sur `pt-PT` ou sur toute variante du portugais donne `pt-BR` (code exact, puis langue de base) ; une langue que le catalogue ne parle pas donne l'anglais (fiche 0122). Le choix « Português (Brasil) » est gardé comme les autres (`interface_language` accepte `pt-BR`, la liste des langues de Rust étant celle du catalogue des noms par défaut).

## Preuves

- Rust : `crates/domain/src/default_names.rs` (langues du catalogue, noms, reconnaissance), `crates/domain/tests/working_language.rs`, `crates/api/tests/ipc_commands/language.rs` (le choix `pt-BR` gardé).
- Interface : `ui/src/i18n/catalog-pt-br.test.ts` (langue reconnue, pluriels, noms par défaut), `dates.test.ts` (« 1º »), `countries.test.ts` (« Alemanha »), `interface-language.browser.test.ts` (la liste des langues).
- Parcours : `ui/e2e/portuguese.spec.ts` (écran principal, chaque onglet des réglages, menus, palette, création de chaque type de contenu, une erreur, une date), qui **échoue** si l'écran montre un texte français ou anglais du catalogue (`ui/e2e/foreign-texts.ts` : tout texte `fr` ou `en` d'une ligne, sans paramètre, de 4 lettres au moins, dont la valeur portugaise diffère de celle de sa clé et de celle de toute autre clé ; hors le nom du produit, l'espace de travail du faux Rust `Notes` et l'étape de CRM `Cancel`, qui sont des valeurs de fichier ou des noms de l'utilisateur) ; `ui/e2e/language.spec.ts` (choisir « Português (Brasil) », Automatique avec un Mac en `pt-BR` ou `pt-PT`).
- Mise en page : `ui/e2e/portuguese-layout.spec.ts` rejoue l'écran principal, chaque onglet des réglages, les menus, la palette, la fenêtre d'un nouveau contenu et la colonne Claude (vide, compte ouvert, après une réponse, carte des agents, Claude Code indisponible) en portugais, à 900, 1 100 et 1 500 points de large, et échoue au moindre texte coupé, débordant d'une boîte qui le découpe, sorti de la fenêtre, passé à la ligne (bouton, onglet, entrée de menu) ou tronqué dans un champ vide (`ui/e2e/layout-overflow.ts`).

## Hors de cette fiche

- Le premier jour de la semaine, le format `JJ/MM/AAAA` du sélecteur de date (fiche 0122) ; les noms de pays d'`Intl` non relus (fiche 0120).
