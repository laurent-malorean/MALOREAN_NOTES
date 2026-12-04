# 0170 — Un index qui ne s'ouvre pas n'est effacé que sur dommage prouvé

- **Date** : 2026-12-04
- **Statut** : acceptée (décision de l'utilisateur après l'audit des erreurs ignorées, option A)
- **Complète** la fiche 0028 (index SQLite reconstructible) et la fiche 0153 (journal technique). Audit : `doc/developpement/audit-erreurs-ignorees.md`. Vocabulaire : « Dommage prouvé », « Index non ouvert » (`doc/ontology.md`).

## Contexte

L'index d'un espace de travail est reconstructible : à l'ouverture, un fichier d'index qui ne s'ouvrait pas était effacé et refait à vide, quelle que soit la cause, et le journal technique disait « abîmé ou d'un autre format ». Or un fichier qui ne s'ouvre pas peut être sain : une base occupée par un autre processus, un droit retiré, une erreur d'entrée-sortie passagère, un disque plein. L'effacer perdait l'index (et les vecteurs de sens, longs à recalculer) pour rien, et le journal accusait un dommage qui n'existait pas.

## Décisions

1. **Trois issues à l'examen du fichier** (`crates/infrastructure/src/sqlite_index/examining.rs`, `Examined`) : **utilisable** ; **à refaire** (absent, ou **dommage prouvé**, ou **autre format**) ; **impossible à examiner**. Le dommage n'est prouvé que si le moteur de base lui-même le dit (`SQLITE_CORRUPT` ou `SQLITE_NOTADB`, `is_damage`). Un autre format se lit sur une base lisible (autre `user_version`, tables manquantes, format précédent déjà doté de la table des liens). Toute autre erreur (base occupée, verrouillée, ouverture impossible, droits, lecture seule, entrée-sortie, disque plein, mémoire) est « impossible à examiner » : **le fichier n'est ni effacé ni remplacé**.
2. **L'ouverture échoue** pour un fichier impossible à examiner (`StoreError::Unavailable`). Le cas d'usage d'ouverture de l'espace (`Session::open_state`) la rend en `AppError::IndexNotOpened` (clé `erreurs-index-non-ouvert`, six langues) : l'espace de travail **n'est pas ouvert, jamais ouvert avec un index vide**, rien n'est effacé, les notes ne sont pas touchées. Le message dit la cause en mots simples (base occupée, droits refusés, erreur du disque), sans chemin ni nom de fichier ; la cause technique est au journal.
3. **Réessayer** : l'espace reste dans la liste ; l'ouvrir de nouveau (sélecteur d'espace de travail, ou relancement de l'application) refait l'examen. Aucun état dégradé n'est ajouté : un espace sans index n'existe pas, il est ouvert avec son index ou fermé avec son erreur. Au lancement, l'erreur d'ouverture du dernier espace est déjà dite par l'écran d'accueil (`launch`).
4. **Journal technique** (`doc/specs/journal-technique.md`) : trois lignes distinctes pour `open-index`, sans nom de fichier : `recreated` avec la cause `damaged` (dommage prouvé), `recreated` avec la cause `another format` (autre format), `failed` avec la phrase technique du moteur (impossible à examiner, fichier laissé tel quel). L'ancienne cause unique « damaged or of another format » n'existe plus.
5. **Inchangé** : un index qui se révèle abîmé en cours d'usage perd son fichier (le moteur le dit déjà : `use-index`, `damaged`) ; « Reconstruire l'index » repart d'une base neuve (demande explicite de l'utilisateur).

## Preuves

- `crates/infrastructure/tests/adapters/sqlite_index.rs` : un index dont le fichier n'est pas lisible (droits retirés) échoue sans être effacé (octets identiques avant et après, relisible ensuite) et journalise `failed` sans « recreated » ni nom de fichier ; un index d'un autre format journalise « another format » et pas « damaged » ; un fichier qui n'est pas une base journalise « damaged » seulement.
- `crates/infrastructure/src/sqlite_index/tests.rs` : seuls `CORRUPT` et `NOTADB` prouvent un dommage ; occupé, verrouillé, ouverture impossible, droits, lecture seule, entrée-sortie, disque plein et mémoire ne prouvent rien.
- `crates/api/src/session/index.rs` : un index qui ne s'ouvre pas laisse l'espace fermé, avec la clé `erreurs-index-non-ouvert` et sans la cause dans le message ; un espace dont l'index était occupé s'ouvre quand on l'ouvre de nouveau.
