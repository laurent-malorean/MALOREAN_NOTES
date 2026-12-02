# 0152 — Regroupement des tests d'infrastructure : trois programmes de test au lieu de vingt-neuf

- **Date** : 2026-12-02
- **Statut** : acceptée (décision de l'agent chargé du regroupement, effet sur GitHub à confirmer par la prochaine nuit mesurée)
- **Complète** la fiche 0149 (même défaut, traité ici pour `infrastructure`, qu'elle laissait en points ouverts). Les fiches plus anciennes qui citent `crates/infrastructure/tests/<fichier>.rs` désignent maintenant `crates/infrastructure/tests/adapters/<fichier>.rs` ; elles ne sont pas réécrites.

## Constat

Chaque erreur essayée par la mutation recompile la crate et lie tous ses programmes de test. `infrastructure` en avait 29 : le code de la crate (ses tests unitaires), 27 fichiers de `crates/infrastructure/tests/*.rs`, et le dossier `tests/meaning/` (déjà un seul programme).

## Mesures (Mac de développement, une CI de fin de fonction tournait en parallèle sur un autre dossier)

`touch crates/infrastructure/src/fs_history.rs` puis `cargo test -p infrastructure --no-run`, même dossier de compilation, temps processeur (utilisateur + système) :

- Avant, 29 programmes : 41,0 s et 40,1 s (durée 17,1 s et 15,3 s).
- Après, 3 programmes (code de la crate, `adapters`, `meaning`) : 7,5 s, 7,0 s et 6,8 s (durée 6,7 s, 5,7 s et 5,5 s). Environ 5,7 fois moins de temps processeur par reconstruction.
- Tests : `cargo test -p infrastructure`, somme des lignes « test result » : 399 réussis, 0 échec, 2 ignorés avant ; 399, 0, 2 après, trois passages de suite.
- Non mesuré : un `cargo mutants` ciblé (compilation de départ à froid de candle et des dépendances, sur un Mac déjà occupé) ; le gain par erreur sur GitHub reste à lire sur la prochaine nuit.

## Décisions

1. **Les 27 fichiers de `crates/infrastructure/tests/*.rs` deviennent les modules de `crates/infrastructure/tests/adapters/`** (`git mv`, un seul programme, `main.rs` déclare les modules). Rien n'est resté à part : ni `apple_voice`, `apple_writing`, `swift_feed` (le `#![cfg(target_os = "macos")]` du fichier devient la condition de son module), ni les fichiers lourds. Seuls changements dans les fichiers déplacés, tous des chemins : les deux `include_str!` de `claude_code_cli.rs` (`../claude_streams/…`, les flux enregistrés restent à leur place car les tests unitaires de `src/` les lisent aussi) et le nom du test que `claude_code_cli.rs` rejoue dans un processus fils avec des variables d'environnement (`claude_code_cli::claude_code_receives_only_the_kept_variables`, son nom complet dans le programme partagé ; sans ce changement le test échouait). Les modules se partagent un processus et jouent en parallèle.
2. **`tests/meaning/` reste à part** : c'est déjà un seul programme, et ses modules s'appellent entre eux par `crate::`, chemin qui changerait en s'imbriquant.
3. **État global vérifié** (recherche de `set_var`, `remove_var`, `set_current_dir`, `static`, `OnceLock`, chemins `/tmp` fixes, ports) : aucun test ne change l'environnement ni le dossier courant ; `HOME` est seulement lu ; les prises Unix sont dans des dossiers temporaires (le chemin `/tmp/malorean-outils-x/…` d'un test n'est qu'une valeur de configuration, jamais ouvert). Le test « aucune prise réseau ouverte » relève les prises de tout le processus, désormais partagé : aucun autre test de `adapters` n'ouvre de port (le test des serveurs de Claude ne fait que lire un texte), il reste donc vrai. Aucun verrou de test n'a été nécessaire.
4. **Tests ignorés** : inchangés (`apple_voice` écoute le micro, `meaning/real_download` télécharge le modèle).
5. **Contrats partagés** (`crates/application/src/testing/*_contract.rs`) : appelés comme avant.
6. **Garde-fou** : `scripts/test-ci-mutation-groupes.sh` (scénario 7) refuse plus de 6 fichiers `.rs` à la racine de `crates/infrastructure/tests/`, comme pour l'api (fiche 0149), et exige `tests/adapters/main.rs`. Un nouveau test se range dans `tests/adapters/` (ou `tests/meaning/`).
7. **Groupes de mutation inchangés** (`scripts/mutation-groupes.json`) : `cargo mutants --list` donne 118 erreurs pour `infrastructure-notes`, 112 `index`, 33 `modeles-de-sens`, 46 `calcul-surveillance`, 28 `historique`, 70 `preferences-cles`, 62 `claude-lancement`, 65 `claude-flux`, 61 `sockets-systeme`, 187 `autres` (4 parties de 47). Avec la coupure à 150 minutes, des groupes qui tenaient déjà en 26 à 52 minutes avec 29 programmes à lier, et une reconstruction environ 5,7 fois moins coûteuse, un découpage en parties de 20 erreurs n'est pas justifié sans mesure sur GitHub : il multiplierait les compilations de départ.

## Points à décider

- Après la prochaine nuit, comparer les durées des groupes d'`infrastructure` (journaux et résumé) : si elles ont baissé comme attendu, les gros groupes (`notes`, `index`) peuvent perdre leur marge ; sinon, la durée est dans les tests eux-mêmes (le programme `adapters` rejoue ses 290 tests à chaque erreur) et non dans la liaison.
