# 0165 — Version traçable : le commit dans l'application, une somme de contrôle par `.dmg`

> **Partie sommes de contrôle supprimée le 04/12/2026** : `scripts/sommes-de-controle.sh` et la Release qui joignait `SHA256.txt` ont été retirés avec la fabrication du `.dmg` (voir la fiche 0083). Reste : le commit fixé à la compilation par `crates/app/build.rs` et affiché dans les Réglages.

- **Date** : 2026-12-03
- **Statut** : acceptée
- **Complète** les fiches 0083 (application fabriquée sur GitHub), 0115 (version pour Mac Intel) et 0153 (journal technique).
- **Spécification** : `doc/specs/journal-technique.md` (§ Dans les Réglages) ; usage : `doc/developpement/installer-sur-un-autre-mac.md`.

## Contexte

Une application distribuée (un `.dmg` de la Release) ne disait pas de quel code elle venait, et rien ne permettait de vérifier qu'un `.dmg` téléchargé était celui que GitHub avait fabriqué.

## Décision

1. **Le commit est fixé à la compilation** par `crates/app/build.rs`, jamais lu à l'exécution : `git rev-parse --short=12 HEAD` ; sans Git ou hors dépôt (archive des sources), la variable `GITHUB_SHA` ; sinon rien (l'application dit « inconnu »). La règle de choix (`crates/app/build_commit.rs`) est un fichier partagé avec `tests/build_commit.rs`, qui la joue sans Git : seul un numéro de commit (7 à 40 caractères hexadécimaux minuscules, gardé sur 12) est conservé ; un chemin, un nom de machine ou un message d'erreur est écarté, donc la valeur ne porte aucune information personnelle. Le commit de Git passe avant `GITHUB_SHA`. `MALOREAN_COMMIT_MODIFIED` s'ajoute quand `git status --porcelain --untracked-files=no` n'est pas vide (changements suivis non commités) ; jamais avec `GITHUB_SHA` (rien à comparer).
2. **Rust le donne à l'interface par une commande** `app_build_info` (`AppBuildItem` : `version`, `commit` ou rien, `modified`, type généré dans `ui/src/bridge/generated/`), dont l'état est posé par l'assemblage (`crates/app/src/main.rs`), comme le dossier du journal. La couche `api` ne lit aucune variable de compilation. Rust n'envoie aucun texte à afficher : « inconnu » et « modifications non commitées » sont des clés du catalogue (`reglages-journal-technique-commit-inconnu`, `-commit-modifie`), traduites dans les six langues.
3. **L'interface l'affiche** dans la catégorie « Journal technique » des Réglages, au-dessus du dossier du journal : « Version de l'application » et « Commit de la version », en liste de définition, textes sélectionnables qui passent à la ligne. Pas de nouvel écran.
4. **Une somme de contrôle SHA-256 par `.dmg`** : `scripts/sommes-de-controle.sh <dossier>` (preuves : `scripts/test-sommes-de-controle.sh`) écrit `MALOREAN-Notes-<numéro>-SHA256.txt`, une ligne `somme  nom` par `.dmg` (format de `shasum -a 256`, relu par `shasum -a 256 -c`), atomiquement ; il refuse un `.dmg` mal nommé ou deux numéros différents. La tâche `publier` de `application.yml` (qui récupère désormais le dépôt pour l'avoir) le joue sur les `.dmg` téléchargés, joint le fichier à la Release avec les deux `.dmg`, et écrit dans le texte de la Release le commit complet (`github.sha`) et les sommes. Les sommes sont donc celles des fichiers exacts publiés.

## Conséquences

- Relier une application au code : Réglages, Journal technique, les 12 caractères du commit ; `git show <commit>`. Vérifier un téléchargement : `shasum -a 256 -c` (procédure dans `doc/developpement/installer-sur-un-autre-mac.md`).
- Une compilation locale à arbre modifié le dit (« modifications non commitées ») ; la Release, fabriquée sur une copie propre, ne devrait jamais le dire. Un commit marqué modifié sur une Release est un signal à examiner.
- Le travail GitHub n'a pas pu être joué depuis le Mac de développement : sa forme est vérifiée par `scripts/test-version-coherente.sh`, son premier essai réel se fait à la prochaine Release.
- Limite : `build.rs` relit Git quand `HEAD`, sa branche, l'index ou `crates/app/src` changent ; une modification d'une autre crate sans commit ni `git status` ne relance pas le calcul, le marqueur « modifié » peut alors être en retard sur une compilation de développement (jamais sur une Release, construite d'un dépôt propre).
- Écarté : lire le commit à l'exécution (`git` absent d'un Mac d'utilisateur) ; envoyer un texte « inconnu » depuis Rust (texte en dur côté Rust, non traduit) ; signer les sommes (la signature Apple reste dans « De côté »).
