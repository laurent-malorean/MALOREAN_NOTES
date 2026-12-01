# La carte mentale

La carte mentale sert à réfléchir en dessinant : vous partez d'une idée au centre, puis vous ajoutez autour d'elle des idées reliées, rangées en branches. Utilisez-la pour préparer un projet, organiser un événement, faire le tour d'un sujet ou trier vos pensées avant d'écrire.

Chaque idée de la carte s'appelle un **nœud**. Un nœud rattaché à un autre est son **enfant** ; le nœud dont il dépend est son **parent**. Un nœud et tout ce qui en dépend forment une **branche**.

![Une carte mentale : quatre nœuds de départ en couleur, leurs idées à droite, avec les boutons de la vue en bas à droite](captures/carte-mentale/carte.png)

## Pour commencer

1. Dans la liste des notes, cliquez sur « + Nouveau », puis sur « Carte mentale ». Vous pouvez aussi faire un clic droit sur un dossier et choisir « Nouvelle carte mentale ».
2. Donnez-lui un nom (« Nom de la nouvelle carte mentale ») et cliquez sur « Créer ». Un nom vide est refusé ; Échap annule.
3. La carte s'ouvre. Elle est vide et vous dit : « Double-cliquez pour ajouter une idée. » Double-cliquez dans le vide.
4. Tapez le titre de votre première idée, puis appuyez sur Entrée.
5. Le nœud est choisi. Appuyez sur Tab pour ajouter une idée rattachée, tapez-la, puis Entrée.
6. Appuyez encore sur Entrée pour ajouter une idée de même niveau juste en dessous.

![Le nom de la nouvelle carte mentale](captures/carte-mentale/creation.png)

![Une carte neuve : un double-clic ajoute une idée](captures/carte-mentale/vide.png)

![Un nœud en cours de saisie : Entrée valide, Échap annule](captures/carte-mentale/saisie.png)

![Deux idées rattachées au nœud « Pour Claire »](captures/carte-mentale/enfants.png)

Vous n'avez rien à enregistrer : chaque changement est écrit dans la note aussitôt.

## Ajouter et modifier des idées

- **Ajouter une idée rattachée** (un enfant) : choisissez un nœud et appuyez sur Tab. Ou faites un clic droit sur le nœud et choisissez « Ajouter un enfant ».
- **Ajouter une idée de même niveau** (un frère) : choisissez un nœud et appuyez sur Entrée. Ou clic droit, « Ajouter un frère ».
- **Ajouter une idée de départ** : double-cliquez dans le vide de la carte. Une carte peut avoir autant de nœuds de départ que vous voulez, posés où vous voulez (on les appelle des nœuds racines).
- **Modifier un nœud** : double-cliquez dessus, ou choisissez-le et appuyez sur F2. Vous pouvez aussi faire un clic droit puis « Modifier ».
- **Écrire un détail** : pendant la saisie, Maj+Entrée va à la ligne. La première ligne est le titre du nœud ; les lignes suivantes forment son détail, affiché en plus petit sous le titre. Entrée valide, Échap annule (un nœud neuf est alors retiré).
- **Mettre en forme le texte d'un nœud** : le gras, l'italique et les liens s'écrivent comme dans une note (voir [notes.md](notes.md)).
- **Lier un nœud à une note** : écrivez `[[` suivi du titre d'une note dans le titre du nœud. Le nœud devient un lien : un clic ouvre la note.

## Choisir un nœud au clavier

Cliquez sur un nœud pour le choisir, puis :

- Flèche gauche : le parent. Flèche droite : le premier enfant (la branche se déplie si elle était pliée).
- Flèche haut et flèche bas : le nœud de même niveau au-dessus ou en dessous.
- Échap : ne plus rien choisir.
- Suppr ou Retour arrière : supprimer le nœud.

## Colorer un nœud

1. Faites un clic droit sur le nœud.
2. Choisissez l'une des dix couleurs : rouge, orange, jaune, vert, turquoise, bleu, violet, rose, marron, ardoise. La couleur actuelle est cochée.
3. « Sans couleur » la retire.

