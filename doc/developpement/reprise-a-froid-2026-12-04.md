# Reprise à froid du 04/12/2026 : journal des manques de la documentation

**Traité le 04/12 par un agent de documentation : voir [`ajouter-une-action.md`](ajouter-une-action.md) (nouveau), [`code.md`](code.md), [`architecture.md`](architecture.md), [`design-system.md`](design-system.md), [`demarrer-depuis-zero.md`](demarrer-depuis-zero.md), [`../mcp/README.md`](../mcp/README.md), [`../mcp/notes.md`](../mcp/notes.md), [`../format/espace-de-travail.md`](../format/espace-de-travail.md) et `CLAUDE.md`.** Chaque entrée ci-dessous porte sa ligne « Traité » (où la règle est écrite) ou « À décider » quand le choix revient à l'utilisateur.

Essai unique : un développeur qui ne connaît pas le projet part de la documentation seule (`CLAUDE.md`, `doc/README.md` et leurs renvois), puis du code, et fait l'évolution « Dupliquer une note » (clic droit sur une note de la liste : copie dans le même dossier, nom libre, contenu et pièces jointes copiés sans partage, copie ouverte, outil MCP `duplicate_note`, six langues, documentation à jour). Le code de l'évolution est jeté ; ce journal est le livrable. Il ne corrige rien : l'agent suivant le transforme en règles écrites.

Gravités : **bloquant** (sans la règle, on produit un résultat faux ou non conforme et rien ne prévient avant la barrière), **ralentit** (on finit par trouver, en fouillant le code ou grâce à un test rouge), **confort** (lisibilité, incohérence mineure).

## Déroulé mesuré

- Durée : environ 17 minutes d'horloge (de 22:27 à 22:44), machine calme.
- Ce qui marche (tests ciblés, un à la fois) : `cargo test -p domain` (1 309 tests), `-p application` (889), `-p api` (927 tests du code de la crate (`--lib`), 145 des commandes, tous les autres fichiers de test de la crate), Clippy sans avertissement sur ces trois crates (`--all-targets -D warnings`), `npx vitest run` sur les trois fichiers touchés (51 tests), ESLint et Prettier sur les fichiers touchés, `tsc --noEmit`, `scripts/controle-textes.mjs` (1 288 clés, 0 texte en dur), `controle-graphe-crates.sh`, `controle-ecritures-de-notes.sh`, `controle-boutons.sh`, `controle-tabulation.sh`, `controle-echelles-du-theme.sh`, `controle-exceptions.mjs`.
- Ce qui n'a pas été fait : `crates/infrastructure` (contrat du vrai stockage avec la copie des pièces jointes), `crates/app` (dont les tests d'attaque des outils MCP), parcours Playwright et faux de `ui/e2e`, `essai-application.sh`, fenêtres de 900×600 à 1500×900, thème sombre, textes longs, mutation, couverture. Aucun commit du code.
- Le code a été écrit avec ses tests, mais pas strictement « rouge d'abord » : la doc dit de montrer le test qui échoue, elle ne dit pas comment un relecteur le vérifie.

## Bloquant

### 1. Aucune procédure « ajouter une action de bout en bout »

