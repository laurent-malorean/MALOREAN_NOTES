# 0188 : toute écriture de fichier se fait d'un coup, par une seule fonction

- **Date** : 2026-12-11
- **Statut** : acceptée
- **Complète** la fiche 0146 (stockage des notes : fichier temporaire à nom unique, puis renommage) et la règle « Back » de `CLAUDE.md` (toute écriture de fichier est atomique).

## Constat

La règle « fichier temporaire à nom unique dans le même dossier, puis renommage » était écrite à la main à neuf endroits, dont deux avec un fichier temporaire à nom fixe :

- la clé de branchement s'écrivait par `cle.json.enregistrement` : deux enregistrements en même temps partageaient ce fichier (le second renommage échouait, « fichier introuvable ») ; un reste d'arrêt brutal gardait ses droits (0644), et la clé remplacée par lui devenait lisible par les autres comptes ; un lien symbolique laissé sous ce nom recevait la clé ;
- le rapport de l'essai de l'application réelle s'écrivait par `rapport.json.partiel`, avec les mêmes collisions.

Les autres copies (notes, versions de l'historique, pièces jointes, exports, gestes en attente, préférences, fichiers d'un modèle de sens) avaient chacune leur façon : nom tiré au hasard, nom tiré de la version, création exclusive, `tempfile::NamedTempFile`, ou `<fichier>.part` à nom fixe.

## Décision

- **Une seule fonction**, `write_at_once` (`crates/infrastructure/src/fs_temporary.rs`, exportée par la crate `infrastructure`) : un fichier temporaire caché à nom unique tiré au hasard (`.<64 bits>.enregistrement`), créé seul (`create_new`), dans le dossier du fichier visé ; l'appelant le remplit ; il est mis sur le disque, puis renommé à la place du fichier visé. Ses options (`AtOnce`) : `date` (la date de modification gardée), `private` (droits 0600 dès la création : clé de branchement, préférences), `keep_existing` (un lien au lieu du renommage : un fichier déjà là n'est jamais remplacé, l'écriture échoue ; pièces jointes, gestes en attente). Aucun fichier temporaire ne reste après un échec.
- **Tous les endroits l'appellent** : notes, versions de l'historique, pièces jointes, exports, gestes en attente (la réservation du numéro reste un fichier vide créé seul), préférences, clé de branchement, fichiers d'un modèle de sens (reçus directement dans le fichier temporaire ; un reste d'arrêt brutal de plus d'une heure est retiré au téléchargement suivant, comme l'ancien `<fichier>.part`), rapport et fichiers de l'essai de l'application réelle.
- **Contrôle de la barrière** : `scripts/controle-ecritures-d-un-coup.sh` refuse, dans le code (hors tests) de toutes les crates, tout `fs::rename(…)`, `rename` importé de `std::fs`, `NamedTempFile` et `.persist(…)`, sauf les exceptions de `scripts/renommages-exceptions.txt` : la fonction elle-même et les déplacements de vrais fichiers (renommer ou déplacer une note ou un dossier, l'historique qui suit la note, un geste ou des préférences illisibles mis de côté). Chaque exception donne son nombre exact de renommages : un de plus est refusé, un de moins rend l'exception périmée. Ses preuves : `scripts/test-controle-ecritures-d-un-coup.sh`, jouées quand ces scripts changent et à `--fonction`.

## Tests

- Échouaient avant : `a_temporary_left_by_an_old_crash_never_makes_the_key_readable_by_others`, `a_link_left_under_a_temporary_name_never_receives_the_key`, `keys_saved_at_the_same_time_all_succeed_and_leave_one_whole_private_key` (clé de branchement) ; `a_report_is_written_even_when_a_neighbour_bears_its_old_partial_name`, `reports_written_at_the_same_time_all_succeed_and_one_stays_whole` (rapport de l'essai).
- `fs_temporary.rs` : écritures simultanées sur un même fichier (toutes réussissent, une reste entière, aucun temporaire), droits 0600 conservés au remplacement, date gardée, fichier déjà là gardé, échec du remplissage ou du renommage sans reste.
- `an_old_temporary_file_left_by_a_crash_is_removed_and_a_recent_one_kept` (modèle de sens).

## Écarté

- Une liste d'exceptions par fichier sans nombre (comme les autres contrôles) : un fichier qui déplace déjà une note aurait pu renommer un temporaire de plus sans être vu.
- Réserver le numéro d'un geste par le lien du geste lui-même (sans fichier de réservation) : un numéro pris par une autre fenêtre pendant l'écriture ne se voit plus que par l'échec du lien, et les gestes interrompus pendant leur réservation changeaient de numérotation.
