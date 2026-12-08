# Ajouter une action de bout en bout

Une action de l'utilisateur (un choix de menu, un bouton) qui change ou lit des contenus, et son outil MCP pour les IA. Le modèle suivi ici est l'action « Renommer… » d'une note (fiche 0090) : chaque étape donne les fichiers de cet exemple, qu'on retrouve par `grep -rIl rename_note .` (le nom Rust de l'action, `RenameNote` pour le type). Relevé le 04/12/2026 sur le code ; si le code a bougé, c'est le code qui fait foi et cette page qui est à corriger. Le parcours en cinq temps est dans [`architecture.md`](architecture.md) (« Parcours d'une action ») ; les règles de qualité, dans [`code.md`](code.md).

Cette page est née de l'essai à froid du 04/12/2026 ([`reprise-a-froid-2026-12-04.md`](reprise-a-froid-2026-12-04.md)).

## La chaîne, dans l'ordre

Une règle métier n'existe qu'à un endroit (le cas d'usage) : l'écran, l'outil MCP et la commande l'appellent, aucun ne la recopie.

1. **Le mot d'abord** : une ligne dans [`../ontology.md`](../ontology.md) (« Renommage d'un contenu » : mot, identifiants du code, définition), puis la spécification (voir « Spécification » plus bas).
2. **Le cas d'usage** (`crates/application/src/use_cases/`) : un fichier `<nom>.rs` (`rename_note.rs`, ses tests dans le fichier : `mod tests`), déclaré et exporté par `use_cases/mod.rs` (`mod rename_note;` puis `pub use rename_note::{RenameNote, RenamedNote};`). Une écriture de note passe par `NoteEdit`, un titre unique par `unique_titles` (voir « Ce que le code apprend » plus bas).
3. **L'erreur, si le cas d'usage en a une nouvelle** : une variante de `AppError` (`crates/application/src/error.rs`, avec son texte français pour les journaux), son texte traduisible dans `crates/application/src/error_text.rs` (clé de `erreurs.ftl`, par exemple `erreurs-renommage-titre-vide`), son exemple dans `crates/api/src/error_catalog_tests.rs`, et la clé dans `locales/<langue>/erreurs.ftl` pour les six langues.
4. **La méthode de `Session`** (`crates/api/src/session/<sujet>.rs` ; `rename_note` est dans `saving.rs`) : elle ouvre l'espace (`self.opened()?`), convertit le chemin reçu en `NotePath`, appelle le cas d'usage, puis fait ce que doit faire toute écriture : `self.worker.request()` (le calcul du sens repart) et, si le chemin a changé, `self.saved_since_version(&ancien, &nouveau)` (l'historique suit). Un nouveau fichier de sujet se déclare dans `session.rs` (`mod …;`).
5. **La commande Tauri** (`crates/api/src/commands/<sujet>.rs`, `renaming.rs` pour `rename_note`) : une fonction `#[tauri::command]` qui appelle la méthode de `Session` par `in_background`. Le fichier se déclare dans `commands.rs` (`pub mod renaming;`) **et** la commande s'ajoute à la liste `generate_handler![ … ]` de `commands.rs` (`renaming::rename_note,`). Aucune autre déclaration : il n'y a pas de fichier de permissions par commande (`crates/app/capabilities/default.json` ne liste que des droits de fenêtre).
6. **Le test de la commande** : `crates/api/tests/ipc_commands/<sujet>.rs` (`rename.rs`), déclaré dans `crates/api/tests/ipc_commands/main.rs` (`mod rename;`). Il appelle la commande comme le fait l'interface.
7. **L'outil MCP** (voir [`../mcp/README.md`](../mcp/README.md), « Ajouter un outil ») : sa variante dans `crates/domain/src/app_tools.rs` (variante de `AppTool`, la liste `ALL`, `name`), sa partie dans `crates/domain/src/app_tool_part.rs`, son schéma et sa description (en anglais) dans `crates/api/src/session/app_tools/catalog.rs` (`fn rename_note() -> Described` et la ligne de `described`), son code dans `changing.rs` ou `reading.rs` (`tool_rename_note`, branché dans le `match` de ce fichier), ses tests dans un fichier `<sujet>_tests.rs` du même dossier (`renaming_tests.rs`), déclaré dans `app_tools.rs`.
8. **Les textes** : le résumé de l'outil dans `locales/<langue>/outils-mcp.ftl` (clé `outils-mcp-rename-note`, six langues ; `scripts/controle-textes.mjs` refuse un outil sans résumé) ; les textes de l'interface dans le fichier de leur module (`menus.ftl` pour le choix du menu d'une note, `commun.ftl`, voir « À décider » plus bas) ; facultatif, le nom de l'outil dans la colonne Claude Code (`claude-outil-rename-note` dans `claude.ftl`, lu par `ui/src/state/claude-column.ts` : un outil sans nom est montré par sa sorte, `claude-action-outil-application`).
9. **Le pont** (`ui/src/bridge/index.ts`, ou le fichier de son sujet `ui/src/bridge/<sujet>.ts`, réexporté par `index.ts`) : une fonction (`renameNote`) qui appelle `invoke("rename_note", …)`. Un type échangé est généré par `cargo test` dans `ui/src/bridge/generated/` (rien à y écrire à la main ; rien de nouveau à commiter quand on réemploie un type existant).
10. **Le module de l'interface** (`ui/src/app/<sujet>.ts`, `renaming.ts` : `createNoteRenaming`), son test (`renaming.browser.test.ts` quand il touche le DOM, `*.test.ts` sinon) et son branchement : l'assemblage `ui/src/main.ts` crée le module (une ligne de branchement, sans logique) et `ui/src/app/screen-actions.ts` le reçoit (`ScreenActionsDeps`) pour le passer à l'écran.
11. **Le choix de menu** (`ui/src/screens/note-menu.ts`, branché par `ui/src/screens/notes-list.ts`) et ses textes. Les états exigés par « Terminé veut dire » (grisé, erreur, vide, six langues, deux thèmes, trois tailles de fenêtre) se jouent à la main ou par `scripts/essai-application.sh`.
12. **La documentation**, dans le même commit : l'ontologie, la spécification, la page de l'outil dans `doc/mcp/` et la liste de `doc/mcp/README.md`, le guide de l'utilisateur (`doc/guide/`), [`../produit.md`](../produit.md) et le tableau des contenus de [`../format/espace-de-travail.md`](../format/espace-de-travail.md) s'il s'agit d'un geste sur un contenu.

## Des nombres écrits en dur : ce qui change à chaque outil MCP ajouté

Un outil de plus fait échouer, un par un, ces endroits (relevé du 04/12/2026 : 75 outils) :

- `AppTool::ALL: [Self; 75]` (`crates/domain/src/app_tools.rs`) : le compilateur le dit.
- Dans `crates/domain/src/app_tools_tests.rs` : `CHANGING_NOTES: [&str; 58]` (les outils qui changent une note), `ALL_BEFORE_CRM = 53` et les `vec![path; n]` qui suivent (la position des outils par sorte d'argument).
- Dans `crates/api/src/session/app_tools/catalog_tests.rs` : `[(AppTool, &[&str]); 51]` (ce que chaque outil exige).
- `assert_eq!(tools.len(), 75)` dans `crates/api/tests/ipc_commands/connection.rs`.
- Les phrases « 75 outils » de `doc/mcp/README.md` (une seule, ligne 10, est vérifiée par un test : `documentation_tests.rs`), de `doc/specs/multilingue.md`, de `doc/specs/brancher-une-ia.md` et du `README.md` de la racine.

`doc/developpement/derive-reference.json` (`mcp_outils`) n'est pas à toucher : la référence de la dérive ne change que sur demande de l'utilisateur ; la dérive n'est qu'un avertissement.

**À décider** : faire calculer ces nombres par les tests (`AppTool::ALL.len()`) au lieu de les écrire, ou garder le comptage à la main (il ne trompe pas : le test rouge dit l'endroit, mais un test à la fois).

## Les listes d'outils sont au plafond de Clippy

Une fonction a 60 lignes au plus (`too_many_lines`, seuil de `clippy.toml` ; `code.md` § 4). Trois listes d'outils y sont déjà, et un outil de plus les fait dépasser :

- `AppTool::name` (`app_tools.rs`) : le motif établi est la chaîne de relais, `name` → `crm_name` → `agenda_12_name` ; un outil de plus commence un nouveau relais (par exemple `note_changing_name`).
- `described` (`catalog.rs`) : même motif (`described` → `crm::described`, `catalog_mind_map.rs`) ; un nouveau relais (`described_apart`) ou un nouveau fichier de catalogue.
- Le test `each_tool_requires_what_it_cannot_work_without` (`catalog_tests.rs`) : l'outil neuf se teste à côté, pas dans le grand tableau.

## Fichiers au bord de leur plafond

`scripts/ci.sh` refuse un fichier de plus de 600 lignes, et `ui/src/main.ts` de plus de 150 (`MAX_FILE_LINES`, `MAX_UI_ASSEMBLY_LINES`). Mesuré le 08/12/2026, après un découpage qui a libéré de la marge : `ui/src/bridge/index.ts` (416 ; Claude, favoris, sens et saisie vocale ont leur fichier `bridge/<sujet>.ts`), `crates/api/src/dto.rs` (433 ; menus, historique et aide à l'écriture dans `dto/menu.rs`, `dto/history.rs`, `dto/writing.rs`), `crates/api/src/commands.rs` (452 ; dossiers et corbeille dans `commands/folders.rs` et `commands/trash.rs`), `ui/src/main.ts` (133 sur 150 : les actions d'une note, Claude et les IA, les contenus créés d'un geste et les questions des fenêtres se créent par `app/note-actions.ts`, `app/claude-parts.ts`, `app/workspace-contents.ts` et `app/dialogs.ts`). Restent à 580 lignes ou plus : `crates/application/src/ports.rs` (597), `crates/api/src/session/app_tools/catalog.rs` (587), `crates/api/src/session.rs` (583) ; `crates/application/src/error.rs` est à 569. Mesurer avant (`wc -l`), et découper d'abord si le fichier est plein.

- Un fichier plein se découpe par sujet, comme les commandes (`commands/<sujet>.rs`) et les méthodes de `Session` (`session/<sujet>.rs`), qui sont déjà un fichier par sujet : la liste `generate_handler!` reste dans `commands.rs`, c'est elle qui grossit.
- Une action de menu se branche par `ui/src/app/screen-actions.ts` (il reçoit déjà `renaming`, `exporting`, `history`… et les passe à l'écran) : le module neuf s'ajoute à `ScreenActionsDeps`, et les doublures de `screen-actions.test.ts` suivent. Une action de la même famille que l'export, l'historique ou le renommage se crée dans `ui/src/app/note-actions.ts` plutôt que dans `main.ts`. `main.ts` garde peu de marge : mesurer avant d'y ajouter une ligne.

## Où mettre les tests

- Le cas d'usage : dans son fichier (`mod tests` de `rename_note.rs`), ou, quand il grossit, dans un fichier `<sujet>_tests.rs` à côté (`use_cases/` en compte une quinzaine), déclaré en `#[cfg(test)]` dans `mod.rs`.
- Une méthode de `Session` : dans le fichier de son sujet, ou `<sujet>_tests.rs` à côté (`renaming_pending_tests.rs`).
- Un outil MCP : `crates/api/src/session/app_tools/<sujet>_tests.rs` (`renaming_tests.rs`), plus la concordance du schéma, des arguments et de la documentation (`schema_tests.rs`, `documentation_tests.rs`, `catalog_tests.rs`), qui couvrent d'eux-mêmes tout outil du catalogue.
- La commande : `crates/api/tests/ipc_commands/<sujet>.rs` (le modèle est `rename.rs`). Chaque fichier recopie une quarantaine de lignes de mise en place (`window()`, `call()`) ; `crates/api/tests/common/` existe et reste le seul endroit commun.
- L'attaque par le protocole (fiche 0156, `crates/app/tests/attaque_mcp/`) : **un outil neuf est attaqué automatiquement** (la liste des outils et de leurs champs vient du catalogue publié). Seul un **nom de champ jamais classé** fait échouer `concordance.rs` : il s'ajoute dans `champs.rs` (sorte : contenu existant, référence, nom, adresse web ou texte libre). Un outil qui répond par un résultat vide à un chemin piégé, au lieu de le refuser, s'écrit dans `exceptions.txt` (`outil | champ | raison`). Ce test est dans `crates/app` (compilation lourde) : `cargo test -p app --test attaque_mcp`.
- L'interface : un test de logique sans navigateur s'appelle `*.test.ts` (aucun `document` : un test qui crée un `dialog` y échoue par « document is not defined ») ; un test qui touche le DOM s'appelle `*.browser.test.ts` et se joue dans WebKit. Les deux se jouent par `npx vitest run <fichier>` dans `ui/`.

## Spécification

`doc/specs/` garde la spécification de chaque fonction, validée par l'utilisateur (`CLAUDE.md` : une tâche « à préciser » attend l'utilisateur). Le plan de référence est celui de [`../specs/fermer-les-onglets.md`](../specs/fermer-les-onglets.md) (avec une maquette) : Besoin, Comportement, Textes, Vérifié. Tant que l'utilisateur ne l'a pas validée, la spécification s'écrit avec la mention « à valider par l'utilisateur ». Pour une action de menu, les documents qui parlent déjà du menu sont à tenir à jour : l'ontologie (« Menu d'une note » et la ligne de l'action), [`../produit.md`](../produit.md), `doc/guide/ranger-et-retrouver.md` et `doc/guide/notes.md`, la page de l'outil dans `doc/mcp/` et sa liste, et `doc/specs/multilingue.md` (nombre d'outils). **À décider** : qui écrit la spécification avant le code, et si un plan unique est imposé (les trois spécifications lues le 04/12 ont trois plans).

## Ce que le code apprend, et que les pages de règles ne disent pas

- **Le titre unique est une porte unique** : `crates/application/src/use_cases/unique_titles.rs` (`arrive`, visible dans le seul dossier `use_cases`) est ce que la création, le déplacement et la restauration appellent pour qu'un titre ne soit pas pris deux fois dans un dossier. Les portes d'une écriture : `unique_titles::arrive` (titre et nom d'arrivée), `NoteEdit` (toute écriture de note, fiche 0150, contrôlée par `scripts/controle-ecritures-de-notes.sh` : un appel direct à l'écriture est refusé), `domain::attachments::relink` (réécrit les liens vers les pièces jointes : le dossier des pièces jointes porte le nom de la note, `<nom>.assets`). `CreateNote` n'est pas réutilisable pour une copie dont les liens doivent suivre le nom final, qui n'est connu qu'après `arrive`.
- **Le nom de fichier d'un contenu neuf** se fabrique dans le domaine (`FileName::from_title`, puis `arrive` pour le numéro) : la règle kebab-case de [`../format/espace-de-travail.md`](../format/espace-de-travail.md) est appliquée là, pas dans l'adaptateur.
- **Après une écriture**, la méthode de `Session` fait `self.worker.request()` (le sens) et, après un renommage, `saved_since_version` (l'historique) ; ces obligations ne sont écrites que dans le code de `rename_note`. Une nouvelle action qui écrit les copie de l'action jumelle.
- **Un argument exigé d'un outil MCP refuse le texte vide ou fait d'espaces** par « `title` is missing » (`required` de `app_tools.rs`) : la phrase du cas d'usage (« le titre est vide ») n'apparaît que par la commande de l'écran. Un champ qui accepte le vide (la racine d'un espace est le chemin vide) passe par `given`.
- **Les paramètres Fluent des catalogues** sont des noms français (`{ $nom }`, `{ $titre }`, `{ $nombre }`).
- **Les ports** : `NoteStore` offre l'écriture, le déplacement, la corbeille (`trash_note`), la restauration et le vidage de la corbeille, mais aucune suppression d'un fichier isolé ; `write_attachment` exige que la note existe déjà (une copie de note s'écrit donc avant ses pièces jointes). La politique d'une opération à écritures multiples est dans `code.md` § 5.
