# 0174 : l'extension Markdown se reconnaît sans tenir compte de la casse et se remet en `.md`

- **Date** : 2026-12-04
- **Statut** : acceptée (décision de l'utilisateur, 04/12/2026, y compris le renommage sur le disque)
- **Complète** les fiches 0089 et 0147 (dossier des fiches caché et protégé), 0158 (il ne reçoit que ses fiches) et 0172 (comparaison sans la casse). Audit : `doc/developpement/audit-regles-metier.md`, « Un CRM posé à la main sous `Clients.MD` ».

## Constat

Un fichier Markdown écrit à la main avec une extension en majuscules (`Clients.MD`, `.Md`, `.mD`) est accepté comme note. La correspondance « fichier du CRM `x.md` et dossier des fiches `x/` » était écrite quatre fois (dossier des fiches, agenda 12, conteneur d'une fiche, noms que prend un CRM parmi les dossiers) ; chacune construisait `x.md`. Depuis la fiche 0172 la comparaison des noms ignore la casse, et les mesures du 04/12/2026 (domaine, cas d'usage, vrais adaptateurs) montrent que le dossier `Clients/` reste protégé quand le fichier est `Clients.MD`. Restaient : les quatre copies, un cas ambigu (deux fichiers distincts `Clients.md` et `Clients.MD` sur un volume qui distingue la casse : le premier trouvé décidait, une note ordinaire pouvait faire perdre la protection), et un fichier qui gardait son extension en majuscules pour toujours (le conteneur d'une fiche se calcule en `.md`).

## Décision

- **Une seule fonction pour la correspondance** : `owner_name_of_folder_named` (domaine, `crm/fiche_folders.rs`), appelée par `owner_of_fiche_folder` (dossier des fiches), par l'agenda 12, par `CrmKind::container_of` et par `names_of_folders_in`. Le nom de fichier est construit par `FileName::markdown_named` ; l'extension d'un fichier se lit par `FileName::markdown_stem`, sans tenir compte de la casse (`Clients.MD`, `.Md`, `.mD`). Un canvas n'est pas un fichier Markdown. L'outil MCP qui crée d'après un modèle emploie la même lecture.
- **Ambiguïté : conservateur.** Quand plusieurs fichiers peuvent posséder le dossier (à la casse près), un seul qui est un CRM ou un agenda 12 suffit : le dossier reste caché et protégé, qu'il y ait une note ordinaire à côté ou non. Même règle dans la liste des dossiers (domaine) et dans les gestes (application).
- **Normalisation sur le disque.** Quand l'index se met à jour sur les fichiers, tout fichier Markdown dont l'extension n'est pas `.md` en minuscules est renommé en `.md` (`Clients.MD` donne `Clients.md`, `Ma note.Md` donne `Ma note.md`) : seule l'extension change. Un seul point de réconciliation, `refresh` de l'index : l'ouverture de l'espace, la reconstruction de l'index et la surveillance du dossier (fichier ajouté ou renommé depuis le Finder) y passent tous. Aucune écriture à la lecture d'une note ; aucune écriture quand tout est déjà en `.md` (le relevé des notes, déjà fait pour l'index, sert de détection).
- **Le renommage est celui du stockage** (`move_note`) : verrou de la note, un seul renommage natif (le disque du Mac change la casse d'un fichier sans nom intermédiaire, donc rien à reprendre après une interruption), jamais d'écrasement (un nom déjà pris est refusé par le stockage), pièces jointes inchangées (leur dossier porte le nom sans extension). Il passe par l'historique et les favoris : à l'ouverture, l'index est mis à jour par les magasins qui les suivent. L'index suit (l'ancien chemin est oublié, le nouveau relu). Les liens `[[titre]]` ne portent pas l'extension : rien à réécrire. Le nom du dossier des fiches ne change pas.
- **Pas de boucle** : le renommage provoque un événement de la surveillance, la mise à jour qui suit ne trouve plus rien à renommer. Test avec la vraie surveillance.
- **Conflit** : `Clients.MD` et `Clients.md` existent comme deux fichiers distincts (volume qui distingue la casse) : aucun n'est touché, rien n'est fusionné ni supprimé, une ligne du journal technique le dit (`normalize-extension`, `conflict`) et la protection reste. Résolution automatique : non.
- **Échec** (volume en lecture seule, concurrence) : une ligne du journal (`normalize-extension`, `failed`), le fichier reste tel quel, la protection tient (le domaine reconnaît l'extension sans la casse), l'ouverture de l'espace n'est pas bloquée.
- **Journal technique** : une ligne par catégorie et par mise à jour (`renamed`, `conflict`, `failed`), sans nom de note ni chemin, champs de la liste fermée.
- **Écran** : il retire `.md` sans tenir compte de la casse (`crmFolder`, `agenda12Folder`) ; le corpus partagé `ui/test-support/markdown-extension.json` est joué des deux côtés (`ui/src/state/markdown-extension.test.ts`, `crates/api/tests/ui_rules.rs`).

## Hors périmètre (non fait)

Un `.canvas` écrit `.CANVAS` garde son extension. Gardien lexical, registre d'invariants, rapport de capitalisation, migration des pièces jointes, résolution automatique d'un conflit. Un volume qui ignore un renommage qui ne change que la casse (FAT, exFAT) : non éprouvé ; le renommage y serait retenté à chaque mise à jour sans rien changer (la protection tient).

## Tests

- Domaine : `markdown_name.rs` (`.md`, `.MD`, `.Md`, `.mD`, canvas, extension non Markdown refusée, plusieurs points, espaces, Unicode, nom canonique), `crm/fiche_folders.rs` (CRM et agenda 12 en majuscules, deux fichiers candidats dans les deux ordres).
- Application : `markdown_extensions.rs` (renommage, index, seconde mise à jour muette, canvas, conflit, échec, aucun nom au journal) ; `use_cases/crm_extension_tests.rs` (CRM en `.MD` : dossier des fiches protégé avant, après et quand le renommage échoue ; renommer, déplacer, jeter, créer une note ou un dossier dedans, sans effet de bord).
- Vrais adaptateurs sur un espace temporaire (`crates/infrastructure/tests/adapters/fs_markdown_extension.rs`) : découverte et contenu, pièces jointes intactes (y compris un fichier `.MD` joint), fichier déjà canonique non réécrit (inode et dates), échec par dossier en lecture seule, deux fichiers distincts (volume qui distingue la casse), surveillance sans boucle. Joués aussi sur une image APFS sensible à la casse, démontée ensuite.
