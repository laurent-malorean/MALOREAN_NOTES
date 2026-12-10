# 0149 — Recalibrage de la mutation de l'api : moins de programmes de test à lier, parties de 20 erreurs, coupure à 150 minutes

- **Date** : 2026-12-02
- **Statut** : acceptée (décision de l'agent chargé du recalibrage, à confirmer par la prochaine nuit mesurée)
- **Complète** les fiches 0059 (groupes en parties) et 0053 (rejeu des dépassements), inchangée sur le reste.

## Contexte : la nuit du 02/12/2026

- Exécution `mutation` lancée à la main le 01/12 : 80 travaux, 26 groupes rouges. Les journaux et les bilans joints (`outcomes.json`) de 40 groupes de l'api ont été lus.
- **23 groupes de l'api** ont été coupés par la limite de 57 minutes de leur étape (réglage du projet, pas une limite de GitHub : 360 minutes par travail). Les 16 survivants réels sont en dessous.
- Les groupes de `domain` et `application` (Linux) ont tous fini en 6 à 39 minutes ; `infrastructure` (macOS) en 6 à 52 minutes, avec deux dépassements de 57 minutes sur d'autres passages (`infrastructure-index`, `infrastructure-notes`).

## Mesures

Sur les bilans joints par GitHub (machines macOS ARM, `--jobs 4`), 781 erreurs viables et 291 non compilables de l'api :

- **Une erreur viable** coûte en moyenne 456 s de compilation (médiane 438 s) pour 8 s de tests (maximum 90 s) : le temps est la compilation, pas les tests. Avec 4 tâches en parallèle, cela fait environ 114 s de machine par erreur viable.
- **Une erreur non compilable** coûte en moyenne 87 s (médiane 53 s) : la crate seule est vérifiée, rien n'est lié.
- Compilation de départ (froid, dépendances de Tauri comprises) : 131 à 259 s.
- La durée d'un groupe est la somme des compilations divisée par 4, plus le départ : 34 erreurs dont 73 % viables font environ 55 minutes. C'est ce qui a coupé les groupes à 57 minutes.
- Les 54 minutes de `api-commandes` n'ont essayé que 58 erreurs sur 141 listées.

**Pourquoi une erreur viable coûte autant** (mesures sur le Mac de développement, temps processeur de `cargo test -p api --all-features --no-run` après modification d'un fichier de l'api, trois essais par cas) :

- La crate `api` avait **26 programmes de test** : le code de la crate, et un par fichier de `tests/` (`ipc_*.rs`, 25 fichiers). Cargo lie chacun à toute la crate, Tauri compris, soit 1,25 Go de binaires écrits à chaque erreur.
- Reconstruction avec les 26 programmes : 58,6 s, 51,7 s et 48,1 s de temps processeur. Le code de la crate seul : 3,6 s ; un programme d'IPC seul : environ 4 s. Les liaisons font donc plus de 90 % du coût.
- **`CARGO_PROFILE_DEV_DEBUG=0` n'apporte rien** (mesuré, même reconstruction : 57,4 s, 53,9 s et 55,4 s) : écarté.
- Non mesurés, donc non retenus : `sccache`, le cache de `target/` avec `actions/cache` (il ne ferait gagner que la compilation de départ des dépendances, une fois par partie), un autre nombre de `--jobs` (la machine a 3 cœurs).

## Décision

1. **Réunir les programmes de test d'IPC** : 20 fichiers de `crates/api/tests/ipc_*.rs` deviennent les modules de `crates/api/tests/ipc_commands/` (un seul programme, `main.rs`), 123 tests, aucun changé hors du chemin des fichiers inclus. `ipc.rs`, `ipc_export.rs` (zone d'autres travaux en cours) et `ipc_menu.rs` (sans lanceur de tests habituel) restent à part : 4 programmes d'IPC au lieu de 25. Même reconstruction après une vraie erreur : 15,1 s, 14,3 s et 14,1 s de temps processeur (environ 3,5 fois moins). Le contrôle `scripts/test-ci-mutation-groupes.sh` refuse plus de 6 fichiers dans `crates/api/tests/` : un nouveau test d'IPC se range dans `tests/ipc_commands/`.
2. **Parties de 20 erreurs listées au plus pour l'api** (champ `erreurs_max_par_partie` de la crate dans `scripts/mutation-groupes.json`, vérifié par le même contrôle avec la liste de cargo-mutants) : `api-outils-lecture` 171 erreurs en 9 parties, `api-outils-ecran` 110 en 6, `api-claude-reglages` 130 en 7, `api-commandes` 141 en 8, `api-session` 167 en 9, `api-autres` 746 en 38 : 77 travaux au lieu de 41. Plus de parties coûtent la compilation de départ en plus ; moins de parties n'ont pas été retenues pour garder de la marge.
3. **Coupure à 150 minutes** (étape de mutation ; travail à 160) au lieu de 57 (60). GitHub accepte 360. La marge est celle des variations de vitesse des machines : sur une partie de 20 erreurs, 14,6 viables et 5,4 non compilables, avec les coûts mesurés sur GitHub avant la réunion des programmes (114 s et 22 s de machine, départ 200 s, installation 90 s), le pire cas est d'environ 35 minutes. Avec le gain mesuré sur le Mac (environ 3,5 fois sur la compilation d'une erreur viable), on attend environ 15 minutes : valeur à confirmer par la prochaine exécution, pas encore mesurée sur GitHub.
4. **Machines** : inchangées. `domain` et `application` jouent déjà sur Linux (rien de macOS : ni `objc2`, ni `target_os` dans leurs sources). `infrastructure` reste sur macOS : `candle` est tiré avec la fonction `accelerate` pour toute cible (`Cargo.toml` de l'espace de travail), qui lie le cadre Accelerate d'Apple, et le code porte du `objc2` et des tests réservés à macOS. `api` reste sur macOS : ses dépendances Apple sont conditionnelles et le code a une version de secours hors macOS, mais ses tests (menus du Mac sans lanceur de tests, impression PDF, Tauri qui demande les bibliothèques GTK et WebKitGTK sous Linux) n'ont jamais tourné hors macOS ; rien ne permet de l'affirmer sans l'essayer. Essai possible à part : une exécution à la demande d'un seul groupe de l'api sur `ubuntu-latest`.

## Les 16 survivants de la nuit, et leur test

Chaque test a été vérifié : l'erreur est rejouée à la main sur la ligne, le test visé passe au rouge, puis le code est rétabli.

- `crates/domain/src/plain_text.rs`, `link_at`, ligne 191 (`open + 1` devenu `open * 1`) : erreur **équivalente** (`open` désigne un `[`, chercher le `]` à partir de lui ou du caractère suivant donne le même résultat). Code simplifié (`find(open, "]")`), commentaire à côté ; aucune exclusion.
- Même fonction, ligne 195 (`close + 2` devenu `close - 2`) : test `a_closing_parenthesis_inside_the_link_text_does_not_end_the_link` (une parenthèse fermante dans le texte du lien, et un lien au texte vide).
- `crates/api/src/session/app_tools/meaning.rs`, `typed_name_of`, lignes 45, 46 et 47 (branches agenda 12, événement d'agenda 12, reporting supprimées) : test `the_agenda_12_its_events_and_the_reporting_have_their_type_name`.
- Même fichier, `containers_of`, lignes 60 et 61 (branches événement d'agenda 12 et agenda 12 supprimées) : test `a_container_is_a_crm_for_a_crm_record_an_agenda_for_an_event_and_nothing_else` (la fonction devient `pub(super)` pour être appelée par le test, comme `typed_name_of`).
- `crates/api/src/session/saving.rs`, `rename_note`, ligne 67 (`!=` devenu `==`) : deux tests dans le nouveau fichier `session/renaming_pending_tests.rs` (`saving.rs` est dans la zone d'autres travaux) : un contenu renommé attend sa version sous son nouveau chemin seulement ; un renommage qui garde le même fichier n'ajoute rien à attendre.
- `crates/api/src/commands/crm_fiches.rs`, ligne 19 (`crm_fiches_in_trash` rend toujours 1) : test d'IPC `the_count_is_the_number_of_fiches_of_the_crm_and_zero_for_an_ordinary_note` (3 fiches, puis une note ordinaire : 0).
- `crates/api/src/session/app_tools/canvas_changing.rs`, ligne 269 (`arrow_changed` sans `path`) : test `the_added_arrow_comes_back_with_the_path_of_its_canvas`.
- Même fichier, ligne 347 (`group_place` : garde toujours vraie, et `&&` devenu `||`) : test `a_group_around_cards_has_no_size_of_its_own` (des cartes avec seulement `width`, puis avec seulement `height` : refusé).
- `crates/api/src/session/app_tools/crm.rs`, ligne 523 (`+` devenu `-` et `*` dans le compte des textes coupés) : test `the_cut_texts_of_actions_people_and_companies_are_all_counted` (une action, une personne, une entreprise coupées : « 3 record(s) have a cut text »).
- `crates/api/src/session/app_tools/crm_changing.rs`, ligne 488 (`change_person` : garde de l'e-mail toujours vraie, et `&&` devenu `||`) : test `only_an_email_is_checked_against_the_other_persons` (un autre champ qui reçoit l'e-mail d'une autre personne : aucun avertissement).

## Mise à jour du 10/12/2026 : nuits de mutation (fiche 0184)

- Les 08 et 09/12, 29 et 22 travaux macOS n'ont jamais eu de machine (5 au plus en même temps ; GitHub abandonne après 5 h 53 à 6 h 19 d'attente). Tout macOS demande environ 8 h 30 de machine par nuit : les travaux macOS se jouent désormais en deux nuits, Linux chaque nuit ; l'api passe à des parties de 25 erreurs (70 travaux au lieu de 83), `infrastructure` fusionne deux paires de petits groupes ; 84 travaux macOS, 42 par nuit. Détail et mesures dans la fiche 0184.

## Points ouverts

- **`infrastructure` a le même défaut** : 25 programmes de test dans `crates/infrastructure/tests/`. Non touché ici (`fs_note_store`, `json_preferences` et l'export sont dans la zone d'autres travaux en cours). À regrouper de la même façon quand ces travaux sont fusionnés ; `ipc.rs` et `ipc_export.rs` de l'api aussi.
- Le contrôle de taille des parties n'existe que pour l'api (`erreurs_max_par_partie`) ; `infrastructure` (4 parties de 37 erreurs au plus) peut le recevoir.
