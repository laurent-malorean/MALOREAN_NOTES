# Le canvas

Le canvas est un grand tableau blanc, sans limite de taille, où vous posez des cartes où vous voulez et vous les reliez par des flèches. Utilisez-le pour visualiser l'organisation d'un projet, rassembler des notes, des images et des pages web sur un même sujet, ou dessiner un enchaînement d'étapes.

Une **carte** est un rectangle posé sur le canvas : un texte que vous écrivez, un lien vers l'une de vos notes, une image, ou l'adresse d'une page web. Une **flèche** relie deux cartes. Un **groupe** est un cadre qui rassemble des cartes.

![Un canvas : un groupe « Préparation » avec trois cartes, une carte en rouge, une image, des flèches, et les barres d'outils en bas](captures/canvas/canvas.png)

## Pour commencer

1. Dans la liste des notes, cliquez sur « + Nouveau », puis sur « Canvas ». Vous pouvez aussi faire un clic droit sur un dossier et choisir « Nouveau canvas », ou lancer la commande « Canvas : créer un canvas » depuis la palette de commandes (⇧⌘P).
2. Donnez-lui un nom (« Nom du nouveau canvas »), puis cliquez sur « Créer ».
3. Double-cliquez sur le fond du canvas : une carte texte apparaît. Tapez votre texte, puis cliquez en dehors de la carte (ou appuyez sur Échap) pour finir.
4. Répétez pour ajouter d'autres cartes.
5. Pour les relier : approchez le pointeur du bord d'une carte jusqu'à voir un rond plein, puis glissez ce rond jusqu'à une autre carte.
6. Il n'y a rien à enregistrer : chaque changement est écrit aussitôt.

![Le menu du clic droit sur un dossier : « Nouveau canvas » est le troisième choix](captures/canvas/menu-dossier.png)

## Ajouter des cartes

La barre au bas du canvas porte trois boutons : « Ajouter une carte texte », « Ajouter une note de l'espace de travail » et « Ajouter un média ». Le clic droit sur le fond du canvas propose les mêmes ajouts, et d'autres.

![Le clic droit sur le fond : ajouter une note, un média, une page web, créer un groupe, aller à un groupe](captures/canvas/menu-fond.png)

- **Une carte texte.** Double-clic sur le fond, ou le premier bouton de la barre du bas. Vous écrivez comme dans une note : gras, listes, liens vers d'autres notes (`[[nom de la note]]`)… Pour modifier une carte plus tard, double-cliquez dessus ; Échap ou un clic en dehors termine.
- **Une note de votre espace de travail.** Clic droit, « Ajouter une note de l'espace de travail », puis choisissez la note. La carte montre le nom de la note comme un lien : un clic ouvre la note. Elle n'en affiche pas le contenu.
- **Une image.** Clic droit, « Ajouter un média de l'espace de travail ». Le fichier est choisi dans une fenêtre du Mac, copié à côté du canvas, puis posé au centre de la vue. La carte prend les proportions de l'image.
- **Une page web.** Clic droit, « Ajouter une page web », puis tapez l'adresse (« Adresse de la page web »). Sur cette carte, le menu propose « Copier l'adresse », « Changer l'adresse… » et « Ouvrir le lien externe » (qui ouvre la page dans votre navigateur).
- **Un fichier différent.** Sur une carte de note ou d'image, « Changer le fichier » en choisit un autre.

## Choisir, déplacer, redimensionner

![Une carte choisie : son cadre, ses poignées et, au-dessus, sa barre d'outils](captures/canvas/carte-choisie.png)

- **Choisir** : cliquez sur une carte, ou tracez un rectangle autour de plusieurs cartes. Maj+clic ajoute ou retire une carte de la sélection ; ⌘A choisit tout.
- **Déplacer** : glissez une carte choisie. Maj pendant le glissement limite le mouvement à une seule direction. Maintenir Espace pendant le glissement supprime l'accrochage à la grille.
- **Redimensionner** : glissez un bord ou un coin de la carte choisie. Maj garde les proportions (pour une image, elles sont toujours gardées).
- **Aligner** : avec au moins deux cartes choisies, le bouton « Aligner » de leur barre d'outils aligne à gauche, au centre, à droite, en haut, au milieu ou en bas, et répartit l'espace horizontalement ou verticalement.
- **Retirer** : choisissez la carte, puis appuyez sur Suppr, ou clic droit puis « Retirer », ou cliquez sur l'icône de corbeille de sa barre d'outils. Cela enlève la carte du canvas.

La barre d'outils d'une carte choisie porte quatre boutons : retirer, « Couleur », « Zoom sur la sélection », modifier.

## Colorer

1. Choisissez une ou plusieurs cartes (ou une flèche).
2. Cliquez sur « Couleur » (l'icône palette) dans leur barre d'outils.
3. Choisissez l'une des dix couleurs de l'application : rouge, orange, jaune, vert, turquoise, bleu, violet, rose, marron, ardoise. La couleur actuelle est entourée d'un anneau.

![Les dix couleurs proposées pour une carte](captures/canvas/couleurs.png)

Il n'y a pas de couleur libre : ce sont les mêmes dix couleurs que partout dans l'application. Un canvas créé ailleurs qui utilise d'autres couleurs s'affiche tel quel, sans être changé.

## Relier par des flèches

![Une flèche choisie : sa barre d'outils propose retirer, couleur, zoom, sens de la ligne et étiquette](captures/canvas/fleche.png)

- **Créer** : survolez le bord d'une carte jusqu'à voir un rond plein, puis glissez-le jusqu'au bord d'une autre carte. Si vous le lâchez dans le vide, vous pouvez créer une nouvelle carte au bout.
- **Étiqueter** : double-cliquez sur la flèche et tapez un mot (« maquette », « puis »…), puis Échap. Autre moyen : clic droit sur la flèche, « Modifier l'étiquette » ; « Retirer l'étiquette » l'enlève.
- **Changer le sens** : choisissez la flèche, puis le bouton « Sens de la ligne ». Trois choix : « Non directionnel » (un simple trait), « Unidirectionnel » (une pointe vers la seconde carte, le choix par défaut) et « Bidirectionnel » (une pointe à chaque bout).
- **Reconnecter** : survolez la flèche jusqu'à voir deux petits ronds, puis glissez l'un d'eux vers une autre carte.
- **Supprimer** : choisissez la flèche et appuyez sur Suppr, ou clic droit puis « Retirer ».
- **Suivre une flèche** : clic droit près d'une extrémité, « Suivre la connexion » : le canvas se centre sur la carte à l'autre bout.

## Rassembler dans un groupe

Un groupe est un cadre coloré avec un nom, pour réunir des cartes d'un même thème.

1. Pour un groupe vide : clic droit sur le fond, « Créer un groupe ».
2. Pour un groupe autour de cartes existantes : choisissez les cartes, faites un clic droit sur l'une d'elles, puis « Créer un groupe ».
3. Double-cliquez sur le nom du groupe pour le renommer ; Entrée valide.
4. Pour ajouter une carte au groupe, glissez-la dedans.

Une carte fait partie d'un groupe seulement si elle est entièrement dans son cadre. Quand vous déplacez le groupe, ses cartes le suivent ; une carte qui dépasse, même un peu, reste en place.

Sur un grand canvas, « Aller à un groupe » (clic droit sur le fond, ou la commande « Canvas : aller à un groupe ») liste les groupes et centre la vue sur celui que vous choisissez.

## Se déplacer, zoomer, exporter

En bas à droite, une barre regroupe les contrôles de la vue : « Zoom arrière », le niveau de zoom (100 % : taille réelle), « Zoom avant », « Tout afficher », « Exporter en image », « Réglages du canvas », « Rétablir le zoom » (retour à 100 %) et « Aide » (la liste des raccourcis).

- **Déplacer la vue** : Espace + glisser, ou le bouton du milieu de la souris + glisser. La molette fait défiler la vue de haut en bas ; Maj + molette de gauche à droite.
- **Zoomer** : ⌘ + molette, ou les boutons « Zoom avant » et « Zoom arrière ».
- **Tout voir** : le bouton « Tout afficher », ou Maj+1.
- **Zoomer sur la sélection** : Maj+2, ou « Zoomer sur la sélection » dans le clic droit sur une carte.
- **Exporter en image** : le bouton « Exporter en image » enregistre tout le canvas en image PNG. Un message confirme (« « titre » exporté dans … »). Un canvas vide ne s'exporte pas.

### Les réglages du canvas

L'engrenage ouvre trois choix, à cocher :

![Les réglages du canvas : accrocher à la grille, accrocher aux objets, lecture seule](captures/canvas/reglages.png)

- « Accrocher à la grille » : les cartes se calent sur les points du fond quand vous les déplacez ou les redimensionnez.
- « Accrocher aux objets » : les cartes se calent sur les cartes voisines.
- « Lecture seule » : plus rien ne peut être modifié, utile pour présenter un canvas sans risque.

## Raccourcis utiles

- Double-clic sur le fond : une carte texte.
- ⌘A : tout choisir. Suppr : retirer la sélection.
- ⌘Z : annuler. ⇧⌘Z (ou ⌘Y) : rétablir.
- Espace + glisser : déplacer la vue. ⌘ + molette : zoomer. Maj+1 : tout voir. Maj+2 : zoom sur la sélection.

## Ce qu'il faut savoir

- **Tout est enregistré automatiquement.** Annuler et rétablir se font au clavier : il n'y a pas de boutons pour cela.
- **Un canvas n'a pas de titre à l'intérieur** : son nom est celui de son fichier. « Renommer… » (clic droit sur le canvas dans la liste, ou sur son onglet) le change.
- **Le canvas est un fichier dans un format ouvert**, que d'autres applications, comme Obsidian, savent aussi ouvrir.
- Comme les autres contenus, le canvas a des étiquettes (le champ « + étiquette » sous son onglet), s'ajoute aux favoris, se retrouve avec le filtre par type et se met à la corbeille. Voir [ranger-et-retrouver.md](ranger-et-retrouver.md).
- Une IA branchée à l'application peut aussi créer et modifier des canvas. Voir [ia.md](ia.md).

Pour aller plus loin : le format de fichier d'un canvas est décrit dans [doc/format/canvas.md](../format/canvas.md).