![Le menu d'un nœud : les dix couleurs, puis « Ajouter un enfant », « Ajouter un frère », « Modifier », « Supprimer »](captures/carte-mentale/menu-noeud.png)

## Déplacer une idée

Saisissez un nœud à la souris et glissez-le : le nœud et toute sa branche suivent le pointeur. Selon l'endroit où vous le lâchez :

- au milieu d'un autre nœud : il devient son dernier enfant (la cible est surlignée) ;
- vers le haut ou le bas d'un autre nœud : il devient son voisin, juste au-dessus ou juste en dessous (un trait le montre) ;
- dans le vide : il devient un nœud de départ, posé là où vous le lâchez, avec son détail, sa couleur et ses enfants ;
- sur un nœud de sa propre branche : refusé, rien ne change.

## Supprimer

Choisissez le nœud et appuyez sur Suppr, ou faites un clic droit puis « Supprimer ». Si le nœud a des enfants, l'application demande confirmation (« Supprimer ce nœud et ses 5 descendants ? ») : la branche entière est supprimée. Vous pouvez toujours annuler avec ⌘Z.

## Plier une branche

Un nœud qui a des enfants porte un petit bouton rond sur son bord droit. « − » signifie que la branche est dépliée ; un clic la plie. Une branche pliée montre « +2 », par exemple : le nombre de nœuds cachés. Un clic la déplie.

![Une branche pliée : « Après-midi : ateliers » cache deux nœuds](captures/carte-mentale/branche-pliee.png)

## Se déplacer dans la carte

- Glissez le fond pour déplacer la vue, ou faites défiler à deux doigts.
- Zoomez avec ⌘ + molette, ou en pinçant le trackpad.
- La barre en bas à droite regroupe les boutons de la vue : « Zoom arrière », le niveau de zoom (100 % : taille réelle), « Zoom avant », « Tout afficher » (cadre toute la carte) et « Exporter en image ». Posez le pointeur sur un bouton pour lire son nom.
- À l'ouverture, la carte est cadrée pour tenir tout entière dans la fenêtre.

## Exporter la carte en image

1. Cliquez sur « Exporter en image », le dernier bouton de la barre en bas à droite.
2. Une fenêtre d'enregistrement du Mac s'ouvre : le nom proposé est le titre de la carte, le dossier proposé est celui de la carte.
3. L'image PNG montre toute la carte, sans les boutons ni la sélection. Le message « « titre » exportée dans … » confirme.

Une carte sans nœud ne s'exporte pas : « La carte est vide : rien à exporter. »

## Retrouver une idée

Chaque nœud est un résultat de recherche à lui seul. Tapez un mot dans le champ « Rechercher dans toutes les notes » : un nœud trouvé s'affiche avec la mention « Nœud · titre de la carte ». Un clic ouvre la carte, nœud choisi, vue centrée sur lui. La carte elle-même se retrouve par son titre et ses étiquettes (le filtre par type « Cartes mentales » les isole). La recherche est décrite dans [ranger-et-retrouver.md](ranger-et-retrouver.md).

Comme pour toute note, vous pouvez ajouter des étiquettes à la carte (le champ « + étiquette » sous l'onglet), la renommer (« Renommer… » dans le menu du clic droit), l'épingler ou la mettre à la corbeille.

## Raccourcis utiles

- Tab : ajouter un enfant. Entrée : ajouter un frère. F2 : modifier.
- Maj+Entrée (en saisie) : aller à la ligne et écrire un détail. Échap : annuler la saisie.
- Flèches : se déplacer d'un nœud à l'autre. Suppr ou Retour arrière : supprimer.
- ⌘Z : annuler le dernier changement. ⇧⌘Z : le rétablir.
- ⌘ + molette ou pincement : zoom.

## Ce qu'il faut savoir

- **Tout est enregistré automatiquement**, à chaque ajout, modification, déplacement ou changement de couleur. ⌘Z annule les changements un par un (jusqu'à 50), ⇧⌘Z les rétablit.
- **Plier ou déplier n'est pas enregistré dans la note.** L'application s'en souvient sur ce Mac, pour chaque carte, mais ne le garde pas dans le fichier.
- **La carte est une note ordinaire.** Elle a un titre, des étiquettes, un historique des versions (⌘Y), elle se range dans un dossier et se retrouve comme les autres notes. Un nœud peut être lié à une autre note, et une note peut être liée à la carte par `[[titre de la carte]]` : un clic sur ce lien ouvre la carte.
- **Si la carte change ailleurs** (une IA, un autre outil, la même carte ouverte dans une autre colonne), elle se met à jour sous vos yeux. Pendant que vous écrivez dans un nœud, la mise à jour attend la fin de la saisie. Si votre geste n'a plus de sens (le nœud a disparu, par exemple), la carte est rechargée : « La carte est rechargée. »
- **Pas encore possible** : placer des branches des deux côtés d'un nœud de départ, chercher dans la carte ouverte, mettre une icône ou une date sur un nœud.
- Pour faire créer ou compléter une carte par une IA, voir [ia.md](ia.md).

Pour aller plus loin : le format de fichier d'une carte mentale est décrit dans [doc/format/carte-mentale.md](../format/carte-mentale.md).
