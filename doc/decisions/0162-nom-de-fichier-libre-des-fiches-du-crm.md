# 0162 — Le nom de fichier d'une fiche du CRM neuve est libre à la casse près

- **Date** : 2026-12-02
- **Statut** : acceptée (demande de l'utilisateur le 02/12)
- **Complète** les fiches 0146 (intégrité du stockage des notes : la casse ne distingue pas deux noms) et 0150 (création d'une fiche sous la garde du CRM).
- **Spécification** : `doc/specs/crm.md` § 4.7 ; format : `doc/format/crm.md`, « Nom déjà pris ».

## Constat

Le nom de fichier d'une fiche neuve (entreprise, personne, projet, action) était rendu libre en comparant à l'identique les noms du dossier. Or le stockage refuse un nom qui ne diffère d'un fichier existant que par la casse (fiche 0146) : un fichier `Appeler-Paul.md` posé par un autre outil, ou une note ordinaire, faisait refuser la création de l'action « appeler paul » par « nom déjà pris », là où une note ordinaire reçoit `-2`.

## Décision

1. **Une seule règle** : le choix du nom libre d'une fiche passe par `FileName::deduplicated` avec `FileName::is_among`, la règle des notes (casse et forme Unicode ignorées). `file_name_of` et `action_file_name` (domaine, `crm/name.rs`) prennent désormais la liste des fichiers du dossier et appliquent cette comparaison ; les quatre cas d'usage de création (`CreateCompany`, `CreatePerson`, `CreateProject`, `CreateAction`) ne réécrivent plus la comparaison.
2. **Tous les chemins sont couverts sans code de plus** : l'écran du CRM, les outils MCP `create_crm_*` et Claude passent par la session, qui appelle ces quatre cas d'usage. L'agenda 12 ne crée pas de fiche de CRM (ses événements ont leur propre règle, déjà celle des notes).
3. **Ne change pas** : le refus d'un **nom** (titre) déjà porté par une autre entreprise, personne ou projet du CRM (`doc/specs/crm.md` § 4.7, compare sans majuscules, accents ni ponctuation) ; le refus d'un renommage vers un nom pris ; les titres d'actions, libres.
4. **Hors périmètre** : un dossier de fiches qui contenait déjà des notes ordinaires avant la création d'un CRM du même nom (décision de l'utilisateur à venir).

## Tests

Pour chaque sorte de fiche, un fichier du dossier dont le nom ne diffère que par la casse (`Zeta.md`, `ZETA-2.md`) donne `zeta-3.md` et reste intact ; le domaine affirme la comparaison sans casse pour les deux fonctions de nom.
