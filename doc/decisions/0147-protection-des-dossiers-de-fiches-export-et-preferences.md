# 0147 — Protéger le dossier des fiches, borner l'export, ne jamais perdre des préférences illisibles

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/specs/crm.md` (§ 4.1 Rangement), `doc/mcp/dossiers.md`, `doc/format/espace-de-travail.md`. Complète les fiches 0089 (dossiers de fiches cachés), 0091 (les fiches suivent leur CRM) et 0025 (export).
- **Origine** : un audit du code Rust contre le référentiel d'ingénierie (règle « une règle métier n'existe qu'à un endroit, appelée par l'écran, par les outils MCP et par Claude » ; « tout chemin reçu devient un type du domaine avant usage » ; « toute écriture de fichier est atomique »).

## 1. Le dossier des fiches d'un CRM est protégé

**Ce qui était cassé** : l'écran cachait le dossier des fiches d'un CRM (fiche 0089), mais les cas d'usage `RenameFolder`, `MoveFolder` et la mise à la corbeille d'un dossier l'acceptaient si le chemin était donné (outils MCP `rename_folder`, `move_folder`, `trash_folder`, Claude). Seule une consigne du serveur MCP le déconseillait : renommé ou déplacé, le dossier ne portait plus le nom de son CRM, et le CRM perdait ses fiches.

**Décision** : la règle est dans le domaine, une seule fois : `is_in_fiche_folder` (même définition que `without_fiche_folders`, qui cache ce dossier : porte le nom du fichier d'un CRM ou d'un agenda 12 et ne contient que ses fiches ou ses événements ; ses sous-dossiers en font partie). Les cas d'usage `RenameFolder`, `MoveFolder` et `TrashFolder` (nouveau ; `Trash::put_folder` n'est plus appelable que par lui) la lisent dans l'index et refusent avec l'erreur `FicheFolderProtected` (clé `erreurs-dossier-fiches-protege`, six langues ; l'outil MCP rend la phrase en français). Toutes les voies passent par ces cas d'usage : écran, outils MCP, Claude.

- **Le CRM lui-même n'est pas touché** : renommer, déplacer ou mettre à la corbeille le CRM emmène son dossier par `CrmFiches` (`crm_fiches.rs`), qui appelle le stockage directement. Des tests l'affirment (renommage, déplacement, corbeille d'un CRM par l'écran et par l'outil).
- **Un dossier qui contient aussi une note ordinaire** n'est pas protégé : il est montré dans la liste, comme avant. *Modifié par la fiche 0158* : l'application ne range plus aucune note ordinaire dans le dossier des fiches (création, déplacement, restauration, changement de type) tant que son CRM existe, il reste donc protégé ; seule une note écrite hors de l'application, ou déjà là avant le CRM, le rend visible.
- **Écarté** : ne refuser que le dossier de premier niveau (`clients/`) : `clients/actions` renommé casserait tout autant le CRM.

## 2. L'export n'écrit que là où l'utilisateur a choisi

**Ce qui était cassé** : `export_markdown`, `export_image` et `export_pdf` écrivaient à n'importe quel chemin absolu envoyé par l'interface ; seuls le `/` initial et l'absence de `..` étaient contrôlés.

**Décision** : la fenêtre d'enregistrement du Mac s'ouvrait déjà côté Rust (`choose_export_file`). La session retient maintenant l'emplacement qu'elle rend (`chosen_export`) ; les trois écritures passent par `chosen_destination`, qui le consomme : un emplacement ne vaut **qu'une fois** et **que s'il a été choisi** ; tout autre est refusé (« n'a pas été choisi dans la fenêtre d'enregistrement », clé `erreurs-export-non-choisi`, six langues). Seize choix non utilisés au plus sont retenus (les plus anciens sont oubliés). Aucun changement de l'interface : elle appelait déjà le choix avant l'écriture. Le faux Rust des parcours (`ui/e2e/fake-export.ts`) suit la même règle.

- **Écarté** : une liste noire de dossiers (`.git`, `Library`, dossiers système) : elle se contourne et n'exprime pas la règle (l'utilisateur choisit, rien d'autre).
- **Reste** : l'utilisateur peut choisir n'importe quel emplacement dans la fenêtre du Mac, y compris un fichier existant (la fenêtre du Mac demande confirmation avant de remplacer) : c'est son choix.

## 3. Les préférences illisibles ne se perdent plus

**Ce qui était cassé** : un fichier `preferences.json` illisible était remplacé en silence par les valeurs par défaut, puis écrasé au premier enregistrement : la liste des espaces de travail était perdue sans copie. La relecture puis l'écriture de deux réglages en même temps pouvait aussi perdre l'un d'eux ; le fichier temporaire avait un nom fixe.

**Décision** :
- un fichier illisible (JSON abîmé ou texte non UTF-8) est **mis de côté en entier** sous `preferences.json.abime`, ou `preferences.json.abime-AAAA-MM-JJ-HHMMSS` (date UTC de sa dernière modification, l'horloge de l'application n'étant pas lue ici) puis `-2`, `-3`… : aucune copie n'est jamais écrasée. Le fichier quitte sa place (renommage) : les lectures suivantes trouvent les valeurs par défaut sans empiler de copies ;
- le fichier porte `version: 1`, écrit à chaque enregistrement ; absent, il vaut 1 (lecture tolérante) ;
- la lecture et la relecture-puis-écriture se font sous un verrou (`JsonPreferences::update`) ; l'écriture passe par un fichier temporaire à nom unique puis un renommage.

- **Écarté** : copier le fichier et le laisser en place (chaque lecture ferait une copie de plus) ; refuser de démarrer (des préférences abîmées ne doivent pas empêcher le lancement).
- **Reste à décider** : avertir l'utilisateur à l'écran qu'un fichier de préférences a été mis de côté (aujourd'hui : un avertissement dans le journal seulement) ; le verrou ne protège pas deux instances de l'application lancées en même temps.
