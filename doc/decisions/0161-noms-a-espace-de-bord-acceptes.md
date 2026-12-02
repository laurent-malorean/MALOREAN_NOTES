# 0161 — Les noms à espace de bord sont acceptés tels quels

- **Date** : 2026-12-02
- **Statut** : acceptée (décision de l'utilisateur le 02/12)
- **Complète** les fiches 0146 (noms pris, casse et forme Unicode) et 0156 (essais d'attaque du serveur MCP). Aucun changement de format de fichier : l'application lit et écrit les mêmes fichiers.
- **Spécifications** : `doc/specs/barre-laterale-et-liste.md` (dossiers), `doc/format/espace-de-travail.md` (règles de nom), `doc/mcp/dossiers.md`.

## Contexte

Un dossier importé d'ailleurs peut porter une espace au début ou à la fin de son nom (cas réel : `Matériel `, avec une espace à la fin). L'application le **laissait de côté sans le dire** : la liste des dossiers ne le montrait pas, et toutes ses notes disparaissaient avec lui. La cause est une règle de nom à deux têtes : un nom de dossier était retaillé (espaces autour retirées) puis comparé au nom écrit ; un nom qui changeait à la retaille était écarté. Renommer le dossier dans le Finder le faisait réapparaître.

## Décision

L'application **accepte** ces noms tels quels, les montre et les gère comme les autres. Elle ne renomme rien sur le disque. Deux notions, nommées à l'ontologie, remplacent la retaille unique :

1. **Nom saisi** (`FolderName::parse`) : le nom que l'utilisateur tape, ou qu'une IA envoie, pour **créer ou renommer**. Ses espaces autour sont retirées : on tape « Travail  », on obtient `Travail`.
2. **Nom existant** (`FolderName::existing`) : le nom **lu sur le disque ou dans un chemin déjà donné** (écran, outils MCP, Claude, liens, index, favoris, onglets restaurés, historique). Il est gardé exactement, espaces comprises : `Matériel ` n'est pas `Matériel`. Un chemin de dossier (`Folder::parse`) se lit toujours ainsi.

Les autres refus ne changent pas, et s'appliquent au nom tel qu'il est écrit : un nom fait seulement d'espaces, vide, caché (son **premier caractère** est un point : ` .x` n'est pas caché), qui contient `/`, `\` ou un caractère nul, qui **se termine** par `.assets` (`voyage.assets ` n'est pas un dossier de pièces jointes) ou qui est `node_modules`, plus de 255 octets (espaces comprises) ou chemin de plus de 512 octets. Les liens symboliques ne sont toujours pas suivis.

Une seule règle (`is_safe_name`, domaine) décide de ces refus, pour le nom saisi comme pour le nom existant ; l'écran, les outils MCP, la surveillance des changements, le disque et le CRM (dossier des fiches, nommé d'après le fichier du CRM) l'appellent.

Pour un **fichier** de contenu, rien ne change : son nom se termine par `.md` ou `.canvas`, et une espace avant l'extension (`ma note .md`) ou au début est déjà acceptée telle quelle. Un fichier dont le nom finit par une espace **après** l'extension (`note.md `) n'est pas un contenu (son extension n'est pas `.md`) : il n'est pas listé.

**Ce qui est lu tel quel, ce qui est retaillé** :

- lus tels quels : tout chemin existant ; le parent où l'on crée (`create_folder`, `move_folder`, outils de création de contenu) ; le dossier des modèles gardé dans les préférences ; le dossier des fiches d'un CRM ;
- retaillés : le nom tapé pour créer ou renommer un dossier (écran) ; pour un outil qui crée des dossiers sur un chemin (`create_folder`, `create_note` et les autres créations avec `folder`), chaque niveau qui **existe déjà** à cette place est lu tel quel, chaque niveau **neuf** est un nom saisi (retaillé).

## Conséquences

- `Matériel` et `Matériel ` sont **deux dossiers distincts**, comme sur le disque : deux entrées de la liste, deux comptes de notes, deux chemins d'index, deux favoris possibles. Chercher un nom libre (`-2`, `Nom 2`) ne les confond pas ; déplacer un dossier sur son frère sans espace est refusé (« existe déjà »), jamais fusionné.
- Les noms se **comparent à l'identique** (la casse compte) ; deux dossiers qui ne diffèrent que par une espace de bord s'affichent presque pareil : l'espace n'est pas visible dans la liste.
- **Liens entre notes** : rien ne change pour une note ordinaire. Un lien désigne un contenu par son **titre** (`# titre`), et compare les noms **par leurs mots**, sans tenir compte des majuscules, des accents ni des espaces en trop (fiche 0016) ; la cible d'un lien a toujours ses espaces autour retirées. Conséquences, vérifiées par un test (`links_edge_space_tests.rs`) : une note rangée dans `Matériel ` (ou dont le nom de fichier a une espace avant `.md`) se lie par son titre comme toute autre ; mais **un lien ne peut pas distinguer deux dossiers qui ne diffèrent que par une espace de bord** : si `Matériel /plan.md` et `Matériel/plan.md` ont le même titre, `[[Plan]]`, `[[Matériel/Plan]]` et `[[Matériel /Plan]]` sont tous ambigus, et préciser le dossier ne les départage pas. Il devient donc impossible de lier l'un des deux par son dossier ; l'autre moyen (donner un titre différent aux deux notes) reste. Rien n'est ajouté pour ce cas (un cas qui n'existait pas avant, parce que le dossier à espace n'était pas montré).
- Les essais d'attaque du serveur MCP (fiche 0156) reçoivent des chemins à espace de bord, mêlés à `..` : refus hors de l'espace, aucune confusion avec le frère sans espace.
- La surveillance des changements suit la même règle de nom (elle écartait les chemins dont un élément était refusé après retaille) : un changement dans `Matériel ` est annoncé par son chemin exact.

## Alternative écartée : renommer les dossiers sur le disque

Retirer soi-même les espaces de bord sur le disque (`Matériel ` devient `Matériel`) a été étudié, puis écarté. Deux éléments `A` et `A ` peuvent **coexister** : le renommage devrait inventer un nom (`A-2`) ou fusionner, et l'utilisateur ne pourrait plus désigner le second par son nom d'origine (ses liens, ses favoris, ses habitudes, les chemins déjà donnés aux IA). Il ferait aussi écrire dans l'espace de l'utilisateur sans qu'il l'ait demandé, à chaque ouverture et à chaque changement extérieur, avec un parcours de plus de l'arborescence. Accepter le nom tel quel ne change rien sur le disque et ne coûte aucune lecture de plus (une comparaison de chaînes par élément, déjà faite).

## Hors périmètre

- Renommer un dossier pour retirer l'espace : l'utilisateur le fait dans le Finder ou par « Renommer… » dans l'application (le nom tapé est retaillé).
- Afficher l'espace de bord dans la liste (point visible, infobulle) : à décider avec l'utilisateur.
- Lier par son nom un fichier dont le nom finit par une espace (voir Conséquences).

## Tests

Domaine (`folder.rs` : nom saisi, nom existant, chemin à quatre niveaux, frères distincts, limites 255 et 512 octets), application (faux stockage : lister, créer, renommer, déplacer, jeter, restaurer, index), infrastructure (vrai dossier temporaire : `Matériel ` avec une note et un sous-dossier ; pièces jointes `ma note .assets` ; corbeille ; index SQLite ; lien symbolique `Lien ` ; surveillance), api (écran et outils), essais d'attaque MCP (`bords.rs` et chemins piégés).
