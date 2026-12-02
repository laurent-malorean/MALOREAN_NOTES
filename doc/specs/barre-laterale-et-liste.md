# Barre latérale et liste des notes : l'écran de gauche

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur d'après la section « 1. Écran principal » du rapport d'audit de l'interface (maquettes `1d-barre-laterale` et `1e-liste`). Elle remplace la mise en page de la liste des dossiers (panneau de gauche) et des éléments de la liste des notes (panneau du milieu). Ce document se lit seul. Décision : `doc/decisions/0137-ecran-principal-gauche.md`.

## 1. Besoin

Le panneau de gauche mélangeait les niveaux : « Récentes » en blanc sans icône, « Étiquettes » en gris, « Favoris » avec une icône mais tout en bas, « Corbeille » et « Réglages » sans icône ; le nom de l'espace de travail revenait quatre fois (en tête, sur la racine, comme titre de la liste, en barre au pied). Dans la liste des notes, la couleur du type de contenu était une ligne verticale que rien n'expliquait, et chaque élément portait une date.

## 2. Barre latérale : l'ordre, de haut en bas

1. **L'espace de travail.** En tête : une pastille (un carré arrondi à la couleur d'accent, avec la première lettre du nom en majuscule), le nom de l'espace ouvert et un chevron. Un clic ouvre le menu des espaces de travail (inchangé : choisir, ajouter, renommer, retirer ; Cmd+Maj+E). **La barre du pied qui montrait le même nom disparaît** : un seul sélecteur.
2. **Favoris** puis **Récentes**, avec leur icône (étoile, horloge), au même niveau que les dossiers (même taille et même couleur de texte). « Favoris » garde son comportement : un clic ouvre la note des favoris (ou les réglages « Favoris » s'il n'y en a pas, `doc/specs/favoris.md` § 3) ; seule sa place change. « Récentes » garde le sien : la liste montre les notes ouvertes le plus récemment.
3. **Dossiers.** Une ligne de titre « DOSSIERS » (petites capitales grises) avec le bouton « + » (nouveau dossier) à droite. Dessous, l'arbre des dossiers tel qu'il est, avec **le nombre de notes de chaque dossier à droite, en gris**. La racine s'appelle « Toutes les notes » (elle ne porte plus le nom de l'espace de travail, déjà en tête). Le nombre d'un dossier est celui des notes qu'il contient directement : le nombre de lignes de la liste quand on le choisit, sous-dossiers non comptés. Il se met à jour à chaque création, déplacement, renommage, mise à la corbeille ou changement venu du disque.
4. **Étiquettes.** Une ligne de titre « ÉTIQUETTES », puis chaque étiquette avec sa **pastille de couleur** (la couleur que l'application donne déjà à cette étiquette partout : celle de la palette des dix couleurs, tirée du nom ; aucune couleur nouvelle), son nom (sans « # ») et, à droite, son nombre de notes. Un clic filtre la liste, comme avant.
5. **En pied : « Corbeille » et « Réglages »**, avec leur icône (corbeille, engrenage) ; « Réglages » dit son raccourci (Cmd+,, écrit comme dans les menus) à droite. Même taille et même couleur de texte que le reste.

Inchangés : sélectionner un dossier, plier et déplier (flèche, clavier ← →), créer un dossier, renommer par double-clic, glisser-déposer (dossiers et notes), menu du clic droit, mise à la corbeille, la poignée qui règle la hauteur de l'arbre (elle sépare maintenant l'arbre du bloc des étiquettes), la sélection mise en évidence (dossier, Récentes, étiquette, Corbeille), le focus au clavier et les noms accessibles de chaque contrôle.

## 3. Liste des notes : un élément

