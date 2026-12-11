# Audit des exceptions aux règles

Révision de départ : `cdc70620` (branche `audit-exceptions`, 04/12/2026). Objectif : zéro exception injustifiée, zéro exception inutile, zéro exception critique dissimulée. Ce n'est pas « zéro exception » : la plupart sont légitimes. Le contrôle automatique (`scripts/controle-exceptions.mjs`) garantit qu'un motif existe, pas qu'il est juste ni que l'exception est encore nécessaire : cet audit vérifie les deux. Règle : `doc/developpement/code.md`, « Toute exception à une règle porte son motif écrit ».

## Méthode

- **Inventaire** : `node scripts/controle-exceptions.mjs --inventaire` (186 exceptions au départ, toutes avec motif). Chaque exception a ensuite été listée une à une (fichier, ligne, forme) en réutilisant le code du contrôle, sans second outil d'inventaire versionné. Les listes d'exceptions des gardiens (graphe des crates, écritures de notes, tabulation, boutons, échelles du thème, doublons de textes, attaques MCP) et les réglages que l'inventaire ne compte pas ont été lus à la main.
- **Test de nécessité** : l'exception est retirée, le contrôle qu'elle excepte est rejoué, et l'on regarde s'il échoue. Un contrôle qui passe encore sans elle la rend inutile. Chaque essai a été fait sur une copie modifiée de l'arbre, puis annulé ; seuls les retraits prouvés sont gardés.
- **Évaluation des motifs** : un motif doit dire pourquoi l'exception est légitime (besoin, périmètre, protection qui reste, condition de retrait).
- **Commandes mesurées** : Clippy sur tout l'espace de travail (`--workspace --all-targets --all-features -- -D warnings`, 48 s), chaque gardien de script, ESLint et Prettier de l'interface, `cargo deny check advisories`, `cargo mutants --list` avec et sans les exclusions, `cargo test -p app --test attaque_mcp` (44 tests, 95 s), Stryker sur les seuls endroits des directives.

## Chiffres avant et après

Inventaire du contrôle (par famille) :

- Rust, lint levé : 108 puis 102 (6 retirées).
- Interface, lint ou compilateur désactivé : 7 puis 5 (2 retirées).
- Test ignoré : 3 puis 3.
- Couverture exclue : 3 puis 3.
- Mutation exclue : 55 puis 52 (3 retirées).
- Autre contrôle assoupli : 10 puis 9 (1 retirée).
- Total : 186 puis 174, tous avec motif.

Hors inventaire (listes propres à des gardiens, toutes avec motif par ligne et refusées si périmées) : graphe des crates 11, écritures de notes 5, tabulation 4, attaques MCP 3, doublons de textes 22, boutons 0, échelles du thème 0 : 45 lignes, inchangées. Ces listes se contrôlent elles-mêmes, voir « Preuves de nécessité ».

## Classement

- **Architecturale permanente** : les tableaux à une ligne par variante (`commands.rs`, `error_text.rs`, `too_many_lines`) ; l'horloge réelle (`disallowed_methods`, 5 sites, seul endroit qui lit l'heure) ; le banc de mesure en ligne de commande (`print_stdout`, `print_stderr`) ; `unsafe_code` de `crates/api/src/pdf.rs` (chaque bloc a son `// SAFETY:`) ; les effets système hors d'`infrastructure` des gardiens (`build.rs`, `essai.rs`, `main.rs`, essais de l'application) ; les enveloppeurs du port `NoteStore` ; `expect_used` du catalogue embarqué (2 sites du domaine).
- **Outillage de test** : les 85 `#![expect(clippy::unwrap_used, …)]` et les trois lignes `allow-*-in-tests` de `clippy.toml` ; les doubles de test exclus de la mutation ; les deux tests ignorés qui demandent un micro ou 470 Mo ; la capture du guide (`test.skip` sur `MAQUETTES`) ; `@vite-ignore` du chargement d'un scénario d'essai ; `ts-expect-error` des deux tests de typage.
- **Imposée par la plateforme** : `choose_export_file`, `choose_workspace_folder`, `open_voice_privacy_settings` (le simulateur de Tauri n'a ni fenêtre de choix ni ouverture) ; `unsafe_code` d'AppKit et de WebKit.
- **Imposée par une dépendance** : l'avis `RUSTSEC-2024-0436` (`paste`, via `gemm`, via `candle`) ; `import.meta.glob` du catalogue (Stryker) ; (les `SC2086` de ShellCheck, `MUTANTS_BIN` et `flags` valant plusieurs mots, ont été retirés le 04/12 : tableaux).
- **Équivalente par construction** (mutation de l'interface) : 43 directives `Stryker disable` restantes. Chacune écarte une erreur introduite qui ne change aucun comportement (garde que TypeScript exige pour un accès indexé, optimisation qui donne le même affichage plus lentement, position au bord d'une boîte). 41 ont au moins un survivant au test de nécessité (voir plus bas) ; 2 (`screen-view.ts` et `tables.ts`, ligne 39) n'ont que des mutants jamais exécutés par un test, parce que la branche est impossible.
- **Temporaire** : l'avis `paste` (condition de retrait écrite : `candle` ou `gemm` s'en passe).
- **Héritée, devenue inutile** (retirées) : voir la section suivante.
- **Masque une dette ou un risque** : voir « À décider » et « Exceptions que l'inventaire ne voit pas ».

