# 0163 — Un CRM ne revient pas dans un dossier déjà rempli de notes

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/specs/crm.md` (§ 4.1 Rangement, § corbeille), `doc/format/crm.md`, `doc/format/agenda-12.md`, `doc/mcp/notes.md`. Complète la fiche 0158 (« hors périmètre ») et la fiche 0091.
- **Origine** : la fiche 0158 laissait ouvert le cas d'un dossier qui contient des notes ordinaires avant qu'un CRM du même nom n'y rattache ses fiches : il restait montré, non protégé, et pouvait être renommé, déplacé ou jeté, le CRM perdant ses fiches. Décision de produit de l'utilisateur, le 02/12 : **refuser**, avec un message clair (« Un dossier « Clients » contient déjà des notes : choisis un autre nom pour le CRM »), plutôt que de cacher, déplacer ou renommer quoi que ce soit.

## Décision

Aucun geste de l'application ne fait d'un dossier qui contient une note qui n'est pas une fiche de ce CRM (sous-dossiers compris) le dossier des fiches d'un CRM (ou des événements d'un agenda 12). Un dossier qui n'existe pas, vide, ou qui ne contient que les fiches du CRM est accepté, comme avant.

La règle est écrite une seule fois : `ensure_fiche_folder_is_free` (application, `crm_fiches`), qui s'appuie sur `CrmFiches::of` du domaine (la fiche d'un autre CRM n'est pas une fiche de celui-ci). Refus par l'erreur `FolderAlreadyHoldsNotes` (clés `erreurs-dossier-deja-rempli-crm` et `erreurs-dossier-deja-rempli-agenda`, paramètre `nom` : le nom du dossier ; six langues ; l'outil MCP rend la phrase en français) : « un dossier « Clients » contient déjà des notes : choisis un autre nom pour le CRM ». Rien ne bouge avant le refus.

## Les voies, une par une

- **Créer un CRM** (`CreateCrm`, `create_crm`, `create_note` d'un CRM, clic droit, palette, Claude), **le renommer** (`RenameNote`, `rename_note`) et **le déplacer** (`MoveNote`, `move_note`) : ces trois gestes prennent déjà le premier nom libre (« Clients 2 », `clients-2`, fiche 0117) quand un dossier porte le nom du CRM, casse et forme Unicode ignorées. Le dossier des fiches n'est donc jamais un dossier existant : aucun mélange ne peut naître par ces voies, et le dossier rempli reste visible, intact, à sa place. Ce choix (le suffixe) est celui qui était déjà documenté ; il n'est pas remplacé par un refus. Des tests (application et attaque MCP) l'affirment.
- **Restaurer un CRM (ou un agenda 12) de la corbeille** (`Trash::restore_note`) : seule voie où le CRM revient dans le dossier de son nom sans changer de nom (ses fiches fusionnent dans le dossier s'il existe, fiche 0091). Elle est **refusée** si ce dossier contient une note qui n'est pas une fiche du CRM ; le CRM et ses fiches restent à la corbeille. Une note ordinaire qui était restée dans l'ancien dossier quand le CRM est parti (ancien dossier mélangé) bloque donc le retour tant qu'elle y est : on la range ailleurs, puis on restaure.
- **Restaurer un dossier ou toute la corbeille** (`Trash::restore_folder`) : même contrôle avant tout changement pour chaque CRM (ou agenda 12) qu'il contient ; rien n'est remis si l'un est refusé (comme pour la fiche 0158).
- **MCP** : la restauration n'est pas un outil MCP ; les outils `create_crm`, `rename_note` et `move_note` ne peuvent pas rencontrer ce refus (ils prennent le nom libre). Le texte d'erreur est le même partout si une voie future le déclenche.
- **Hors de l'application** (Finder, Obsidian, iCloud, script) : un dossier rempli et un CRM du même nom posés à la main restent ce qu'ils sont (dossier montré, non protégé, comme avant). L'application ne peut pas l'empêcher et ne le corrige pas.

## Écarté

- Refuser aussi la création, le renommage et le déplacement : le suffixe qu'ils prennent déjà évite le mélange sans rien bloquer, et la règle de nom libre est commune à tous les contenus (fiche 0117).
- Restaurer sous un nom libre (suffixe) : la fusion dans le dossier du nom est voulue (fiche 0091) pour les fiches restaurées seules d'abord ; la décision de l'utilisateur est de refuser.
- Détruire, déplacer ou renommer le dossier rempli : jamais, rien n'est touché sans décision de l'utilisateur.
