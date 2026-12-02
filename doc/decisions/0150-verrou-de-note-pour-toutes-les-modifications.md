# 0150 — Verrou de note pour toutes les modifications : lire, transformer, réécrire sous garde

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécifications** : `doc/format/espace-de-travail.md` (écritures). Fiches voisines : 0146 (intégrité du stockage : garde par note, `SaveNote`), 0049 (CI), 0141 (corrections de l'audit).

## Contexte

La fiche 0146 a ajouté au port `NoteStore` la garde par note (`lock_note`), que seul `SaveNote` prenait. Les autres cas d'usage qui lisent une note puis la réécrivent ne la prenaient pas : entre la lecture et la réécriture, une autre modification de la même note (éditeur de l'utilisateur, outil MCP d'une IA branchée) était écrasée en silence. La fiche 0146 laissait ce point à décider ; c'est la même cause qui revient (une règle écrite sans contrôle automatique), donc la cause commune est traitée ici (règle « Bug corrigé » de `CLAUDE.md`).

## Décisions

### 1. Un seul mécanisme : `NoteEdit`

`crates/application/src/note_edit.rs`. Une modification (`NoteEdit`) tient les gardes des notes qu'elle ouvre jusqu'à sa fin (elle est locale à l'exécution du cas d'usage) :

- `open(note)` garde la note, puis la lit, et rend la note ouverte (`OpenNote`, qui se lit comme un `StoredNote`) ;
- `overwrite(&ouverte, texte)` et `overwrite_keeping_date(&ouverte, texte)` réécrivent la note ouverte (le jeton rend impossible de réécrire une note sans l'avoir lue sous garde) ;
- `create(note, texte)` écrit une note qu'on n'a pas lue (note neuve, copie de conflit, texte entier d'une note déjà gardée) ;
- `hold(notes)` garde des notes sans les lire (déplacement, corbeille, CRM, agenda), toutes d'un coup, dans l'ordre de leurs clés.

Le mécanisme de garde est partagé : `NoteLocks` (déplacé de l'infrastructure vers `application`, avec la clé de garde `lock_key` : chemin sans casse ni forme Unicode) sert au vrai stockage (`FsNoteStore`) et au double mémoire (`InMemoryNoteStore`, qui rendait une garde vide) : le même verrou joue sur le disque et dans les tests. Il est reprenable par la même tâche, donc un cas d'usage appelé sous la garde d'un autre (le remplacement de texte qui enregistre un titre changé, un déplacement sous la garde de la clôture d'un événement) ne s'interbloque pas. Les lectures ne sont jamais bloquées.

**Ordre des gardes (pas d'interblocage).** Une opération qui garde plusieurs notes les prend toutes d'un coup par `hold`, dans l'ordre des clés (comme `move_note` du stockage). Un CRM prend sa propre note avant ses fiches (`CrmFiles::open_for_change`, qui garde la note du CRM avant de la lire, puis chaque fiche lue pour être changée) : toute opération du CRM suit cet ordre, aucune ne prend une fiche avant son CRM, et un enregistrement d'une fiche ne prend que cette fiche : aucun cycle d'attente. La note du CRM sert de garde de toutes ses fiches : deux changements d'un même CRM, ou une fiche et un geste de plusieurs fiches (supprimer une entreprise, changer les étapes), ne s'entremêlent jamais.

### 2. Les cas d'usage qui lisent puis réécrivent une note, un par un

Recensés par lecture du code (appels `read` puis `write` dans `crates/application/src/use_cases`, le CRM, le canvas, la carte mentale, l'agenda 12, et l'API des outils MCP, qui n'écrit qu'à travers les cas d'usage) :

- **Épingler / désépingler** (`PinNote`) : à garder, fait (`open`, `overwrite_keeping_date`).
- **Étiquettes** d'une note ou d'un canvas (`ChangeTags`) : à garder, fait.
- **Canvas** : gestes des outils MCP (`ChangeCanvas`) et enregistrement de l'écran (`SaveCanvas`, lecture, fusion, écriture) : à garder, fait (la fusion ne couvrait pas la fenêtre entre la lecture de `SaveCanvas` et son écriture). Création (`CreateCanvas`) : écriture d'une note neuve par `create`.
- **Carte mentale** : enregistrement (`SaveMindMap`) et gestes (`EditMindMap`, écran et MCP) : à garder, fait.
- **Cahier de recherche** : ajout d'une entrée (`AddEntry`) : à garder, fait.
- **CRM** : changer une entreprise, une personne, un projet, une action (`ChangeCompany`, `ChangePerson`, `ChangeProject`, `ChangeAction`), créer une fiche (`Create*`, nom libre choisi sous la garde du CRM), supprimer ou déplacer une action, supprimer une entreprise, une personne ou un projet, changer les étapes (gestes de plusieurs fiches : `ApplyGesture` ouvre chaque fiche sous garde avant de la réécrire, y compris la reprise des gestes interrompus), créer un CRM : à garder, fait (garde de la note du CRM, voir 1).
- **Agenda 12** : colonnes, vue, changement d'un événement, clôture, réouverture (`ChangeColumns`, `ChangeLayout`, `ChangeAgenda12Event`, `CloseAgenda12Event`, `ReopenAgenda12Event`) : à garder, fait (`hold` de la note, puis écriture sous garde ; la clôture tient la garde pendant son déplacement vers `archives/`).
- **Remplacement de texte** (`ReplaceInNote`, outil MCP `replace_in_note`) : à garder, fait ; sous la garde, l'enregistrement du titre changé (`SaveNote`) reprend la garde.
- **Restauration d'une version** (`RestoreVersion`) : à garder, fait.
- **Favoris** (`Favorites::add`, `remove`, `restore` : réécriture de la note des favoris) : à garder, fait.
- **Pièce jointe d'un fichier de l'espace** (`AttachWorkspaceFile` : lit la note, copie le fichier, ajoute le lien) : à garder, fait.
- **Reporting** : ajout d'une ligne (`AddReportingLine`) : à garder, fait ; ouverture de la semaine (`OpenWeeklyReporting`, créer le reporting s'il manque) : la garde du nom du reporting est prise avant de chercher s'il existe, donc deux ouvertures simultanées n'en écrivent qu'un (la seconde écrasait le premier, avec ses lignes).
- **Déplacement** (`MoveNote` : relie les pièces jointes après le déplacement) et **mise à la corbeille** (`Trash::put_note` : relie les pièces jointes avant la corbeille ; `restore_note` : après la restauration) : à garder, fait (`hold` de la note touchée).
- **Note du jour** (`CreateDailyNote`) : la garde du nom est prise avant de chercher si la note existe : « jamais en double » tient aussi à deux demandes simultanées.
- **Enregistrement** (`SaveNote`) : déjà gardé (0146) ; il passe maintenant par `NoteEdit` comme les autres, sans changement de comportement.
- **Création d'une note** (`CreateNote`, depuis un modèle, `CreateResearchNotebook`, `CreateMindMap`, `CreateCrm`, `CreateAgenda12`, `CreateAgenda12Event`) : sans objet pour la perte de modification (aucune lecture de la note écrite) ; l'écriture passe par `create`. Limite connue : deux créations simultanées qui choisissent le même nom libre dans un même dossier peuvent encore s'écraser (le choix du nom lit la liste du dossier, pas la note) ; les cas voisins du CRM et du reporting sont couverts plus haut, pas ce cas général (point à décider).
- **Renommer** (`RenameNote`) : le texte d'une note passe par `SaveNote` (garde, copie de conflit si le fichier a changé) ; le renommage d'un canvas ne réécrit pas son texte (`rename` du stockage, gardé par 0146) : sans objet.
- **Lectures seules** (lire une note, l'exporter, lister, chercher, l'index, le sens, l'historique, les préférences) : sans objet, les lectures ne se gardent pas.
- **Ce que l'application ne garde pas** : un autre programme qui modifie le fichier (Claude Code en ligne de commande, un éditeur extérieur, Obsidian) : le fichier change hors de la garde ; `SaveNote` le détecte par l'empreinte et garde sa version dans une copie de conflit (0146), les autres cas d'usage relisent le fichier à chaque modification.

### 3. Le contrôle contre l'oubli

`scripts/controle-ecritures-de-notes.sh`, joué par la barrière (`check_rust`) et `--fonction`, refuse tout appel direct `.write(…)` ou `.write_keeping_date(…)` dans le code de production (hors tests : module `#[cfg(test)]`, `*_tests.rs`, `testing/`) des crates `application` et `api`. C'est le plus petit contrôle fiable : `NoteStore::write` reste dans le port (l'infrastructure l'implémente), mais un cas d'usage qui y recourt directement fait échouer la barrière. Les exceptions sont écrites une à une, avec leur raison, dans `scripts/ecritures-de-notes-exceptions.txt` : le mécanisme lui-même (`note_edit.rs`) et les quatre enveloppeurs du port (index, favoris, conservation, versions), qui transmettent l'écriture reçue ; une exception que le code ne justifie plus est refusée. Ses preuves : `scripts/test-controle-ecritures-de-notes.sh` (appel direct, sur plusieurs lignes, dans `api`, tests exceptés, `#[cfg(test)]` posé sur autre chose qu'un module, exception motivée, périmée, sans raison).

La lecture seule n'est pas contrôlée : le jeton `OpenNote` rend la réécriture d'une note non lue sous garde impossible pour tout code qui passe par `NoteEdit`, et le contrôle interdit de s'en passer.

## Tests

Rouge puis vert (deux tâches, l'une dont la première écriture de la note attend `SlowFirstWrite` avant d'écrire, l'autre qui modifie la même note pendant ce temps ; avant la correction chaque modification perdue échouait, après les deux sont visibles) : `crates/application/src/testing/edit_contract.rs`, joué sur le double mémoire (même fichier) et sur le vrai stockage (`crates/infrastructure/tests/fs_note_edits.rs`), pour : épingler contre étiquettes, étiquettes contre épingle, canvas (deux cartes), carte mentale (deux nœuds), cahier (deux entrées), remplacement de texte contre épingle, fiche du CRM (deux changements de la même fiche), suppression d'une entreprise contre un changement de l'une de ses personnes, agenda 12 (colonnes contre vue), restauration d'une version contre épingle, et la reprise de la garde par la même tâche. `crates/application/src/note_edit.rs` : garde jusqu'à la fin, casse ignorée, reprise, ordre des clés. `crates/application/src/note_locks.rs` : les tests de la garde (déplacés de l'infrastructure).

## Conséquences

- `NoteGuard::none` disparaît (le double mémoire garde vraiment) ; `NoteLocks` et `lock_key` sont publics dans `application`.
- Le format des fichiers ne change pas.
- Un CRM ouvert pour être changé garde sa note jusqu'à la fin du cas d'usage : deux changements d'un même CRM se suivent au lieu de se croiser (les lectures de l'écran ne l'attendent pas).
- `doc/developpement/code.md` (règle et contrôle), `doc/ontology.md` (garde d'une note, modification d'une note) sont mis à jour.
- Points à décider : (1) deux créations simultanées qui choisissent le même nom libre dans un même dossier ; (2) l'invariant « la note du CRM garde ses fiches » suppose qu'une fiche n'est écrite que par les cas d'usage du CRM : l'enregistrement générique d'une fiche (`SaveNote` sur un chemin de fiche) prend seulement la fiche.