## Exceptions retirées, avec la preuve

- **Six `#[expect(clippy::cast_…)]` sur des lints non activés** (`meaning_vector.rs`, `ranking.rs`, `mesure_performance/random.rs`, `claude_stream.rs` pour deux lints, `tiny_model.rs` pour deux sites). Le projet n'active pas la famille `pedantic` ; `cast_possible_truncation`, `cast_precision_loss` et `cast_sign_loss` n'y sont jamais en erreur, donc ces attributs n'exceptaient rien (un `expect` allume lui-même le lint pour sa portée, et rustc ne le trouve donc pas « inutile »). L'explication de chaque conversion est gardée en commentaire. Preuve : Clippy de tout l'espace de travail passe, exit 0 (48 s au départ, exit 0 après retrait).
- **Trois directives `Stryker disable` dont toutes les erreurs introduites sont attrapées sans elles** : `activeColumn` (`ui/src/state/columns.ts`, 5 attrapées sur 5 ; un appel `find(…) ?? list[0]`), `typingListener` (`editor.ts`, `some` devenu `every` : attrapée), `follow` (`link-click.ts`, `{ once: true }` : 2 attrapées sur 2). Preuve : deux passages de Stryker sur ces lignes, aucun survivant ni mutant non couvert.
- **Quatre directives trop larges réduites** : `disable all` de `needsRebuild` (`plugin.ts`) et de `rebuildIfNeeded` (`tables.ts`) ne gardent plus que `ConditionalExpression` (11 et 9 autres mutants étaient attrapés : l'exception les cachait) ; `note-links.ts` et `status-bar.ts` perdent l'opérateur qui ne survit pas (`LogicalOperator`, `EqualityOperator`). Preuve : même passage, aucun survivant.
- **`ignores` d'ESLint pour `src/bridge/generated/` et `node_modules/`** (le premier pour les types fabriqués par ts-rs, le second déjà ignoré par défaut) : ESLint de l'interface passe sans (exit 0, 0 problème). Le dossier généré est versionné (123 fichiers) et respecte déjà les règles ; si une version de ts-rs produisait un fichier refusé, l'exception reviendrait avec son motif.
- **`ignores: ["**/*.test.ts"]` de la règle d'import des composants de base** (`ui/eslint.config.js`) : aucun test de composant de base ne monte un écran ; sans l'exception ESLint passe (exit 0). La même exception reste nécessaire pour les composants assemblés (7 erreurs sans elle). La règle est donc plus stricte qu'avant pour les tests des composants de base ; le commentaire et `design-system.md` le disent.
- **`node_modules/` de `ui/.prettierignore`** : Prettier ignore ce dossier de lui-même ; `prettier --check .` passe sans (exit 0).

## Preuves de nécessité des exceptions gardées

- **Lints Rust** : tout `#[expect]` d'un lint actif est déjà vérifié par `unfulfilled_lint_expectations` sous `-D warnings` (Clippy passe sur tout l'espace de travail, donc chacun sert). Les trois réglages de `clippy.toml` sont nécessaires : sans `allow-unwrap-in-tests`, 2 208 erreurs ; sans `allow-expect-in-tests`, 7 ; sans `allow-panic-in-tests`, 20 (ce sont de vrais `unwrap`, `expect` et `panic!` de tests).
- **Gardiens à listes d'exceptions** : chaque ligne retirée seule fait échouer son gardien : graphe des crates (11 sur 11), écritures de notes (5 sur 5), tabulation (4 sur 4), doublons de textes (22 sur 22). Attaques MCP : sans les trois lignes (`search_notes.folder`, `list_versions.path`, `remove_favorite.path`), les deux tests de chemins piégés échouent (le résultat vide ou « rien à retirer » est accepté pour 7 chemins de liens symboliques par outil) ; ces trois outils n'écrivent rien et ne sortent pas de l'espace.
- **Exclusions de mutation de Rust** : `cargo mutants --list` donne 6 743 erreurs avec les exclusions, 7 450 sans : 707 écartées par `testing/**` (les fichiers de faux et de contrats de `testing/`, rien d'autre : aucun code utilisé hors tests) et 7 par `exclude_re` (2 dans `workspaces.rs`, 2 dans `export.rs`, 1 dans `voice.rs`, et 2 dans `crates/app/src/essai.rs` par collision de nom, crate non mutée).
- **Exclusions de mutation de l'interface** (7 lignes de configuration) : `src/main.ts`, `src/entry.ts` et `src/essai/index.ts` ne sont chargés par aucun test unitaire : Stryker refuse de démarrer (« No tests were executed »). `src/i18n/catalog-files.ts` : avec lui à muter, plus aucun fichier de test ne se charge (le motif disait seulement qu'une erreur ne se construisait pas ; l'effet réel est plus fort et le motif le dit maintenant). Tests et types générés : sans code à muter. Scénarios d'essai : 20 fichiers exécutés seulement dans la vraie fenêtre.
- **Directives `Stryker disable`** : toutes les 46 ont été rejouées sans leur directive (Stryker sur les lignes visées, 239 erreurs introduites). Résultat : 3 inutiles (retirées), 4 trop larges (réduites), 2 réductions essayées puis non retenues (résultat instable, voir « Limites »), les autres nécessaires : au moins une erreur survit ou n'est jamais exécutée.
- **Avis de dépendance** : sans l'`ignore`, `cargo deny check advisories` échoue (`paste` est toujours dans l'arbre de `candle-core`).
- **ESLint** : sans `ignores: ["src/i18n/**", "**/*.test.ts"]` de `no-restricted-syntax`, 15 erreurs (9 sans la seule partie `src/i18n/**`, 1 sans la seule partie des tests) ; sans `max-lines-per-function: off` des tests, 266 erreurs ; sans `ignores` des tests pour les composants assemblés, 7 erreurs ; sans `.prettierignore` de `src/bridge/generated/` ou de `test-support/essai/`, un fichier de chacun échoue.

