# 0171 : les dossiers qui manquent sur un chemin se créent par une seule règle

- **Date** : 2026-12-04
- **Statut** : acceptée
- **Complète** les fiches 0158 (le dossier des fiches ne reçoit que ses fiches) et 0147 (le dossier des fiches est protégé). Audit : `doc/developpement/audit-regles-metier.md`.

## Constat

« Créer un dossier et ceux qui lui manquent au-dessus » était écrit cinq fois : le dossier du journal (`CreateDailyNote`), celui des reportings (`OpenWeeklyReporting`), les outils MCP qui créent un contenu dans un dossier neuf (`ensure_folder` de la couche `api`), les dossiers des fiches d'un CRM (`CrmFiles::ensure`) et ceux d'un agenda 12 ou d'un CRM qui déménage (`crm_fiches::ensure_folder`). Seule la copie des outils MCP passait par `CreateFolder`, donc par le refus de la fiche 0158. Les copies du journal et des reportings créaient les dossiers directement : un dossier du journal réglé dans le dossier des fiches d'un CRM (`clients/personnes/Journal`) y laissait un dossier vide, caché et protégé donc impossible à retirer, avant que la création de la note soit refusée.

## Décision

- Un seul cas d'usage, `EnsureFolder` (application, `use_cases/folders.rs`) : il crée, niveau par niveau, les dossiers qui manquent, chacun par `CreateFolder`. Le premier dossier neuf est contrôlé avant d'être créé : un refus ne laisse aucun dossier derrière lui. Le journal, les reportings et les outils MCP l'appellent.
- Les dossiers que **le CRM ou l'agenda 12 crée pour lui-même** (sous-dossiers de ses fiches, dossier de ses événements, archives) ne passent pas par `EnsureFolder` : ils sont le dossier des fiches, que la règle protège. Ils partagent une seule fonction, `crm_fiches::ensure_folder` (la copie de `CrmFiles::ensure` est retirée).
- Rien ne change pour l'utilisateur, sauf le seul cas fautif : un dossier du journal ou des reportings réglé dans un dossier de fiches est refusé sans rien créer (le refus est le même qu'avant ; il nomme le dossier à créer au lieu du dossier du journal).
- **Contrôle de la barrière (09/12/2026)** : `scripts/controle-creations-de-dossiers.sh` refuse tout appel direct `.create_folder(…)` dans `application` et `api` (hors tests), sauf les exceptions motivées de `scripts/creations-de-dossiers-exceptions.txt` ; ses preuves : `scripts/test-controle-creations-de-dossiers.sh`. Un sixième copiste ne passe plus la barrière.
- **Un chemin reçu en entier (09/12/2026)** : la règle « un nom qui existe est lu tel quel, un nom neuf est retaillé » des outils MCP est dans le domaine (`Folder::typed_among`), non plus dans l'api.

## Tests

- `a_journal_inside_the_folder_of_fiches_of_a_crm_creates_no_folder` et `a_reporting_folder_inside_the_folder_of_fiches_of_a_crm_creates_no_folder` (échouaient avant : le dossier restait) ; `EnsureFolder` : chemin créé niveau par niveau, dossier existant laissé, refus avant toute création.

## Écarté

- Une comparaison des dossiers sans tenir compte de la casse dans `EnsureFolder` : elle change un comportement visible (un dossier du journal `Journal` quand `journal` existe est aujourd'hui refusé) ; elle était laissée à la décision de l'utilisateur ; faite le 04/12/2026 (fiche 0172).
