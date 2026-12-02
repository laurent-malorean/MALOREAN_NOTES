# 0148 — Contrôles du graphe des crates, des effets système et des outils MCP ; fin du dossier `bindings/`

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Origine** : l'audit du code Rust contre le référentiel d'ingénierie du projet (`CLAUDE.md`, « Terminé veut dire » : « une règle écrite sans contrôle automatique reste une consigne »). Complète les fiches 0040 (outils de l'application), 0049 (barrière de commit) et 0055 (dossier `build/`).

## Contexte : trois écarts

- **Le graphe des dépendances entre crates n'était contrôlé par rien d'autre que le compilateur.** `doc/developpement/code.md` § 1 disait « vérifié par le compilateur », mais le compilateur accepte tout ce que les `Cargo.toml` déclarent : ajouter `infrastructure` à `crates/api/Cargo.toml` compilait et ne faisait échouer aucun contrôle, `cargo deny` ne bannissant aucune liaison entre crates du projet. Les effets système (`std::fs`, `std::process`, `std::net`) hors d'`infrastructure` n'étaient vérifiés que par la revue.
- **Les 75 outils MCP avaient trois sources sans lien entre elles** : le nom dans `domain/app_tools.rs`, le schéma et la description dans `crates/api/src/session/app_tools/catalog*.rs`, l'analyse des arguments par chaînes dans chaque outil (`required(arguments, "path")`), plus la documentation `doc/mcp/`. Rien ne vérifiait qu'un schéma publié disait ce que le code lit : un argument renommé d'un côté seulement n'échouait qu'à l'usage, chez l'IA.
- **`bindings/` à la racine** : 101 fichiers suivis par git, copie périmée des types TypeScript de ts-rs (29 différences et 16 fichiers en moins par rapport à `ui/src/bridge/generated`), ajoutés au dépôt par la fiche de l'agenda 12 (27/11) et référencés nulle part (ni scripts, ni `.github/`, ni `Cargo.toml`, ni `ui/package.json`, ni `doc/`).

## Décision

### 1. Un script de barrière pour le graphe et les effets

`scripts/controle-graphe-crates.sh`, joué par `./scripts/ci.sh` (étape « Rust : graphe des dépendances… », en tête de la partie Rust, donc aussi à `--fonction`) :

- **Liaisons** : `cargo metadata --no-deps --offline` donne, pour chaque crate du projet, ses dépendances (normales, de test, de construction). Graphe permis : `domain` → rien ; `application` → `domain` ; `infrastructure` → `application`, `domain` ; `api` → `application`, `domain` ; `app` → `api`, `application`, `domain`, `infrastructure`. Toute autre liaison échoue (`api` → `infrastructure`, `application` → `api`, `domain` → `application`…), de même qu'une crate du projet absente du graphe (ajouter une crate oblige à décider de sa place). `domain` ne tire de l'extérieur que `unicode-normalization` (dépendances de test libres : `proptest`).
- **Effets** : `std::fs`, `std::process`, `std::net` (aussi `std::os::<système>::…` et les `use std::{…}` groupés, sur une ou plusieurs lignes) hors de `crates/infrastructure/`, par recherche textuelle dans les `.rs` (commentaires exclus). Choix d'une recherche simple plutôt que d'une analyse de syntaxe : elle rend le numéro de ligne, ne dépend d'aucun outil à installer et se prouve sur de petits fichiers.
- **Exceptions** : `scripts/graphe-des-crates-exceptions.txt`, une ligne par fichier et par effet (`chemin | effet | raison`). La raison est obligatoire ; **une exception qui ne correspond plus à aucune citation est refusée** : la liste ne grossit pas en silence et se vide avec le code qui la justifiait. Les exceptions d'aujourd'hui (relevées, pas supposées) : l'assemblage de `app` (`build.rs` : dossier et assistant Swift de remplacement, `swiftc` ; `main.rs` : `std::process::exit`, code de sortie du relais et de l'application ; `essai.rs` : rapport de l'essai de l'application réelle, fiche 0054, absent de l'application livrée) et trois fichiers du domaine dont un module de tests lit le catalogue `locales/` (`default_names.rs`, `reporting/mod.rs`, `reporting/texts.rs`). `crates/api/src/pdf.rs`, pressenti comme exception, n'en a pas besoin : il passe par `objc2`, pas par `std::fs`.
- **Preuves** : `scripts/test-controle-graphe-crates.sh`, sur un faux dépôt Rust (`GRAPHE_RACINE`) : graphe permis qui passe ; liaison interdite normale, de test et de construction qui échoue ; `domain` et ses dépendances externes ; chaque effet, le `use` groupé, `std::os::unix::net`, un test d'intégration ; infrastructure libre ; commentaires et mots voisins ignorés ; exception motivée qui passe ; exception périmée, sans raison ou d'un effet inconnu qui échoue ; le vrai dépôt conforme ; la barrière joue le script. Il est rejoué quand `crates/*/Cargo.toml` ou ces scripts changent, et à `--fonction`.

### 2. Les outils MCP : des tests de concordance, pas de remaniement

Deux fichiers de tests dans `crates/api/src/session/app_tools/` :

- `schema_tests.rs` : pour **chacun des outils du catalogue**, les arguments sont construits **du seul schéma publié** (une valeur plausible du type de chaque propriété ; quelques noms de champ reçoivent une valeur qui permet à l'outil de lire jusqu'au bout : un chemin de note, de canvas, de carte mentale, de CRM, un chemin de nœud, une couleur de la palette) sur un espace de travail qui a un contenu de chaque sorte (créé par les outils eux-mêmes). Un appel avec toutes les propriétés ne doit jamais échouer par « `champ` is missing » ; un appel avec les seules propriétés exigées non plus, sauf pour un champ que le schéma **décrit** sans l'exiger (exigé selon la valeur d'un autre : `target` pour `position: child`, `name` pour l'opération `rename` d'un CRM ; la description le dit). Un champ exigé par le code et **absent du schéma** échoue (preuve rouge : un outil qui lisait un argument `bogus` a fait échouer le test, qui nommait l'outil et le champ). Un autre refus métier (note introuvable, pas une carte mentale) est accepté.
- `documentation_tests.rs` : le nombre d'outils annoncé par `doc/mcp/README.md` (deux fois), sa liste d'outils (chacun une fois, avec son ancre) et le titre `## `outil`` de chaque page de `doc/mcp/` sont ceux du catalogue ; les pages sont lues par `include_str!` (un test ne lit pas le disque, la règle des effets s'applique aux tests de `api` aussi) et les pages liées par le README sont celles que le test lit.

### 3. `bindings/` : supprimé et ignoré

Vérifié : `cargo test` n'écrit pas dans `bindings/` quand `.cargo/config.toml` est lu (`TS_RS_EXPORT_DIR = ui/src/bridge/generated`, relatif à la racine) ; mesuré en lançant les tests de `api` depuis la racine puis depuis `crates/api`, après suppression du dossier : il ne revient pas. Il vient donc d'un export fait sans ce réglage (le défaut de ts-rs est `./bindings`). Le dossier suivi est supprimé ; `/bindings/` est ajouté à `.gitignore` pour qu'un outil lancé hors du réglage ne le recommite pas. La barrière compare toujours un export neuf à `ui/src/bridge/generated`, inchangée.

## Pas fait, à décider : déclarer les arguments une seule fois

Les tests ci-dessus **contrôlent** la concordance ; ils ne la **garantissent** pas. Ils ne voient pas un argument facultatif que le code lit sans que le schéma le décrive (le code l'ignore par défaut), ni un champ que le schéma exige alors que le code accepte son absence (un appel sans lui échoue souvent pour une autre raison que lui). La garantie viendrait d'un remaniement des 75 outils : déclarer chaque argument une seule fois (un type par outil, dont le schéma est dérivé et que le code lit, au lieu de `required(arguments, "…")` répété dans chaque outil). C'est un chantier sur tous les outils (une vingtaine de fichiers, leurs tests), qui touche aux messages d'erreur dits aux IA : il n'est pas fait ici ; à décider.

## Conséquences

- Ajouter une dépendance entre crates, une crate, un `std::fs` hors d'`infrastructure`, un outil MCP ou changer son schéma fait échouer la barrière si le graphe, ses exceptions, le catalogue, le code ou `doc/mcp/` ne suivent pas.
- Ajouter un outil : son nom dans `domain/app_tools.rs`, son schéma dans le catalogue, son code, **le nombre et la liste de `doc/mcp/README.md` et le titre de sa page** (déjà demandé par `doc/mcp/`, maintenant contrôlé).
- Documents mis à jour : `doc/developpement/code.md` (§ 1, § 2, § 8 et tableau des contrôles), `doc/developpement/architecture.md`, `doc/mcp/README.md`.