Non rejoués : `coverage.exclude` de Vitest (la couverture complète passe par `scripts/ci.sh`), `COVERAGE_IGNORED` de `scripts/ci.sh` (idem), l'exception d'`istanbul ignore` d'un `default: never` (une branche impossible), les 5 `shellcheck disable` (retirés depuis, le 04/12).

## Motifs réécrits

- `clippy.toml` (3 lignes) : le motif dit maintenant le périmètre (le code d'un test seulement) et la protection qui reste (le lint est en erreur dans tout le code de production).
- `scripts/exceptions-de-configuration.txt` : `main.ts`, `entry.ts`, `catalog-files.ts` et `essai/index.ts` (voir plus haut pour la raison mesurée).
- `ui/vite.config.ts` : `coverage.exclude` ne citait que l'essai ; il dit maintenant aussi pourquoi `main.ts`, `entry.ts` et les types générés n'ont pas de couverture.
- `scripts/ci.sh` : `COVERAGE_IGNORED` (`crates/app/src/main.rs`).
- `.cargo/mutants.toml` : `exclude_re` dit son périmètre mesuré, la collision de noms avec `essai.rs` et sa condition de retrait.
- `ui/eslint.config.js` : le commentaire de la règle d'import des composants et le motif de l'exception restante.
- `ui/src/editor/live-preview/preview.ts` n'a pas été touché (voir « Limites »).

### Motifs déduits sans certitude (à relire)

Écrits à partir du code voisin et de la documentation, sans avoir été confirmés par l'auteur :

- `scripts/exceptions-de-configuration.txt`, entrée `src/entry.ts` : « l'enchaînement se joue dans `ui/e2e/language.spec.ts` ». J'ai vérifié que ce fichier existe et qu'il joue le choix de langue ; je n'ai pas lu ses scénarios un à un pour confirmer qu'il couvre l'ordre langue puis apparence.
- `scripts/exceptions-de-configuration.txt`, entrée `src/main.ts` : le renvoi à `MAX_UI_ASSEMBLY_LINES` (150 lignes, `scripts/ci.sh`) est vérifié ; « il se joue dans les parcours complets » reprend l'ancien motif.
- `scripts/exceptions-de-configuration.txt`, entrée `src/essai/index.ts` : « sa logique est testée et mutée à part » reprend le motif de `vite.config.ts` ; les fichiers `runner`, `png`, `conduct` et `wait` ont bien leurs tests.
- `scripts/ci.sh`, `COVERAGE_IGNORED` : « se joue dans l'essai de l'application réelle » est déduit (l'essai lance le vrai programme) ; « sans test automatique propre » vient de la fiche 0059.
- `clippy.toml` : « l'exception ne couvre que le code d'un `#[test]` ou d'un module de test » est le comportement documenté de Clippy ; mesuré par les trois essais ci-dessus.
- Entrée `catalog-files.ts` : la cause (l'instrumentation de Stryker réécrit les arguments d'`import.meta.glob`) est déduite du symptôme mesuré (échec de chargement de tous les tests quand le fichier est muté) ; je n'ai pas lu le code de l'instrumenteur.

### Relecture des motifs déduits (09/12/2026)

Chaque motif ci-dessus a été vérifié contre le code et l'historique ; aucune exception n'est devenue inutile (aucun test unitaire ne charge `main.ts`, `entry.ts` ni `essai/index.ts` ; `catalog-files.ts` reste nécessaire).

- `src/entry.ts` : **corrigé**. `ui/e2e/language.spec.ts` ne joue que la langue ; l'enchaînement se joue dans chaque parcours complet, puisque `ui/e2e/app.html` charge ce fichier, et l'apparence gardée est relue après un rechargement dans `ui/e2e/settings-appearance.spec.ts`. Le compte de 23 lignes est exact.
- `src/main.ts` : **précisé**. Il est chargé par `entry.ts` (`import("./main")`), donc par chaque parcours complet ; 133 lignes aujourd'hui, sous le plafond de 150.
- `src/essai/index.ts` : **précisé**. Les fichiers qu'il appelle et qui portent une logique ont tous leurs tests (`runner`, `png`, `conduct`, `wait`, et aussi `window-state` et `catalog`, ajoutés au motif) ; il n'est chargé que par la construction de l'essai.
- `src/i18n/catalog-files.ts` : **confirmé et précisé**. Lu dans `@stryker-mutator/instrumenter` 10.1.1 : le mutateur des chaînes n'écarte que les arguments d'`import(…)`, `require(…)` et des déclarations d'import ; ceux d'`import.meta.glob` sont mutés, donc remplacés par des expressions que Vite refuse.
- `COVERAGE_IGNORED` (`scripts/ci.sh`) : **confirmé**. Aucun test de la crate `app` ne lance son programme (ni `CARGO_BIN_EXE`, ni module de test dans `main.rs`) ; `scripts/essai-application.sh` construit et lance le vrai `.app`, dont `main.rs` est le point d'entrée. Motif inchangé.
- `clippy.toml` (trois réglages) : **confirmé**. C'est le comportement documenté de Clippy (`allow-*-in-tests` : fonctions `#[test]` et modules `#[cfg(test)]`), mesuré par les trois essais ci-dessus. Motif inchangé.
- Reste incertain : rien.

## À décider

Décisions prises par l'utilisateur, appliquées le 04/12/2026 (option recommandée pour chacune). La mutation complète tourne sur GitHub : celle qui rejouera ces changements est la prochaine nuit, rien n'a été muté ici.

- **`choose_export_file` n'est pas que l'appel à la fenêtre** : **fait le 04/12.** Le dossier de départ (dossier de la note si `near`, sinon dernier dossier d'export, sinon Documents) et le nom proposé sont dans `Session::export_proposal`, testée (priorité des trois dossiers, aucun dossier, nom tiré du titre et du format, note invalide refusée). La commande ne garde que l'appel de la fenêtre. L'exclusion de mutation ne vise plus que cette commande de l'`api` (désignée avec son type de retour `ApiError`) : la commande de même nom de l'essai de l'application (`essai.rs`, retour `String`) n'en est plus écartée par collision de nom.
- **La crate `app` n'est jamais mutée** : **fait le 04/12.** Nouveau groupe `app-autres` dans `scripts/mutation-groupes.json` (machine macOS, coupure 300 s, les tests de la crate comptant des essais d'attaque longs), le test de concordance des groupes traite `app` comme les quatre autres crates. `crates/app/src/main.rs` est exclu de la mutation (motif écrit dans `.cargo/mutants.toml`) : sans test automatique et hors couverture, toutes ses erreurs survivraient et feraient échouer le groupe chaque nuit. La seule logique qu'il portait, `MeaningIndexes`, est déplacée dans `infrastructure` (`crates/infrastructure/src/sqlite_meaning_index.rs`) avec ses tests, donc mutée avec le groupe d'index. `cargo mutants --list` (sans rien exécuter) : 20 erreurs pour `app`, toutes dans `essai.rs`. **Non vérifié : le premier passage du groupe `app-autres` sur GitHub (durée, survivants éventuels de `essai.rs`).**
- **Deux tests du modèle de sens réussissent sans rien tester quand le modèle manque** : **fait le 04/12, avec un test de plus que le rapport.** `real_model.rs` en contient deux qui rendaient `return` sans modèle (l'un le disait sur la sortie d'erreur, l'autre se taisait) et `real_kept.rs` un : les trois sont `#[ignore = "…"]` avec la commande à lancer à la main, et échouent en le disant si le modèle manque (ils ne réussissent plus sans rien vérifier). L'inventaire les compte avec leur motif (« test ignoré » : 3 puis 6). Contrepartie : ce Mac les jouait pour de vrai (le modèle y est) ; ils ne sont plus joués par la barrière ni par `--fonction`.
- **Trois tests du domaine lisent le disque** : **fait le 04/12.** Déplacés dans `crates/infrastructure/tests/adapters/locales_catalogs.rs` (catalogues du disque et catalogues embarqués concordent ; chaque langue écrit son titre, sa première section et son nom de fichier ; chaque langue a tous ses textes du reporting). Les trois exceptions `fs` du domaine sont retirées de `scripts/graphe-des-crates-exceptions.txt` (le domaine n'a plus aucune exception d'effet système). Le dernier test (« tous les textes ») est rejoué sur le contenu entier d'une semaine plutôt que sur son seul titre et sa première section.
- **Optimisations non testées** : sept directives `Stryker disable` « optimisation » : laissées, recommandation facultative non retenue.
- **Cinq `shellcheck disable=SC2086`** : **fait le 04/12.** `MUTANTS_BIN` est lu dans un tableau (`ci.sh`, `mutation-groupe.sh`, `mutation-rejeu.sh`) et les options de compilation de `test-macos-minimum.sh` dans un tableau : plus aucun `shellcheck disable`. Les scripts se comportent à l'identique (leurs essais passent : `test-ci-rejeu.sh`, `test-ci-mutation-groupes.sh`, `test-macos-minimum.sh`).
- **`main.ts` de l'interface est à 150 lignes sur 150** : rien à faire.
- **Rien sur la palette, les seuils ni les secrets** : aucun seuil n'a été touché.

### Chiffres après les décisions du 04/12

- Inventaire : 174 puis 172 (`node scripts/controle-exceptions.mjs --inventaire`) : « autre contrôle assoupli » 9 puis 4 (les cinq `shellcheck disable` retirés) ; « test ignoré » 3 puis 6 (les trois tests du modèle de sens) ; le reste inchangé (lint levé 102, interface 5, couverture exclue 3, mutation exclue 52).
- Exceptions du graphe des crates : 11 puis 8 (les trois du domaine).

## Exceptions que l'inventaire ne voit pas

Ni retirées ni ajoutées ; elles sont écrites ici pour être visibles.

- Les tests qui réussissaient sans modèle : devenus `#[ignore]` le 04/12 (voir « À décider »), donc comptés par l'inventaire.
- `multiple-versions = "allow"` de `deny.toml` (plusieurs versions d'une même dépendance acceptées).
- `cap_lints = true` de `.cargo/mutants.toml` (les copies mutées se construisent avec les lints coupés ; documenté dans le fichier).
- `skipLibCheck: true` de `ui/tsconfig.json` (usage courant, aucun motif écrit).
- La liste de mots qui ne sont pas des textes (`NOT_TEXT_WORDS`, une cinquantaine, `scripts/lib/textes-interface.mjs`) : elle a son motif en commentaire de tête, pas ligne par ligne.
- Les seuils de couverture inférieurs à 100 % (95 % de lignes pour Rust ; 98/98/94/98 pour l'interface) : une tolérance, pas une exception ; elle ne baisse jamais.
- `crates/app/src/main.rs` hors de la couverture et de la mutation (la crate `app` est mutée depuis le 04/12, sauf ce fichier : voir « À décider »).

## Faux positifs

- Les 85 `#![expect(clippy::unwrap_used, …)]` ne sont pas redondants avec `allow-unwrap-in-tests` : `clippy.toml` dispense les fonctions de test, mais pas les aides d'un fichier de test ni les modules `testing/` des contrats (compilés avec la fonctionnalité `testing`). Sans elles Clippy échoue (garanti par `unfulfilled_lint_expectations`). Depuis le 11/12/2026, elles sont regroupées : une seule par programme de test et une pour `testing/` (`doc/developpement/code.md`, « `unwrap` dans le code de test »).
- Les trois `ts-expect-error`/`@vite-ignore` des tests ne sont pas des contournements : le premier vérifie qu'un code ne se compile pas.
- Les entrées `exclude_re` ne sont pas de la mutation écartée « par commodité » : le simulateur de Tauri n'ouvre pas de fenêtre (voir « À décider » pour la part de logique de `choose_export_file`).

## Limites

- Stryker a été rejoué sur les seuls endroits des directives, avec deux fichiers de test écartés dans mon essai pour des raisons d'environnement (le lecteur de PDF dépassait 15 s et le catalogue vivant refusait d'écrire sa capture dans la copie de Stryker). Aucune directive du lecteur de PDF ni du catalogue n'est concernée, mais ces deux tests n'ont pas joué dans la mesure.
- Un survivant n'est pas stable d'un passage à l'autre pour deux directives : `OptionalChaining` de `preview.ts` (ligne 58) et `ConditionalExpression` de `outline-panel.ts` (ligne 42) ont été attrapés au premier passage et ont survécu au second. Je les ai laissées telles quelles (liste de mutateurs inchangée). Par prudence, les listes de mutateurs des directives où j'ai retiré un mutateur (4) l'ont été après deux passages concordants. Une mesure répétée sur un plus grand nombre de passages pourrait en réduire d'autres.
- Les chiffres de Stryker viennent d'un passage non incrémental sur 239 erreurs introduites, avec une concurrence de 2 à 3 ; ils sont mesurés, pas estimés.
- La mutation complète du Rust n'a pas été rejouée (elle tourne sur GitHub) : les 707 erreurs écartées de `testing/` et les 7 de `exclude_re` sont comptées par `cargo mutants --list`, pas par une exécution.
- `scripts/ci.sh`, `COVERAGE_IGNORED` et la couverture de Vitest n'ont pas été testés sans leur exception.
- Les exceptions `#[expect]` de lints actifs, les 85 d'`unwrap_used` comprises, n'ont pas été retirées une à une : leur nécessité est garantie par le compilateur, vérifié par un passage de Clippy sur tout l'espace.
