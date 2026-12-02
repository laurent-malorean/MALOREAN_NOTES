# 0146 — Intégrité du stockage des notes : noms sans casse, écritures simultanées, dossiers liés, échec d'index

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécifications** : `doc/format/espace-de-travail.md` (noms, liens symboliques, fichiers temporaires). Fiches voisines : 0117 (titre unique dans un dossier), 0049 (CI), 0141 (corrections de l'audit).

## Contexte

Un audit du code Rust contre le référentiel d'ingénierie (`CLAUDE.md`, « Terminé veut dire », partie Back) a trouvé quatre écarts dans le stockage des notes. Chacun est reproduit par un test avant la correction.

## Décisions

### 1. Un nom qui ne diffère que par la casse écrasait l'autre fichier

- **Cause.** Sur le Mac (APFS), `Courses.md` et `courses.md` sont le même fichier, et `é` écrit en un caractère ou en deux aussi. La règle de nommage (`plan_save`, `moved_note`, `new_note_name`, `created_note_name`, `conflict_copy_name`) et le stockage (`move_note`) comparaient les noms à l'identique : un fichier importé avec une majuscule (coffre Obsidian) et un titre tapé en minuscules donnaient `courses.md`, et l'enregistrement, le renommage ou le déplacement écrasaient `Courses.md` sans erreur.
- **Règle.** Deux noms qui ne diffèrent que par la casse ou la forme Unicode sont le même fichier (`FileName::same_file_as`, `is_among`, `comparison_key` : minuscules puis décomposition NFD). La règle de nommage reste « premier suffixe libre » : une note qui reçoit un nom pris de cette façon prend `courses-2.md` (la règle déjà décrite pour un doublon exact, `doc/format/espace-de-travail.md`, « Nom déjà pris »). Le stockage, vrai ou faux, ne s'en remet pas à la règle : `write` (sous un nom autre que celui du fichier existant), `rename`, `move_note`, `trash_note` (nom pris dans la corbeille) et `restore_note` refusent par `AlreadyExists` (« nom déjà pris »). Une note qui ne change que la casse de son propre nom (`Courses.md` vers `courses.md`, ou l'inverse) reste permise. La règle du titre unique (0117), qui comparait déjà sans casse, n'est pas changée.
- **Test.** Rouge puis vert : `crates/domain/src/saving.rs` et `file_name.rs` (règle de nommage), `crates/application/src/use_cases/save_note.rs` (un titre tapé en minuscules n'écrase pas `Courses.md` et reçoit `courses-2.md`), `crates/application/src/testing/name_contract.rs` (contrat des noms, joué par `note_store_contract` sur le double mémoire et sur le vrai stockage : écriture, renommage, déplacement, corbeille et restauration vers un nom qui ne diffère que par la casse ou par la forme Unicode ; changement de casse du même fichier permis).

### 2. Deux écritures simultanées d'une note pouvaient s'entremêler

- **Cause.** Le fichier temporaire d'une écriture avait un nom fixe par note (`.x.md.enregistrement`) : deux écritures simultanées (écran et outil MCP) écrivaient dans le même fichier, l'une renommait le temporaire de l'autre. De plus, la détection de conflit de `SaveNote` (lire le fichier, comparer l'empreinte, écrire) n'était pas atomique : deux enregistrements qui lisent la même version perdent l'un des deux textes sans copie de conflit.
- **Règle.** (a) Chaque écriture a son fichier temporaire à nom unique, tiré au hasard, dans le dossier de la note (le renommage reste atomique), écrit en entier puis mis sur le disque (`sync_all`, mesuré à 4,3 ms par écriture sur ce Mac) avant le renommage. (b) `FsNoteStore` garde une garde par note : `write`, `write_keeping_date`, `move_note` (prise dans l'ordre des clés, sans attente mutuelle possible) et `trash_note` la prennent ; la clé est le chemin sans casse. Le port `NoteStore` offre `lock_note`, que `SaveNote` prend le temps de lire, comparer et écrire : la seconde écriture trouve la première et la garde dans une copie de conflit. La garde est reprenable par la même tâche (les écritures de l'enregistrement la reprennent) et se lâche avant le renommage du titre. Les lectures ne sont jamais bloquées : le renommage publie toujours un fichier entier. (c) Au lancement (ouverture de l'espace de travail), les `*.enregistrement` de plus d'une heure sont retirés ; un plus récent peut être une écriture en cours, les dossiers cachés et les liens symboliques ne sont pas parcourus.
- **Test.** `crates/infrastructure/src/fs_note_lock.rs` (la garde attend, se reprend, ne se bloque jamais entre deux déplacements en sens inverse), `crates/infrastructure/src/fs_temporary.rs` (noms uniques, aucun temporaire après un échec), `crates/infrastructure/tests/fs_note_integrity.rs` (une note gardée fait attendre l'écrivain ; trois fils qui écrivent la même note ne mélangent jamais leur contenu et ne laissent aucun temporaire ; 150 tours de deux enregistrements simultanés gardent chacun leur texte, l'un dans la note et l'autre en copie de conflit ; un temporaire orphelin est retiré à l'ouverture, un récent ou un fichier de dossier caché reste).

### 3. Un dossier lié (lien symbolique) faisait lire et écrire hors de l'espace de travail

- **Cause.** Seuls `list` et la liste des dossiers ignoraient les liens ; `read`, `write`, `move_note`, `trash_note` ne passaient pas par `has_folder` : un chemin `Raccourci/note.md`, où `Raccourci` est un lien vers `/ailleurs`, était suivi par le système.
- **Règle.** Un seul contrôle de résolution, `FsNoteStore::check_inside` : le chemin réel du dossier visé doit rester sous la racine canonique de l'espace de travail, sinon l'erreur est celle d'un dossier absent (`FolderNotFound`). Il est appelé en tête de chaque opération du port qui reçoit un chemin de note ou de dossier (lecture, écriture, déplacement, corbeille, restauration, pièces jointes, listes). Le dossier `.trash`, s'il sort de l'espace de travail, rend la corbeille indisponible. Un lien qui reste dans l'espace de travail n'est pas une sortie.
- **Test.** `crates/infrastructure/tests/fs_note_integrity.rs` (un vrai lien posé dans un dossier temporaire : lecture, listes, écriture, déplacement vers et depuis le dossier lié, mise à la corbeille, corbeille liée : rien n'est lu ni écrit dehors).

### 4. Un échec d'index après l'écriture annonçait un échec de la sauvegarde

- **Cause.** `IndexedStore` renvoyait l'erreur de l'index quand il ne pouvait pas suivre un fichier déjà écrit : l'application annonçait un échec alors que la note était sur le disque.
- **Règle.** Le fichier est la seule vérité. Après un changement de fichier réussi (écriture, déplacement, corbeille, restauration, dossier), l'échec de l'index n'annule rien : le changement réussit et l'index est signalé « à reconstruire » (`IndexedStore::index_to_rebuild`). Il se remet à jour sur les fichiers (la mise à jour de l'espace de travail, qui relit toute note dont le relevé diffère) au prochain changement qu'il peut suivre, ou à la prochaine mise à jour de l'espace de travail ; « Reconstruire l'index » des réglages reste le recours complet. L'application n'ajoute pas de dépendance de journal : le signal est l'état de l'index.
- **Test.** `crates/application/src/indexed_store_failure_tests.rs` (un index en panne : chaque changement réussit, le fichier est écrit, l'index est à reconstruire, il rattrape les fichiers dès qu'il répond, une copie du magasin partage l'état).

## Conséquences

- Le port `NoteStore` gagne `lock_note` (sans valeur par défaut : un enveloppeur qui l'oublierait ne protégerait plus rien) ; les quatre enveloppeurs (index, versions, favoris, conservation) le transmettent, le double mémoire rend une garde vide.
- Le format des fichiers ne change pas ; seul le nom des fichiers temporaires change (`.<hexadécimal>.enregistrement`).
- `doc/format/espace-de-travail.md`, `doc/ontology.md` (garde d'une note, même fichier, index à reconstruire) et `doc/developpement/code.md` (règle de stockage) sont mis à jour.
- Points à décider : (1) l'état « index à reconstruire » n'est montré nulle part dans l'écran (il faudrait un champ de plus dans l'état de l'index et un texte dans les six langues) ; (2) les fiches d'un CRM et les actions (`crm/*.rs`, hors de ce travail) choisissent encore leur nom par comparaison exacte : le stockage les empêche d'écraser, mais elles recevraient une erreur « nom déjà pris » plutôt qu'un suffixe ; (3) les autres cas d'usage qui lisent puis réécrivent une note (épingler, étiquettes, canvas, carte mentale) ne prennent pas encore la garde de la note : traité par la fiche 0150.
