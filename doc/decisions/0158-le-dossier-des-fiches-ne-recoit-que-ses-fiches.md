# 0158 — Le dossier des fiches ne reçoit que ses fiches

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/specs/crm.md` (§ 4.1 Rangement), `doc/mcp/dossiers.md`, `doc/mcp/notes.md`, `doc/format/crm.md`, `doc/format/agenda-12.md`. Complète la fiche 0147 (§ 1) et remplace sa phrase « un dossier qui contient aussi une note ordinaire n'est pas protégé ».
- **Origine** : les tests d'attaque du serveur MCP (fiche 0156) ont trouvé qu'une IA pouvait déposer une note ordinaire dans le dossier des fiches d'un CRM (caché, donc impossible à remplir à la main), ce qui le rendait visible dans la liste, donc non protégé ; elle le renommait ensuite et le CRM perdait ses fiches. Décision de produit de l'utilisateur, le 02/12 (option « le dossier reste protégé »).

## Décision

Tant que son CRM (ou son agenda 12) existe, le dossier de ses fiches (ou de ses événements), sous-dossiers compris, **ne reçoit que ses fiches (ou ses événements)**. Aucune note ordinaire, aucun autre contenu (cahier de recherche, carte mentale, canvas, reporting, autre CRM, agenda 12) et aucun dossier n'y entre, par aucune voie. Le dossier reste donc caché et protégé (renommage, déplacement, corbeille, fiche 0147) tant que son CRM existe.

La règle est écrite une seule fois : `fiche_folder_accepts` (domaine, ce qu'un dossier de fiches accepte : les fiches d'un CRM, les événements d'un agenda 12, rien d'autre) et `ensure_fiche_folder_accepts` (application, `crm_fiches`), qui cherche le dossier de fiches au-dessus d'un dossier (même définition que la fiche 0147 : porte le nom d'un CRM voisin et ne contient que ses fiches). Refus par l'erreur `OnlyFichesInTheirFolder` (clé `erreurs-dossier-fiches-reserve`, six langues ; l'outil MCP rend la phrase en français). L'écran, les outils MCP et Claude passent tous par ces cas d'usage.

## Les voies d'entrée

- **Écrire une note** : `NoteEdit` est déjà le seul chemin d'écriture d'une note (fiche 0150, contrôle de la barrière) ; `create` refuse une note qui n'est pas une fiche du dossier. Cela couvre d'un coup : création d'une note (écran, `create_note`), note depuis un modèle, note du jour du journal, canvas, cahier de recherche, carte mentale, reporting, CRM, agenda 12, copie de conflit, note de favoris. Les fiches du CRM lui-même (`CrmFiches`, création d'une fiche) et les événements de l'agenda sont acceptés : ils sont ce que le dossier reçoit.
- **Changer le type d'une fiche** : `overwrite` et `overwrite_keeping_date` refusent qu'une fiche (ou un événement d'un agenda 12, qui se modifie comme une note simple) devienne un autre type dans son dossier (en ôtant son `type:`), ce qui le rendrait visible. Sans changement de type, rien n'est contrôlé : une frappe ne coûte rien de plus.
- **Déplacer une note** (`MoveNote`) : refusée si le dossier d'arrivée est un dossier de fiches qui n'accepte pas son type. La fiche reste libre de changer de sous-dossier chez son CRM ; un événement va dans les archives de son agenda 12 ; un CRM emporte toujours ses fiches.
- **Restaurer de la corbeille** (`Trash::restore_note`, `restore_folder`) : refusée avant tout changement (la note reste dans la corbeille) si elle irait dans un dossier de fiches qui ne l'accepte pas. La restauration d'un CRM, qui remet ses fiches (`restore_with`), n'est pas touchée.
- **Créer un dossier dedans** (`CreateFolder`) : refusé. Un dossier créé là serait caché et protégé donc impossible à retirer.
- **Déplacer un dossier dedans** (`MoveFolder`) : refusé, même vide.
- **Renommer ou déplacer un dossier vers le nom d'un CRM voisin** (`RenameFolder`, `MoveFolder`) : refusé si le dossier contient une note qui ne serait pas une fiche de ce CRM (il deviendrait son dossier de fiches avec un intrus). Un dossier vide ou de fiches seules est accepté.
- **Pièces jointes** : une pièce jointe n'est pas une note (elle vit dans `<note>.assets`, à côté de sa note) ; le dossier des fiches n'est jamais celui d'une note ordinaire, donc rien n'y arrive par cette voie.
- **Écriture hors de l'application** (Finder, Obsidian, iCloud, script) : l'application ne peut pas l'empêcher ; elle laisse la note en place sans la lire comme une fiche, et le dossier est alors montré, comme avant (fiche 0147, § 1).

## Pas touchés

- Le CRM et l'agenda 12 eux-mêmes : créer, renommer, déplacer, mettre à la corbeille ou restaurer un CRM emporte toujours son dossier (`CrmFiches`, fiche 0091). Des tests l'affirment.
- Les dossiers qui ne portent le nom d'aucun CRM, et les notes d'un dossier de CRM qui contenait déjà une note ordinaire (voir ci-dessous).

## Hors périmètre, traité par la fiche 0163

Un dossier qui contenait déjà des notes ordinaires avant la création d'un CRM du même nom reste non protégé et montré : la règle ne le reconnaît pas comme un dossier de fiches. La fiche 0163 empêche l'application d'en fabriquer un : la création, le renommage et le déplacement d'un CRM prennent le premier nom libre, et sa restauration de la corbeille est refusée dans un dossier rempli de notes.

Deux conséquences minces de la règle, acceptées : une note ordinaire mise à la corbeille depuis un dossier avant que le CRM de ce nom naisse ne se restaure plus à cet endroit (elle reste dans la corbeille, avec le message de refus) ; « tout restaurer » de la corbeille est alors refusé en entier.

## Écarté

- Ne refuser que la création : le déplacement, la restauration et le changement de type ouvraient la même brèche.
- Tester seulement par les outils MCP : la règle est dans l'application, l'écran et Claude suivent (tests des cas d'usage, de la session et des attaques MCP).
