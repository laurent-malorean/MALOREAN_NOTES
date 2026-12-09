# Canvas : comportement

*Les captures de cette spécification datent de la version d'origine ; le guide de l'utilisateur (`../guide/canvas.md`) a des captures à jour.*

Spécification fonctionnelle de l'usage d'un canvas dans MALOREAN Notes. **Principe décidé par l'utilisateur le 24/11 : on suit Obsidian**, rien n'est inventé. Ce document reprend le comportement décrit par l'aide officielle d'Obsidian (page « Canvas », <https://obsidian.md/help/plugins/canvas>), version bureau seulement. Le format du fichier est décrit dans [doc/format/canvas.md](../format/canvas.md) ; le rendu constaté dans Obsidian, dans [canvas.md](canvas.md). Ce document se lit seul.

*Les fonctions marquées « Non réalisé à ce jour » sont spécifiées et validées mais absentes de l'application actuelle ; elles sont récapitulées en bas du document.*

Un canvas est un nouveau type de contenu, à côté des notes, des cahiers de recherche et des cartes mentales. C'est un fichier `.canvas` de l'espace de travail, au format ouvert JSON Canvas : il s'ouvre aussi dans Obsidian.

## 1. Créer un canvas

![« Nouveau canvas » dans le menu d'un dossier](captures/carte-mentale/menu-dossier.png)

- Clic droit sur un dossier de l'espace de travail, puis **« Nouveau canvas »**. Le fichier est créé dans ce dossier.
- Par la palette de commandes : **« Canvas : créer un canvas »** ; le fichier est créé dans le même dossier que le fichier actif.

## 2. Ajouter des cartes

![Le clic droit sur le fond : ajouter une note, un média, une page web, créer un groupe](captures/canvas/menu-fond.png)

La barre d'outils au bas du canvas porte trois boutons, qu'on sélectionne ou qu'on glisse sur le canvas :
- le **fichier vierge** : une carte texte ;
- le **document** : une note de l'espace de travail ;
- l'**image** : un média de l'espace de travail.

Autres façons, par type de carte :

- **Carte texte** : aussi par double-clic sur le canvas. Son contenu est du Markdown (liens, blocs de code…, comme dans une note). *Non réalisé à ce jour : « Convertir en fichier… » (clic droit sur une carte texte, saisir le nom, « Enregistrer »), qui devait faire apparaître la carte texte dans les rétroliens. Dans l'application, une carte texte reste une carte texte.*
- **Note** : clic droit sur le canvas, « Ajouter une note de l'espace de travail » ; *glisser une note depuis la liste des notes n'est pas réalisé à ce jour*. **Décidé par l'utilisateur le 24/11 (écart voulu avec Obsidian) : la carte n'affiche pas d'aperçu de la note, elle montre un lien** (le nom de la note, en couleur de lien) qui ouvre la note. Dans une carte texte, `[[nom de la note]]` est de même un lien ; la forme d'intégration d'Obsidian (`![[nom de la note]]`, qui dessine la note dans la carte avec une barre bleue à gauche et un bouton d'agrandissement) n'est pas rendue en aperçu. Un aperçu serait trop petit pour être lisible. Les commandes « Réduire à un titre » et « Réduire à un bloc » n'ont donc pas de sens et ne sont pas reprises.
- **Média** : clic droit sur le canvas, « Ajouter un média de l'espace de travail » ; *glisser un média depuis la liste n'est pas réalisé à ce jour*. Images, audio, PDF et autres médias. Le fichier est choisi dans la fenêtre du Mac, copié à côté du canvas (dossier `<nom>.assets`) sous un nom libre, puis la carte apparaît au centre de la vue, l'image affichée dans la carte. **La carte image prend les proportions de l'image** (écart voulu par l'utilisateur, la spécification d'origine ne décrivait pas la taille) : largeur 400, hauteur 400 × hauteur de l'image / largeur de l'image, arrondie ; si cette hauteur dépasse 600, la hauteur est 600 et la largeur est réduite pour garder les proportions (une photo de 300 × 600 donne une carte de 300 × 600). L'image remplit la carte, sans bande. Une carte image déjà dans un fichier garde la taille du fichier. Si la copie échoue (fichier refusé, disque), un message s'affiche et aucune carte n'est ajoutée.
- **Page web** : clic droit sur le canvas, « Ajouter une page web », saisir l'adresse, « Enregistrer » ; *glisser une adresse depuis le navigateur n'est pas réalisé à ce jour*. Pour l'ouvrir dans le navigateur : clic droit puis « Ouvrir le lien externe » (*Cmd + clic sur le libellé de la carte : non réalisé à ce jour*). Menu de la carte : « Ouvrir le lien externe », « Copier l'adresse » (si le presse-papiers refuse la copie, un message le dit : « L'adresse n'a pas pu être copiée dans le presse-papiers. »), « Changer l'adresse… », « Zoomer sur la sélection », « Retirer » ; *« Recharger la page » : non réalisé à ce jour*.
- **Dossier** : glisser un dossier ajoute tous ses fichiers. *Non réalisé à ce jour.*

Les **bases** décrites par Obsidian n'existent pas dans MALOREAN Notes : elles ne sont pas reprises.

## 3. Modifier, supprimer, remplacer

![Un double-clic sur une carte texte la passe en écriture](captures/canvas/edition.png)

- **Modifier** : double-clic sur une carte (ou clic droit puis « Modifier », ou le crayon de la barre de la sélection). Une carte texte passe en écriture sur place, et on arrête en cliquant hors de la carte ou avec Échap ; un groupe devient un champ de nom (Entrée valide) ; une carte page web demande une nouvelle adresse ; sur une carte note ou média, « Modifier » ouvre le fichier dans la colonne. Une carte page web n'a pas « Modifier » dans son menu du clic droit : elle a « Changer l'adresse… ».
- **Supprimer** : clic droit puis « Retirer » ; ou la touche Suppr (Retour arrière) ; ou « Retirer » dans les commandes de la sélection.
- **Remplacer** (note ou média, par un élément du même type) : clic droit, « Changer le fichier », choisir le fichier.
- Le menu d'une carte texte est réduit à « Modifier », « Zoomer sur la sélection » et « Retirer » ; celui d'un groupe est le même ; celui d'une carte note ou média ajoute « Changer le fichier » en tête ; avec plusieurs cartes choisies, « Créer un groupe » s'ajoute avant « Retirer ».

## 4. Sélection

![Une carte choisie : son cadre, ses poignées et sa barre d'outils](captures/canvas/selection.png)

- Clic sur une carte, ou glisser un rectangle autour de plusieurs cartes.
- Maj + clic ajoute ou retire une carte de la sélection.
- Cmd + A sélectionne tout.
- Pour faire défiler le contenu d'une carte, il faut d'abord la sélectionner.

## 5. Déplacer, redimensionner, aligner

![Une image choisie, avec ses poignées pour la redimensionner](captures/canvas/redimensionner.png)

- **Déplacer** : glisser une carte sélectionnée ; sélectionner une carte la met au premier plan. Maj pendant le glissement contraint le déplacement à une direction. Espace désactive l'accrochage.
- **Redimensionner** : glisser un bord quelconque. Espace désactive l'accrochage ; Maj conserve le rapport largeur/hauteur ; pour une carte image, il est toujours conservé (Maj ne change rien de plus).
- **Aligner et répartir** (au moins deux cartes sélectionnées, bouton « Aligner » de la barre de la sélection) : aligner à gauche, au centre, à droite, en haut, au milieu, en bas ; répartir l'espace horizontal ou vertical (à partir de trois cartes, grisé en dessous). *Disposer en ligne, en colonne, en grille et justifier horizontalement ou verticalement : non réalisé à ce jour.*

## 6. Flèches (connexions)

![Des flèches entre les cartes, avec leur étiquette et leur couleur (thème clair)](captures/canvas/clair.png)

- **Créer** : survoler un bord de carte jusqu'à voir un rond plein, puis glisser ce rond jusqu'au bord d'une autre carte. Relâcher dans le vide permet de créer une nouvelle carte à l'autre bout.
- **Déconnecter** : survoler la ligne jusqu'à voir deux petits ronds, puis glisser un rond sans l'accrocher à une carte. Ou clic droit sur la ligne puis « Retirer » ; ou sélectionner la ligne puis Suppr.
- **Reconnecter une extrémité** : glisser son rond vers une autre carte.
- **Suivre une connexion** : clic droit près d'une extrémité, puis « Suivre la connexion » ; le canvas se centre sur la carte à l'autre bout.
- **Sens** : par défaut, la flèche pointe vers la seconde carte. Sélectionner la ligne, puis le bouton « sens de la ligne » de sa barre ouvre un menu de trois choix, avec l'icône de chacun et une coche sur le choix actuel : **« Non directionnel »** (un trait), **« Unidirectionnel »** (une flèche vers la seconde carte, le choix par défaut), **« Bidirectionnel »** (une flèche à chaque bout). Leur écriture dans le fichier : voir [doc/format/canvas.md](../format/canvas.md), section 5.
- **Étiquette** : double-clic sur la ligne, saisir le texte, puis Échap ou un clic sur le canvas. Ou « Modifier l'étiquette » (commandes de la sélection, ou clic droit). « Retirer l'étiquette » l'enlève.
- **Couleur** : sélectionner des cartes ou des connexions, « Couleur » (icône palette), choisir une couleur. **Décidé par l'utilisateur le 24/11 (écart voulu avec Obsidian) : pas de couleur libre.** Obsidian propose ses 7 couleurs puis un rond arc-en-ciel pour une couleur libre ; ici, le menu ne propose que **les couleurs de la palette de l'application** (celles de la carte mentale, voir ci-dessous), et rien d'autre.

**Une seule palette pour toute l'application (décidé le 24/11).** Les couleurs de la carte mentale (rouge, orange, jaune, vert, turquoise, bleu, violet, rose, marron, ardoise) sont **la** palette de l'application : le canvas, la carte mentale et toute fonction à venir qui colore quelque chose n'en ont pas d'autre. Aucune couleur n'est définie ailleurs que dans cette palette.

Un canvas venu d'Obsidian qui contient une autre couleur est affiché tel quel, sans être modifié ; on ne peut simplement pas en choisir une autre que celles de la palette. L'écriture des couleurs dans le fichier : voir [doc/format/canvas.md](../format/canvas.md), section 6.

## 7. Groupes

![Un groupe « Phase 1 » choisi, avec les cartes qu'il contient](captures/canvas/groupe.png)

- **Groupe vide** : clic droit sur le canvas, « Créer un groupe ».
- **Groupe avec des cartes** : sélectionner les cartes, clic droit sur l'une d'elles, « Créer un groupe ».
- **Renommer** : double-clic sur le nom, Entrée pour valider.
- **Arrière-plan** : sélectionner le groupe, « Définir l'arrière-plan », choisir une image de l'espace de travail. « Modifier l'arrière-plan » propose : remplacer, retirer, couvrir (`cover`), garder les proportions (`ratio`), répéter (`repeat`). *Non réalisé à ce jour : aucun menu ni bouton ne définit l'arrière-plan d'un groupe ; un arrière-plan écrit dans un fichier venu d'Obsidian est conservé tel quel.*
- **Mettre une carte dans un groupe** : on glisse la carte dans le groupe. **La carte fait partie du groupe seulement si elle est entièrement à l'intérieur de son cadre.** Quand on déplace le groupe, les cartes qui en font partie se déplacent avec lui ; une carte qui dépasse du cadre, même un peu, reste en place. (Le fichier : voir [doc/format/canvas.md](../format/canvas.md), section 4.4.)
- **Aller à un groupe** : clic droit sur le canvas, « Aller à un groupe » (ou la commande « Canvas : aller à un groupe », même action) ; elle liste les groupes et centre le canvas sur celui choisi. L'entrée est grisée quand le canvas n'a aucun groupe, et reste offerte en lecture seule.

## 8. Menus du clic droit

![Le menu d'une carte, au clic droit](captures/canvas/menu-carte.png)

- **Renommer le canvas** : un canvas n'a pas de titre dans son contenu, son titre est son nom de fichier (sans `.canvas`). « Renommer… » (menu du clic droit d'une note de la liste, d'un onglet ou d'un résultat de recherche, décision 0090) ouvre une fenêtre préremplie avec ce nom ; le titre tapé devient le nom du fichier en kebab-case (« Mon plan » donne `mon-plan.canvas`). Un nom vide est refusé dans la fenêtre ; un nom déjà pris dans le dossier reçoit un numéro (« plan 2 », `plan-2.canvas`, décision 0117). Le contenu du canvas n'est pas touché.

- **Sur le canvas** : ajouter une note, ajouter un média, ajouter une page web, créer un groupe, aller à un groupe (grisé sans groupe).
- **Sur une carte** : changer le fichier (note ou média), modifier (carte texte, note, média, groupe), zoomer sur la sélection, retirer ; pour une page web : ouvrir le lien externe, copier l'adresse, changer l'adresse, zoomer sur la sélection, retirer. *« Convertir en fichier » et « Recharger la page » : non réalisés à ce jour.*
- **Sur une ligne** : suivre la connexion, modifier l'étiquette, retirer l'étiquette (si elle en a une), retirer.

## 9. Navigation et zoom

![La barre de contrôles du canvas, en bas à droite](captures/canvas/boutons.png)

- **Déplacer la vue** : Espace + glisser ; ou le bouton central de la souris + glisser ; la molette déplace verticalement, Maj + molette horizontalement.
- **La barre de contrôles de la vue** (décidé le 30/11, fiche 0133 ; la même que celle de la carte mentale, [carte-mentale.md](carte-mentale.md) § 6.4) remplace la colonne de boutons de droite. Elle est en bas à droite, de gauche à droite : **« Zoom arrière »** (−), **le niveau de zoom** en pourcentage (lecture seule, « 100 % » = taille réelle, mis à jour à chaque zoom, par bouton, molette ou pincement), **« Zoom avant »** (+), un séparateur, **« Tout afficher »** (quatre coins), **« Exporter en image »** (plateau de téléchargement), puis les deux boutons propres au canvas, **« Réglages du canvas »** (engrenage, § 10) et **« Rétablir le zoom »** (flèche circulaire), un séparateur, et **« Aide »** (point d'interrogation : la liste des raccourcis du canvas). Chaque bouton a son libellé en bulle d'aide et comme nom pour les lecteurs d'écran ; la barre se parcourt au clavier (Tab, puis flèches gauche et droite).
- **Zoom** : Cmd + molette (ou pincement sur le pavé tactile) ; ou les boutons « Zoom avant » et « Zoom arrière » de la barre.
- **Tout afficher** : bouton « Tout afficher » ou Maj + 1.
- **Zoom sur la sélection** : clic droit sur une carte sélectionnée, ou Maj + 2.
- **Zoom initial** : bouton « Rétablir le zoom » de la barre (retour à 100 %).
- **Exporter en image** : bouton « Exporter en image » de la barre ; il lance la même action que la commande « Canvas : exporter en image » (§ 12). Sur un canvas vide il est grisé et sa bulle d'aide le dit (« Exporter en image (un canvas vide ne s'exporte pas) »). Écart voulu avec Obsidian, pour la cohérence avec la carte mentale, qui a le même bouton au même endroit.
- Les boutons « Annuler » et « Rétablir » n'existent plus : ils restent au clavier (§ 11).

## 10. Réglages du canvas (icône engrenage)

![Les réglages du canvas : accrocher à la grille, accrocher aux objets, lecture seule](captures/canvas/reglages.png)

- **Accrocher à la grille** : au déplacement et au redimensionnement, selon la grille du fond.
- **Accrocher aux objets** : aux cartes proches.
- **Lecture seule** : empêche toute modification.

## 11. Annuler et rétablir

- **Annuler** : Cmd + Z.
- **Rétablir** : Cmd + Maj + Z (ou Cmd + Y).
- Il n'y a pas de bouton (décidé le 30/11, fiche 0133) ; l'aide de la barre de contrôles (§ 9) rappelle ces deux raccourcis.

## 11 bis. Parcourir les cartes au clavier (décidé le 03/12, fiche 0164)

Écart voulu avec Obsidian, qui n'a pas de parcours des cartes au clavier ; il suit le modèle d'accessibilité du web (WAI-ARIA).

- **Tab entre une seule fois dans les cartes** : sur la carte choisie, sinon sur la dernière carte atteinte, sinon sur la première (la plus haute, puis la plus à gauche) ; les autres cartes ne sont pas dans l'ordre de Tab. Le canvas lui-même n'est atteint par Tab que s'il n'a aucune carte. Le Tab suivant va à la barre de la sélection, puis à la barre du bas et à la barre de contrôles de la vue.
- **Une carte atteinte au clavier devient la carte choisie** : sa barre de la sélection paraît, Suppr la supprime, Échap la désélectionne (le focus reste sur elle).
- **Les flèches** vont à la carte la plus proche dans leur direction : parmi les cartes dont le centre est devant (à 45° de part et d'autre de la direction), sinon dans tout le demi-plan devant, la plus proche à vol d'oiseau ; un groupe qui entoure la carte de départ n'est dans aucune direction. Sans carte dans la direction, rien ne bouge.
- **Entrée entre dans la carte** : le focus va à son premier lien (lien d'une carte de note, adresse d'une carte page web, liens du texte d'une carte texte) ; Tab et Maj + Tab passent d'un lien à l'autre, en boucle, sans sortir de la carte ; Entrée sur un lien l'ouvre. Une carte sans lien ne change rien à Entrée.
- **Échap revient à la carte** ; ses liens quittent l'ordre de Tab. Tant qu'on n'est pas entré dans une carte, ses liens ne sont pas dans l'ordre de Tab.
- **Une carte atteinte au clavier est amenée dans la vue** (Tab qui entre dans les cartes, flèches ; décidé le 03/12, fiche 0164) : par le plus petit déplacement qui la montre tout entière, avec une marge de 24 points (celle d'un nœud de carte mentale montré), sans changer le zoom ; une carte plus grande que la vue montre son coin haut gauche. Rien ne bouge si elle est déjà tout entière dans la vue, même au ras du bord. Une carte cliquée à la souris ne déplace pas la vue. « Zoom sur la sélection » (Maj + 2) reste le moyen de la voir de près.

## 12. Exporter en image

Bouton **« Exporter en image »** de la barre de contrôles (§ 9, écart voulu avec Obsidian pour la cohérence avec la carte mentale) ou commande **« Canvas : exporter en image »** (bureau) : la même action. L'application enregistre directement tout le canvas en image PNG : la fenêtre d'enregistrement du Mac propose le nom du canvas en `.png` (près du fichier du canvas) ; une fois le fichier choisi, un message dit « « titre » exporté dans … ». *Non réalisé à ce jour : les options « Zone » (canvas entier ou fenêtre seulement), « Zoom » (qualité, taille estimée affichée), « Afficher le logo » (activé par défaut) et « Mode confidentiel » (masque tout le texte, désactivé par défaut) ; aucune fenêtre d'options ne précède l'enregistrement.* Un canvas vide ne s'exporte pas. Si une image du canvas ne peut pas être lue, l'export est refusé avec un message qui nomme le fichier (« L'image « … » n'a pas pu être lue : l'export est annulé. ») et aucun fichier n'est écrit ; une image n'est jamais exportée vide en silence.

## 13. Intégrer un canvas dans une note

Un canvas peut être intégré dans une note avec la syntaxe d'intégration de fichier habituelle. *Non réalisé à ce jour : l'éditeur ne dessine pas de canvas dans une note.*

## 14. Observé sur une capture d'Obsidian (24/11, bureau)

Constaté sur une capture fournie par l'utilisateur (un grand canvas, thème sombre) ; ces points complètent l'aide :

- **Barre d'outils du bas** : exactement **trois boutons** carrés, côte à côte et centrés au bas du canvas : un fichier vierge, un document avec des lignes, une image. Ce sont les trois boutons du § 2.
- **Commandes en haut à droite**, en colonne de boutons carrés, de haut en bas : **réglages** (engrenage) ; puis un groupe **zoomer** (+), **rétablir le zoom** (flèche circulaire), **tout voir** (quatre coins), **dézoomer** (−) ; puis **annuler** et **rétablir** ; puis **aide** (point d'interrogation). L'application ne reprend pas cette colonne : ses contrôles sont dans la barre de contrôles de la vue (§ 9, fiche 0133).
- **Barre d'une carte sélectionnée** : au-dessus de la carte, une petite barre de boutons carrés : supprimer (corbeille), couleur (palette), zoom sur la sélection, modifier (crayon). Le bouton couleur ouvre une rangée de ronds colorés ; la couleur choisie est entourée d'un anneau.
- **Barre d'une ligne sélectionnée** : au-dessus de la ligne, cinq boutons carrés : supprimer (corbeille), couleur (palette), zoom sur la sélection, sens de la ligne (l'icône montre le sens actuel : une flèche pour « unidirectionnel »), modifier l'étiquette (crayon). La ligne sélectionnée est tracée plus épaisse, avec un halo.
- **Fond** : points espacés régulièrement (la grille d'accrochage du § 10).
- **Cartes** : rectangles aux coins peu arrondis, colorables ; teintes vues : olive/jaune, rouge, bleu-violet et brun. Une carte d'image montre l'image seule, sans cadre de texte.
- **Flèches** : courbes fines avec une pointe à l'arrivée ; une même carte peut en envoyer beaucoup vers d'autres.
- **Très dézoomé** : les cartes texte se réduisent à un rectangle coloré portant une petite icône de lignes ; le texte n'est plus dessiné.
- **Chargement** : un indicateur « Chargement des modules… » peut s'afficher en bas à droite à l'ouverture.

## 15. Décisions de l'utilisateur sur les derniers points (24/11)

Ces points, non décrits par l'aide d'Obsidian, sont réglés ; **rien n'est supposé au-delà** :

- **Pas de création de carte texte au clavier** : seul le double-clic (et les boutons de la barre du bas) crée une carte texte.
- **Pas de duplication** (Option + glisser) : l'utilisateur ne l'a pas trouvée dans Obsidian ; elle n'est pas reprise.
- **Aucun raccourci clavier** autre que ceux cités dans ce document (le parcours des cartes au clavier, § 11 bis, décidé le 03/12).
- **Aucune limite** de taille ni de nombre de cartes.

## 16. Non réalisé à ce jour

Fonctions spécifiées et validées ci-dessus, absentes de l'application actuelle (vérifié dans l'interface, les textes et les parcours) ; elles restent la cible :

- « Convertir en fichier… » d'une carte texte (§ 2 et § 8).
- Le glisser-déposer sur le canvas : une note ou un média depuis la liste, une adresse depuis le navigateur, un dossier (§ 2).
- Cmd + clic sur le libellé d'une carte page web pour l'ouvrir ; « Recharger la page » (§ 2 et § 8). L'ouverture passe par « Ouvrir le lien externe ».
- Disposer en ligne, en colonne, en grille ; justifier horizontalement ou verticalement (§ 5).
- L'arrière-plan d'un groupe : « Définir l'arrière-plan » et « Modifier l'arrière-plan » (§ 7).
- Les options de l'export en image : « Zone », « Zoom », « Afficher le logo », « Mode confidentiel » (§ 12).
- L'intégration d'un canvas dans une note (§ 13).