- **Traité** : écrit dans `ajouter-une-action.md` (« La chaîne, dans l'ordre », vérifiée sur `rename_note` ; page à part et non section d'`architecture.md`, que son poids rend pénible à lire, entrée 17) ; renvois depuis `architecture.md` (« Parcours d'une action »), `doc/mcp/README.md` (« Ajouter un outil »), `CLAUDE.md` et `doc/README.md`. Correction du journal : `rename_note` est dans `session/saving.rs`, son test de commande dans `ipc_commands/rename.rs`.

- Cherché : `CLAUDE.md`, `doc/README.md`, `architecture.md` (« Parcours d'une action »), `code.md` § 1, 2, 8, `doc/mcp/README.md`, `doc/specs/serveurs-mcp.md`. Seul indice : une ligne de la fiche 0148 (« Ajouter un outil : son nom dans `domain/app_tools.rs`, son schéma dans le catalogue, son code, le nombre et la liste de `doc/mcp/README.md` et le titre de sa page »), qui oublie la moitié des endroits.
- Fait : `grep -rIl rename_note` sur tout le dépôt pour repérer chaque endroit où l'action jumelle (« Renommer… ») est branchée, puis recopier la chaîne. Chaque oubli ne se découvre que par un test rouge ou la barrière.
- La chaîne réelle (à écrire, dans l'ordre) : mot de l'ontologie ; cas d'usage (`application/src/use_cases/<nom>.rs` + `mod.rs`) ; variante d'erreur (`application/src/error.rs`, `error_text.rs`, `api/src/error_catalog_tests.rs`, `erreurs.ftl` dans les six langues) ; méthode de `Session` (`api/src/session/<domaine>.rs`, déclarée dans `session.rs`) ; commande Tauri (`api/src/commands/<domaine>.rs`, déclarée dans `commands.rs`, **et** ajoutée à la liste `invoke_handler`) ; test de commande (`api/tests/ipc_commands/<domaine>.rs` + `main.rs`) ; outil MCP (`domain/src/app_tools.rs` : variante, `ALL`, `name`, `app_tool_part.rs`, puis `api/.../app_tools/catalog.rs`, `changing.rs` ou `reading.rs`, `app_tools.rs` pour déclarer le fichier de tests) ; résumé de l'outil dans `outils-mcp.ftl` (six langues) ; pont (`ui/src/bridge/index.ts`) ; module de `ui/src/app/` ; branchement dans `screen-actions.ts` ; menu (`ui/src/screens/notes-list.ts`) ; textes dans `menus.ftl`, `commun.ftl` ; documentation : ontologie, spécification, `doc/mcp/README.md` (nombre, liste) et la page de la partie, guide de l'utilisateur, `doc/produit.md`.
- Où l'écrire : une section « Ajouter une action de bout en bout (exemple : Renommer…) » dans `architecture.md`, à côté de « Parcours d'une action », avec le chemin des fichiers de l'exemple `rename_note` comme modèle vérifiable.

### 2. Des nombres écrits en dur à six endroits, qui changent à chaque outil MCP ajouté

- **Traité** : liste des endroits dans `ajouter-une-action.md` (« Des nombres écrits en dur »), dont les phrases de `README.md`, `multilingue.md` et `brancher-une-ia.md` que le journal ne citait pas. À décider : faire calculer ces nombres par les tests.

- Un outil de plus a fait échouer, un par un, des tests qui comptent à la main : `AppTool::ALL: [Self; 75]` (compilateur), `CHANGING_NOTES: [&str; 58]` et `ALL_BEFORE_CRM = 53` et `vec![path; 5]` (position des outils dans `domain/src/app_tools_tests.rs`), le tableau `[(AppTool, &[&str]); 51]` de `catalog_tests.rs`, `assert_eq!(tools.len(), 75)` de `api/tests/ipc_commands/connection.rs`, « 75 outils » de `doc/specs/multilingue.md` et deux fois de `doc/mcp/README.md` (seul ce dernier est dit par la fiche 0148, et il est contrôlé par un test).
- Cherché : la doc n'en parle nulle part ; seul le message du test rouge dit où corriger, un test à la fois (quatre passages de `cargo test`).
- À écrire : la liste de ces endroits dans la procédure du manque 1, ou mieux (à décider par l'agent suivant) faire calculer ces nombres par les tests au lieu de les écrire.

## Ralentit

### 3. Trois fonctions à exactement 60 lignes : ajouter un outil oblige à découper, sans que la doc le dise

- **Traité** : `ajouter-une-action.md` (« Les listes d'outils sont au plafond de Clippy ») et renvoi depuis `code.md` § 4.

- `AppTool::name` (61 lignes avec le nouvel outil), `catalog::described` (61) et le test `each_tool_requires_what_it_cannot_work_without` (61) dépassent la limite de Clippy (`too_many_lines`, 60). `code.md` § 4 dit « regrouper ou découper » sans dire que ces trois listes sont au plafond et que le motif établi est la chaîne de relais (`name` → `crm_name` → `agenda_12_name`, `described` → `crm::described`).
- Fait : ajouté un relais `note_changing_name` et un relais `described_apart`, et sorti mon outil du grand tableau de test. À écrire : dans la procédure du manque 1, « les listes d'outils sont au plafond ; le prochain outil commence un nouveau relais » (ou ouvrir de la place une fois pour toutes).

### 4. Fichiers au bord des 600 lignes : `commands.rs` 592, `session.rs` 584, `error.rs` 575, `main.ts` 150/150

- **Traité** : `ajouter-une-action.md` (« Fichiers au bord de leur plafond », mesures du 04/12 : `bridge/index.ts` et `dto.rs` à 600, `ports.rs` 597, `catalog.rs` 587…, et le branchement par `screen-actions.ts`, usage constaté à confirmer).

- Ajouter une commande, un `mod` ou une variante d'erreur rapproche ces fichiers du plafond (`ci.sh` : 600 lignes, 150 pour `main.ts`). Rien ne dit où mettre la suite quand ils sont pleins (le prochain ajout casse la barrière).
- `main.ts` est exactement à 150 : mon premier branchement (+4 lignes) l'a dépassé. `code.md` § 8 dit « une nouvelle fonction s'ajoute dans le module de son domaine », mais ne dit pas quel est le module de « dupliquer » (liste des notes ? renommage ? un module neuf ?). J'ai finalement créé le module dans `screen-actions.ts` (appelé depuis le branchement existant), ce qui a obligé à élargir trois `Pick` de `ScreenActionsDeps` (`backend`, `columns`, `workspace`) et les doublures de `screen-actions.test.ts`.
- À écrire : une phrase « le branchement d'une action de menu se fait dans `screen-actions.ts` » et la liste des fichiers déjà pleins (ou une règle de découpe : `commands/` par domaine, déjà le cas, mais `commands.rs` garde la liste).

### 5. Règle « aucune règle métier dans l'interface » contredite par le code qu'on prend pour modèle

- **À décider** : `code.md` § 8 (« Un choix de menu offert d'après le contenu », trois options). Le fait écrit : l'exception de « Renommer… » et son motif.

- `ui/src/app/renaming.ts` (`available`) lit la note et décide, dans l'interface, qu'une fiche de CRM n'a pas « Renommer… » (`CRM_FICHE`) : c'est une règle métier côté écran, alors que Rust la refuse aussi.
- Pour « Dupliquer… » j'ai suivi la règle écrite (Rust décide, l'interface affiche le refus dans la fenêtre restée ouverte) et non le modèle ; mais rien ne dit lequel gagne ni si un choix de menu peut être grisé d'après le type de contenu (l'état « grisé » est exigé par « Terminé veut dire »).
- À écrire : dans `code.md` § 8, la règle « un choix de menu est offert partout ; Rust refuse ; la fenêtre montre le refus » ou, au contraire, l'exception « le menu consulte la note ».

### 6. Où vit « quels contenus se dupliquent ? » : aucun tableau des capacités par type de contenu

- **Traité en partie** : tableau « Gestes par type de contenu » dans `doc/format/espace-de-travail.md` (colonne Renommer relevée, les autres cases « à relever »). À décider : les types qui se dupliquent.

- Cherché : `doc/format/*.md` (un fichier par type), `ontology.md` (« Renommage d'un contenu » liste note, carte, cahier, canvas, CRM, et le sort d'une fiche), `doc/mcp/notes.md` (même liste pour `rename_note`). Pour déplacer, mettre à la corbeille, exporter, dupliquer, la liste des contenus acceptés est à recomposer à la main.
- Fait : décidé seul (note, carte mentale, cahier de recherche, reporting ; refus du canvas, du CRM, de la fiche, de l'agenda 12 et de l'événement), ce qui a ajouté une variante d'erreur (`NotDuplicable`) et une clé dans six catalogues.
- À écrire : un tableau « type de contenu × geste (créer, renommer, déplacer, dupliquer, corbeille, exporter) » dans `doc/format/espace-de-travail.md` ou `ontology.md`, que chaque nouveau geste complète.

### 7. Pas de règle pour une opération qui écrit plusieurs fois (copie des pièces jointes après la note)

- **À décider** : `code.md` § 5 (« Opération qui écrit plusieurs fois », quatre options) ; les faits (ports sans suppression, précédent de `renaming_failed`, audit) y sont écrits.

- Les ports n'offrent ni suppression ni compensation ; `write_attachment` exige que la note existe déjà. La copie de la note est donc écrite avant ses pièces jointes ; si une pièce jointe échoue, la copie reste, incomplète.
- Cherché : `code.md` § 5 (erreurs), `audit-erreurs-ignorees.md` (« échecs partiels des opérations qui modifient des données ») : l'audit existe mais `code.md` n'en tire aucune règle, et `CLAUDE.md` ne le cite pas.
- Fait : la copie reste et l'erreur est rendue (écrit dans la documentation du cas d'usage et de l'outil). À écrire : la politique du projet (mettre la copie à la corbeille ? journal ? laisser ?) dans `code.md` § 5, avec renvoi à l'audit.

### 8. Où mettre les tests, et lesquels sont exigés pour un nouvel outil MCP

- **Traité** : `ajouter-une-action.md` (« Où mettre les tests » : un outil neuf est attaqué automatiquement ; seul un nom de champ jamais classé demande une ligne dans `champs.rs`, et une exception va dans `exceptions.txt`).

- Trois conventions coexistent sans règle : tests dans le fichier (`mod tests`, `rename_note.rs`), fichiers `*_tests.rs` à côté (`renaming_tests.rs`), dossier `tests/` (`ipc_commands/`). `code.md` § 7 donne les niveaux, pas la place ni le nom.
- Chaque fichier de `tests/ipc_commands/` recopie une quarantaine de lignes (`window()`, `call()`) alors qu'un `common` existe : le fichier modèle (`rename.rs`) est le seul guide.
- Pour un outil MCP, `code.md` § 8 exige schéma/arguments/doc concordants (`schema_tests.rs`) et une attaque par le protocole (fiche 0156, `crates/app/tests/attaque_mcp/`, avec une liste de valeurs par outil, ex. `seeded_name`). Je n'ai pas pu dire si un outil neuf y est couvert automatiquement ni s'il faut une entrée à la main ; ce test est dans `crates/app` (compilation lourde) et je ne l'ai pas joué.
- À écrire : une phrase par crate (« tests du cas d'usage dans le fichier ; tests de l'outil dans `app_tools/<nom>_tests.rs` ; test de commande dans `tests/ipc_commands/<domaine>.rs` ») et « un outil neuf est attaqué automatiquement » ou « ajouter une entrée à `…` ».

### 9. Pas d'aide-mémoire des commandes ciblées

- **Traité** : `code.md` § 15 (« Jouer une vérification seule ») et renvoi depuis `demarrer-depuis-zero.md`.

- `demarrer-depuis-zero.md` ne parle que de `ci.sh`. Pour jouer un seul test j'ai dû déduire : `CARGO_TARGET_DIR=… cargo test -p <crate> <filtre>` ; `cargo test -p api --test ipc_commands <filtre>` (un fichier de test d'intégration par nom de dossier) ; `cargo test -p api --tests` ; `cd ui && npx vitest run <fichier>` (les fichiers `*.browser.test.ts` sont joués par la même commande, dans WebKit, et les `*.test.ts` sans navigateur n'ont pas de `document` : un test de logique qui crée un `dialog` échoue en « document is not defined »).
- Les contrôles de la barrière se lancent aussi seuls (`scripts/controle-*.sh`, `node scripts/controle-textes.mjs`), mais seul le tableau de `code.md` § 15 le laisse deviner, dans des cellules de 400 caractères.
- À écrire : un tableau « je veux vérifier X → commande », dans `code.md` § 15 ou `demarrer-depuis-zero.md`. Un détail utile : `export CARGO_TARGET_DIR=…` est à refaire dans chaque shell, et `cargo test` régénère `ui/src/bridge/generated/` (rien de nouveau à y commiter quand on réutilise un type existant).

### 10. Spécification : qui l'écrit, quand, et comment elle est « validée »

- **Traité en partie** : `ajouter-une-action.md` (« Spécification » : plan de référence, mention « à valider par l'utilisateur », documents à tenir à jour pour une action de menu). À décider : qui écrit la spécification et si un plan est imposé.

- `CLAUDE.md` : « `doc/specs/` : spécifications fonctionnelles validées, une par fonction » ; « une tâche à préciser attend l'utilisateur ». Rien ne dit si le développeur écrit la spécification avant le code, qui la valide, ni son plan (les trois exemples lus, `fermer-les-onglets.md`, `multilingue.md`, `entree-de-cahier.md`, ont des plans différents ; le premier porte une maquette).
- Il n'existe pas de spécification pour « Renommer… » ni pour le menu d'une note : le comportement est éclaté entre `ontology.md` (« Menu d'une note », « Renommage d'un contenu »), `doc/produit.md`, `doc/guide/ranger-et-retrouver.md` et `doc/guide/notes.md`. Pour une action de menu de plus, j'ai mis à jour sept documents (ontologie ×2 lignes, produit, guide, spécification neuve, page MCP, README MCP, `multilingue.md`) en cherchant « Renommer… » à la main.
- À écrire : un plan de spécification type (Besoin, Comportement, Textes, Vérifié, comme `fermer-les-onglets.md`), la mention « marquée *à valider par l'utilisateur* tant qu'elle ne l'est pas » et la liste des documents à tenir à jour pour une action de menu.

### 11. Règle des « réponses tardives » : on ne sait pas l'appliquer à la fenêtre de demande d'un nom

- **À décider** : `code.md` § 8 (« Réponses tardives d'une fenêtre qui attend Rust ») ; l'exemple existant (`warnings.test.ts`) et le constat de `design-system.md` § 4.2 y sont cités.

- `CLAUDE.md` : un menu, une fenêtre ou un panneau qui attend une réponse de Rust se ferme et ignore la réponse si son contexte a changé, avec un test à réponse retardée ou inversée. La demande d'un nom (`askName` avec `refuse`) attend Rust et le modèle (`renaming.ts`, `renaming.browser.test.ts`) n'a pas ce test.
- Je n'ai pas implémenté la règle pour « Dupliquer… » : aucune primitive, aucun exemple, et on ne sait pas ce qu'est « le contexte » (espace de travail changé ? note fermée ?).
- À écrire : l'exemple de référence (test et primitive) ou l'exception.

## Confort

### 12. Fichiers et noms cités qui n'existent pas ou plus

- **Traité** : `code.md` (`todo.md` local ; `doc/migration.md` inexistant, avec À décider), `architecture.md` (paragraphe de la recherche par le sens corrigé, le reste signalé comme non revérifié), `CLAUDE.md` (ligne « Sans `todo.md` ni `CLAUDE.local.md` »).

- `code.md` § 10 : « `doc/migration.md` à chaque changement de format » : le fichier n'existe pas (aucun dossier `doc/` ne le contient).
- `code.md` (début) : « suivi dans `TODO.md` (« Qualité du code ») » : le fichier s'appelle `todo.md` et n'est pas versionné (ignoré par Git). Même cas pour `CLAUDE.local.md`, que `CLAUDE.md` inclut par `@` et dont il renvoie « l'ordre des prochaines tâches » (`demarrer-depuis-zero.md` dit bien que l'absence est sans conséquence, mais `CLAUDE.md` « Organisation du travail » ne donne aucune règle de repli : « case cochée dans `todo.md` aussitôt », « Bugs d'abord » : section « Bugs » de `todo.md`).
- `architecture.md` : `ui/src/screens/search-mode-view.ts` n'existe pas (la recherche est dans `search-window.ts`, `search-list.ts`, `search-results.ts`) ; le paragraphe « La recherche par le sens vue de l'interface » est périmé sur ce point.
- À écrire : corriger ces renvois ; ajouter à `CLAUDE.md` une ligne « sans `todo.md` ni `CLAUDE.local.md` : travailler d'après la consigne reçue ».

### 13. Fiches de décision : numéros en double et liste incomplète

- **Traité en partie** : `architecture.md` (« Numéroter une fiche… » : doublons 0049/0050, sept numéros absents, usage du numéro suivant). À décider : remplacer le tableau par `ls doc/decisions`, et le critère d'une fiche.

- `architecture.md` annonce « liste des fiches de décision » ; son tableau en compte une soixantaine sur 169 fichiers. Les numéros 0049 et 0050 existent chacun deux fois (`0049-politique-de-ci-mutation-ciblee` et `0049-zone-de-saisie-du-cahier`, `0050-mutation-du-domaine…` et `0050-carte-mentale`), et le tableau n'est pas dans l'ordre. Aucune règle ne dit comment choisir le numéro suivant (le plus grand du dossier + 1 ? `doc/README.md` nomme la « dernière » 0174 à la main, dans une phrase qui s'allonge à chaque fiche).
- Aucun critère chiffré pour décider qu'une évolution mérite une fiche (« engage la structure » : l'outil MCP de plus, la nouvelle variante d'erreur, le nouvel espace de menu ?). Je n'en ai pas écrit.
- À écrire : une règle de numérotation et un critère (exemples : « un outil MCP seul : pas de fiche ; une règle métier neuve : une fiche »), et remplacer le tableau par « `ls doc/decisions` fait foi ».

### 14. Interface : composant de demande d'un nom absent du design system ; icône du menu sans règle

- **Traité en partie** : `design-system.md` § 4.2 (constat sur `askName` et sur l'icône d'un choix de menu). À décider : le niveau d'`askName` et la table d'icônes.

- `askName` (`ui/src/screens/name-prompt.ts`, mot « Demande d'un nom » de l'ontologie) est la fenêtre qu'on réutilise pour tout titre demandé, mais `design-system.md` ne cite que la Confirmation ; il vit dans `screens/` et non dans `components/assembled/` alors qu'il est réemployé par six modules (`main.ts`, `workspaces`, `renaming`, `new-contents`, `canvas-host`, `research-notebook`). Le contrat `.contract.browser.test.ts` exigé pour un composant assemblé n'existe pas pour lui.
- Pour l'entrée de menu je n'ai trouvé aucune règle sur le choix d'une icône : `design-system.md` § icône décrit le jeu, pas la sémantique ; j'ai réemployé `copy` (déjà utilisée par « Copier en texte mis en forme » juste en dessous), ce que le « un seul mot par notion » du dessin ne tranche pas.
- À écrire : `askName` dans `design-system.md` (niveau, contrat, états) ; une table nom d'icône → emploi.

### 15. Rangement des textes : la clé du titre d'une demande est dans un fichier sans rapport

- **Traité** : `code.md` § 8 (« Où va un texte de l'interface » : critère de `commun.ftl` d'après son en-tête, paramètres Fluent français). À décider : un critère chiffré.

- Pour renommer une note, la question de la fenêtre est `espaces-nouveau-titre`, dans `espaces.ftl` (le fichier des espaces de travail). La règle « un fichier par module de l'interface, clé préfixée par le nom du fichier » ne dit pas où va le texte d'un menu de note : j'ai choisi `menus.ftl` (`menus-note-…`) et `commun.ftl` (`commun-dupliquer`, parce que `commun-renommer` y est). Pas de critère pour « commun » ou propre à un module.
- Les paramètres Fluent sont en français (`{ $nom }`, `{ $titre }`) : écrit nulle part, déduit de `menus.ftl`.

### 16. Vocabulaire : mots pour une même notion, et aucun contrôle des mots neufs

- **Traité en partie** : `code.md` § 10 (ce que le contrôle du vocabulaire fait et ne fait pas) et `npm ci` partout (`code.md`, `README.md`). À décider : le mot unique pour « barrière de commit / mini CI / CI locale » et la longueur d'une ligne de l'ontologie.

- « Mini CI », « barrière de commit », « CI locale » (`CLAUDE.md`, `code.md`, `architecture.md`) nomment la même chose ; la règle « un seul mot par notion » est violée par le texte qui l'énonce. `code.md` « outils à installer » dit `npm install`, `demarrer-depuis-zero.md` dit `npm ci`.
- La barrière ne refuse que les anciens mots (`RETIRED_WORDS`) : rien ne vérifie qu'un mot neuf du code est dans l'ontologie, malgré « ontologie d'abord ». Les lignes de l'ontologie font souvent plus de mille caractères (la table fait 541 lignes) : trouver « copie » ou « duplication » a demandé un `grep` sur la définition entière. Le mot « Copier » (presse-papiers), « copie de conflit » et « copie » de la duplication sont proches ; j'ai écrit dans la définition de la duplication ce que ce n'est pas.
- À écrire : ce qu'une ligne de l'ontologie doit contenir (la colonne « Code » liste les identifiants Rust, TypeScript, clés), et une règle de longueur.

### 17. Lire la documentation d'architecture est pénible

- **Traité en partie** : la procédure vit dans une page à part (`ajouter-une-action.md`). Le découpage d'`architecture.md` (puces de plus de 2 000 caractères) n'est pas fait.

- `architecture.md` : 227 lignes mais environ 50 000 caractères ; certaines puces dépassent 2 000 caractères (`Les outils de l'application`, `La recherche par le sens vue de l'interface`). L'outil de lecture tronque ; il faut découper par `sed`/`cut`. « Parcours d'une action » tient en cinq lignes abstraites et ne donne aucun exemple suivi de fichier en fichier (voir manque 1).

## Ce que le code a appris et que la documentation aurait dû dire

Traité : toutes ces puces sont écrites dans `ajouter-une-action.md` (« Ce que le code apprend… »), sauf la page de l'outil `rename_note` (titre vide et champ `title` de la réponse, corrigés dans `doc/mcp/notes.md` et `doc/mcp/README.md`), le nom de fichier et `relink` (`doc/format/espace-de-travail.md`). Les deux projets de test de l'interface sont dans « Où mettre les tests ».

- **Le titre unique est une porte unique** : `application/src/use_cases/unique_titles.rs` (`arrive`, visible dans le seul dossier `use_cases`) est ce qu'appellent la création, le déplacement, la restauration ; une duplication y passe. `CreateNote` n'est pas réutilisable tel quel pour une copie dont les liens doivent suivre le nom final (le nom n'est connu qu'après `arrive`). À écrire dans `architecture.md` : la liste des portes (`arrive`, `NoteEdit`, `relink`).
- **Écrire une note passe toujours par `NoteEdit::create`/`overwrite`** (`scripts/controle-ecritures-de-notes.sh` refuse sinon) : la règle est dans le script et la fiche 0150, pas dans `code.md` § 2.
- **Les liens vers les pièces jointes se réécrivent par `domain::attachments::relink`** (le dossier de pièces jointes porte le nom de la note, `<nom>.assets`) ; à citer dans `doc/format/espace-de-travail.md`.
- **Après une écriture, une méthode de `Session` appelle `self.worker.request()`** (calcul du sens) et, après un renommage, `saved_since_version` (historique) : ces obligations ne sont écrites nulle part ; j'ai copié celles de `rename_note` sans pouvoir dire si la copie en a besoin (sa propre première version).
- **Aucun fichier de permissions Tauri par commande** : une commande n'est déclarée que dans `invoke_handler` ; je l'ai vérifié par `grep` (aucune mention de `rename_note` dans `crates/app/`). À dire.
- **`required` d'un outil MCP refuse le texte vide avec « `title` is missing »** ; la phrase d'erreur du cas d'usage (« le titre est vide ») n'apparaît donc que par la commande de l'écran. `doc/mcp/notes.md` (« rename_note ») promet « titre vide refusé » sans distinguer ; son exemple de réponse n'a pas le champ `title` que l'outil rend.
- **Les tests `*.test.ts` d'écran se rangent en deux projets** (`logique` sans navigateur, `*.browser.test.ts` dans WebKit) : la doc cite les deux niveaux, pas le nom du projet ni la limite (pas de `document` dans le premier).
- **`FileName::from_title` + `arrive`** font le nom de fichier d'un contenu neuf : la règle « kebab-case » de `espace-de-travail.md` est donc appliquée dans le domaine, pas dans l'adaptateur ; la doc de format décrit le résultat mais pas l'endroit du code.
