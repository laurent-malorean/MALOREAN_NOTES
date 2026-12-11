# 0172 : les dossiers se comparent sans tenir compte de la casse

- **Date** : 2026-12-04
- **Statut** : acceptée (décision de l'utilisateur, 04/12/2026)
- **Complète** les fiches 0012 (corbeille), 0117 et 0146 (noms de notes), 0171 (création des dossiers). Audit : `doc/developpement/audit-regles-metier.md`, « Les dossiers se comparent à la lettre, le Mac non ».

## Constat

Un nom de note se comparait sans la casse ni la forme Unicode (`FileName::comparison_key`), un nom de dossier lettre pour lettre. Sur le Mac (volume insensible à la casse) `Journal` et `journal` sont le même dossier : trois défauts reproduits sur le vrai disque.

- Le journal réglé `Journal` quand `journal` existe : l'application croyait le dossier absent, tentait de le créer, le disque refusait, la note du jour échouait.
- La corbeille contient `Travail`, on jette `travail` : la logique ne voyait pas la collision, le disque la voyait, le geste échouait au lieu de donner `travail 2`.
- `travail` existe, la corbeille contient `Travail` : la destination n'était pas reconnue comme existante, la restauration finissait en « Directory not empty » au lieu de fusionner.

## Décision

- **Une seule clé de comparaison**, celle des noms de notes : `comparison_key_of` (domaine, `file_name.rs`) ; `FileName::comparison_key` l'appelle, comme `FolderName::comparison_key`. Pas de seconde normalisation. Le verrou des notes (`lock_key`) l'emploie aussi pour le dossier. **Complément du 11/12** : le nom d'un espace de travail (`WorkspaceName::same_as`) et le tri des dossiers (`sort_for_display`, frères rangés par la clé puis par leur graphie) l'emploient aussi ; ils comparaient en minuscules sans forme Unicode, si bien que « Été » composé et décomposé faisaient deux espaces, et qu'un dossier « été » décomposé se rangeait ailleurs que le même nom composé.
- **Le domaine** : `FolderName::same_folder_as`, `Folder::same_folder_as`, `Folder::is_among`, `NotePath::same_note_as` ; `Folder::is_within` et `Folder::moved` comparent par la clé (le reste du chemin garde sa graphie). `Folder::spelled_like(existing)` rend un chemin sous la graphie des dossiers qui existent : le dossier garde son nom d'origine, jamais mis en minuscules, et c'est ce chemin réel qui sert au disque et à l'index.
- **Les cas d'usage** décident par la clé et rendent le chemin réel : `EnsureFolder` rend le dossier sous sa graphie (le journal, les reportings et les outils MCP rangent la note là) ; `CreateFolder` refuse `journal` quand `Journal` existe (`FolderNameTaken`, la politique de création manuelle, aucun suffixe) ; `Trash::put_folder` et `put_note` voient la collision de la corbeille à la casse près (suffixes existants `Nom 2`, `-2`, formats inchangés) ; `Trash::restore_folder` et `restore_note` reconnaissent la destination et fusionnent par les règles existantes (jamais de remplacement silencieux) ; `MoveNote`, `MoveFolder`, `RenameFolder` tiennent le même dossier sous une autre casse pour le même (déposer dans soi-même, déplacer là où l'on est) ; renommer `journal` en `Journal` (la casse seule) reste permis.
- **Les protections du CRM et de l'agenda 12** tiennent avec toute graphie du chemin : le fichier du CRM (`Clients.md` pour `clients/`), son sous-dossier de sorte (`Personnes`), `archives` d'un agenda se retrouvent à la casse près.
- **Le stockage sur disque** (`FsNoteStore`) : `has_folder` et la création, le déplacement, la corbeille et la restauration de dossier voient le même dossier sous une autre casse ; le chemin réel (`folder_path`) est cherché dans le dossier parent quand le nom donné n'existe pas tel quel ; un dossier qui ne change que de casse s'écrit sous sa nouvelle graphie. Cela vaut sur un volume qui distingue la casse comme sur celui qui l'ignore. Le faux stockage suit la même règle pour la création et la corbeille.
- **L'écran ne redit pas la règle sans garde** : `sameFolder` (`ui/src/state/folders.ts`) sert à guider (choix du dossier des réglages, dépôt d'un dossier, fiche d'un CRM) ; le corpus partagé `ui/test-support/folder-comparison.json` est joué des deux côtés (`folders.test.ts`, `crates/api/tests/ui_rules.rs`).

## Hors périmètre (non fait)

Signaler deux dossiers physiquement distincts `Journal/` et `journal/` d'un volume qui distingue la casse, migration ou fusion automatique, gardien lexical, registre d'invariants, rapport de capitalisation. Les pièces jointes (comparaison par la seule casse ASCII) restent à décider (audit).

## Tests

- Domaine : `folder_comparison.rs` (même nom, casse, forme Unicode, noms différents, accents, espaces, graphie conservée), protections du CRM et de l'agenda 12.
- Cas d'usage avec les vrais adaptateurs sur un espace temporaire (`crates/infrastructure/tests/adapters/fs_folder_case.rs`) : les trois défauts ci-dessus (rouges avant, verts après), création manuelle refusée, renommage de la casse seule, protection du dossier des fiches (deux graphies) et du dossier d'un agenda 12, reporting hebdomadaire ; contrat du stockage joué sur le faux et sur le disque. Joués aussi sur un volume APFS sensible à la casse (image disque temporaire) pour le stockage.