- **À gauche, l'icône du type de contenu** : note, cahier de recherche, carte mentale, canvas, CRM (et ses fiches), agenda 12 (et ses événements, le reporting de la semaine). Les mêmes dessins que le menu « Nouveau contenu » et que la fenêtre de recherche. Chaque icône prend la couleur de son type (la table des couleurs de la fiche 0125, inchangée ; la table des dessins est celle de la fenêtre de recherche). **La ligne verticale de couleur à gauche disparaît** : l'icône dit la même chose, avec une forme en plus de la couleur. 
- **Le titre**, en gras (précédé de l'épingle 📌 si la note est épinglée), sur une ligne, coupé par « … » s'il est trop long (le nom entier en bulle d'aide, comme avant).
- **Sous le titre, les étiquettes en puces** : une pastille de la couleur de l'étiquette puis son nom (sans « # »). Un clic sur une puce filtre la liste par cette étiquette, sans ouvrir la note.
- **Plus de date dans l'élément.** Le tri « Date de modification » garde son sens : il s'affiche toujours au-dessus de la liste (« Trier par : Date de modification », ou « Titre ») et la plus récemment modifiée reste en haut ; épinglées d'abord, comme avant. Ce qui disparaît, c'est seulement la lecture de la date sur chaque ligne ; rien n'est ajouté à la place (ni extrait, ni date relative).
- **Créer un contenu : un seul bouton « + Nouveau »** (fiche 0139), à droite du titre de la liste, à la couleur d'accent, avec un petit chevron. Il remplace le « + » qui créait une note, le chevron qui ouvrait le menu des autres contenus et l'appui prolongé. Un clic, Entrée, Espace ou ↓ ouvrent le menu de création : « Note » en premier (Cmd+N, inchangé), puis « Note depuis un modèle », « Cahier de recherche », « Carte mentale », « Canvas », « CRM », « Agenda 12 », chacun créant dans le dossier affiché. Flèches pour parcourir, Entrée pour choisir, Échap pour fermer et rendre le focus au bouton. Le « + » des dossiers et celui des étiquettes ne changent pas. Sa bulle d'aide : « Nouveau contenu : note, modèle, cahier, carte mentale, canvas, CRM », sans raccourci (Cmd+N crée une note, il n'ouvre pas le menu).
- Inchangés : un clic ouvre la note dans un nouvel onglet de la colonne active (ou retrouve son onglet s'il y est déjà ; Cmd+clic : toujours un nouvel onglet), la sélection, le glisser vers un dossier, le menu du clic droit, les touches Effacer et Suppr, le tri, les étoiles (dans la colonne de la note), le titre de la liste (celui de la racine est « Toutes les notes »).

## 4. Hors périmètre

La barre du haut, la barre de mise en forme, les étiquettes de la note ouverte et les onglets (autre fonction) ; le tri en texte de la maquette (la liste garde son sélecteur de tri) ; la fenêtre de recherche, qui montre déjà ces icônes ; aucun changement de fichier ni de format.

## 5. Décidé par l'utilisateur

La racine ne montre que les notes posées à la racine, comme avant ; son nombre est celui de ces notes. Son nom, « Toutes les notes » (maquette), ne veut donc pas dire qu'elle liste toutes les notes de l'espace de travail : **décidé par l'utilisateur, qui a validé la barre latérale à la main, on garde ce comportement**. Une autre fonction pourrait lui faire lister toutes les notes de l'espace de travail (son nombre serait alors le total) : elle n'est pas demandée.

## 6. Noms de dossiers et de notes qui commencent ou finissent par une espace (fiche 0161)

Un dossier importé d'ailleurs peut porter une espace au début ou à la fin de son nom (`Matériel `, avec une espace à la fin). Il était écarté sans message, avec toutes ses notes ; c'est corrigé :

- **Il est montré et géré comme les autres** : dans l'arbre des dossiers (avec son compte de notes et ses sous-dossiers), dans la liste des notes, par la recherche, les favoris, les onglets, la corbeille. Renommer, déplacer, mettre à la corbeille et restaurer ce dossier et ses notes marchent comme pour tout dossier ; ses pièces jointes suivent leur note.
- **L'application ne renomme rien sur le disque** : le dossier garde son nom exact.
- **Deux dossiers qui ne diffèrent que par cette espace** (`Matériel` et `Matériel `) restent deux dossiers distincts, comme dans le Finder, chacun avec ses notes. Déplacer l'un sur l'autre est refusé comme pour deux noms pris (« existe déjà »), jamais fusionné. L'espace de bord n'est pas visible dans l'arbre : les deux lignes paraissent identiques (afficher l'espace est à décider avec l'utilisateur).
- **Ce que l'utilisateur tape est retaillé** : le nom saisi pour créer ou renommer un dossier perd ses espaces autour (« Travail  » donne `Travail`) ; un nom fait seulement d'espaces est refusé. Pour renommer un dossier à espace de bord, on tape le nouveau nom (« Matériel » est refusé si ce dossier-là existe déjà).
- **Les autres refus ne changent pas** : vide, caché par un point initial, terminé par `.assets`, `node_modules`, contenant `/` ou `\`, plus de 255 octets (espaces comprises).
- **Notes** : un fichier dont le nom a une espace avant l'extension (`ma note .md`) ou au début est une note comme les autres, distincte de `ma note.md`. Un fichier dont le nom finit par une espace après l'extension (`note.md `) n'est pas une note.
- **Liens** : une note rangée dans un tel dossier se lie par son titre comme toute autre. Un lien ne distingue pas deux dossiers qui ne diffèrent que par l'espace de bord : si leurs notes ont le même titre, le lien est ambigu (voir `doc/format/note.md`).
- Aucun texte nouveau à l'écran, aucun changement de forme : mêmes états, mêmes thèmes, mêmes fenêtres.
