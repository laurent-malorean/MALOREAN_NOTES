# Lecteur de PDF

Spécification fonctionnelle (02/12/2026), demandée par l'utilisateur à partir d'un retour d'usage : « le preview des PDF est pourri : je veux un truc comme VS Code : pouvoir passer les pages, zoomer ». Ce document se lit seul. Décision : fiche 0145. Capture : `doc/guide/captures/notes/lecteur-pdf.png`.

## 1. Besoin

Un PDF joint à une note (collé ou glissé) n'était qu'un lien : pour le lire, il fallait l'ouvrir à part. Ce que l'utilisateur veut, c'est un **lecteur**, comme le « PDF Preview » de VS Code : le PDF se lit dans la note, page par page, on passe d'une page à l'autre et on zoome, la lecture est nette sur un écran Retina.

## 2. Où apparaît le lecteur

- **À la place de la ligne** de la note qui ne contient qu'un lien vers un PDF de l'espace de travail : `[Billet.pdf](voyage.assets/Billet.pdf)`, ou `![](voyage.assets/Billet.pdf)` (la forme d'une image). Ce sont les liens que l'application insère quand on colle ou glisse un PDF. Le fichier de la note ne change pas.
- **Rien d'autre ne devient un lecteur** : un lien vers un PDF au milieu d'une phrase, dans une liste ou dans une citation reste un lien (le clic sur son texte, ou Cmd+clic, l'ouvre avec l'application du Mac, comme avant) ; une adresse web vers un PDF reste un lien (le lecteur ne charge rien sur le web) ; un lien dans un bloc de code reste du code.
- **Taille** : toute la largeur du texte de la note, une hauteur fixe (36 rem, 70 % de la hauteur de la fenêtre au plus) ; les pages défilent dans le cadre, la note défile autour. Plusieurs PDF dans une note donnent plusieurs lecteurs.
- **Sur la ligne où l'on écrit**, le lecteur laisse place au Markdown du lien (comme une image ou un tableau) : arriver à sa ligne au clavier (flèches) ou en cliquant dans le texte à côté montre le lien ; le lecteur revient dès que le curseur quitte la ligne ou que l'éditeur perd le focus. Cliquer dans le lecteur ne déplace pas le curseur de la note.
- **Après un collage ou un glissé** d'un PDF seul sur sa ligne, le curseur passe à la ligne suivante (créée au besoin) : le lecteur se montre tout de suite au lieu de laisser le Markdown du lien.
- **Page et zoom** : le lecteur garde sa page et son zoom tant qu'il reste dans la note affichée (écrire ailleurs dans la note ne le recrée pas) ; il repart de la page 1 et du zoom automatique quand la note est rouverte, ou quand il a défilé loin hors de l'écran (voir § 9).

## 3. Les pages

- Les pages sont l'une sous l'autre, centrées, sur un fond neutre, séparées par un petit espace. Chaque page a sa taille d'origine (un PDF dont les pages diffèrent est montré tel quel).
- **Lecture nette** : une page est dessinée à la résolution de l'écran (deux pixels par point sur un écran Retina), jamais agrandie à partir d'une image plus petite. Au changement de zoom, la page est redessinée nette ; entre-temps l'ancien dessin est étiré.
- Seules les pages visibles et celles d'à côté sont dessinées ; les autres sont libérées. Un PDF de plusieurs centaines de pages se lit donc sans attente ni encombrement.
- Une page qui ne se dessine pas reste blanche ; les autres se lisent.
- **Ce qui n'est pas dans cette version** : sélectionner ou chercher du texte du PDF, les liens et les formulaires du PDF (les pages sont des dessins).

## 4. La barre d'outils

De gauche à droite :

- **Page précédente** (chevron vers le haut, bulle d'aide « Page précédente ←») ; grisé à la page 1.
- **Numéro de page** : « 1 sur 3 ». Le numéro est un champ : on tape un numéro et Entrée y va (borné entre 1 et le nombre de pages ; un texte qui n'est pas un nombre est effacé et le numéro de la page montrée revient) ; Échap abandonne. Il suit le défilement : c'est la page dont la plus grande partie est visible (la première si deux le sont également).
- **Page suivante** (chevron vers le bas, « Page suivante →») ; grisé à la dernière page. Aller à la dernière page la montre comme page courante même si elle ne peut pas être calée en haut.
- À droite : **Zoom arrière** (« Zoom arrière ⌘− »), la **liste du zoom**, **Zoom avant** (« Zoom avant ⌘+ »), puis **Ouvrir dans l'application par défaut** : le PDF s'ouvre dans l'application que le Mac associe aux PDF (Aperçu en général), comme Cmd+clic sur un lien de PDF.
- Chaque bouton-icône a sa bulle d'aide, avec son raccourci quand il en a un (fiche 0136, `setHelp`) et son nom accessible.

## 5. Le zoom

- **La liste** : « Zoom automatique » (choix de départ), « Largeur de la page », 50 %, 75 %, 100 %, 125 %, 150 %, 200 %. 100 % est la taille réelle (96 points par pouce : une page A4 fait 794 pixels de large).
- **Zoom automatique** : la page est ajustée à la largeur du lecteur, sans dépasser 125 % ; **Largeur de la page** : ajustée à la largeur, sans plafond (jamais sous 10 %). Avec la largeur de la plus large des pages. Ces deux choix suivent la largeur du lecteur quand la colonne change de taille.
- **− et +** passent à l'échelle proposée juste en dessous ou au-dessus du zoom du moment (même depuis un zoom automatique de 83 %) ; − est grisé à 50 %, + à 200 %. Le choix de la liste montre alors l'échelle atteinte.
- **Le lecteur reste à la même place** dans le PDF quand le zoom change : la page qu'on lisait reste la même, à la même hauteur relative.

## 6. Le clavier

Le lecteur reçoit le clavier quand on clique dans ses pages (ou qu'on y arrive à Tab).

- **← et Page précédente** : page précédente ; **→ et Page suivante** : page suivante ; **Début** et **Fin** : première et dernière page.
- **↑ et ↓** font défiler les pages, comme la molette.
- **⌘+** (ou ⌘=) zoom avant, **⌘−** zoom arrière, **⌘0** retour au zoom automatique. Ces touches sont prises avant la barre des menus ; ⌘0, qui masque ailleurs les panneaux latéraux, ne fait ici que le zoom tant que le focus est dans le lecteur.
- Ces touches ne changent pas de page quand le focus est dans le champ du numéro ou dans la liste du zoom (les flèches y servent à elles).
- Toute autre touche, et celles avec Contrôle ou Option, vont à l'application comme d'habitude.

## 7. Thèmes clair et sombre

La barre, le fond du lecteur, les champs suivent le thème de l'application. **La page du PDF reste blanche** dans les deux thèmes (elle montre le document tel qu'il est). Variables `--pdf-*` de `ui/src/theme.css`, hors palette des dix couleurs.

## 8. Quand le PDF ne s'affiche pas

Un message clair à la place des pages ; les commandes de lecture sont grisées, « Ouvrir dans l'application par défaut » reste disponible ; le reste de la note se lit.

- **Protégé par un mot de passe** : « Ce PDF est protégé par un mot de passe : il ne peut pas être affiché dans la note. » (La saisie du mot de passe n'est pas offerte, voir § 9.)
- **Illisible** (fichier abîmé, ou pas un PDF) : « Ce PDF est illisible : il ne peut pas être affiché dans la note. »
- **Introuvable** (fichier supprimé ou déplacé) : « Ce PDF est introuvable. »
- Pendant la lecture du fichier : « Chargement du PDF… ».

## 9. À préciser (non codé)

- Saisir le mot de passe d'un PDF protégé dans le lecteur.
- Sélectionner et chercher du texte du PDF, liens et formulaires du PDF.
- Images JPEG 2000 et JBIG2 (certains PDF numérisés) et polices non incluses des textes en chinois, japonais ou coréen : le lecteur n'utilise pas WebAssembly ni les tables de caractères de pdf.js (la politique de sécurité de la fenêtre l'interdit, fiche 0145) ; ces éléments ne s'affichent pas.
- Se souvenir de la page et du zoom d'un lecteur sorti de l'écran, ou d'une note rouverte.
- Hauteur réglable du lecteur ; pincement ou Cmd + molette pour zoomer.
- Lecteur pour un PDF placé dans un canvas, une carte mentale ou un CRM.
- Page du PDF en thème sombre (inversée).

## 10. Vérifié

Tests de logique (zoom, page montrée, numéro tapé, résolution), tests de l'écran dans WebKit avec le vrai moteur (dessin d'une page à la résolution demandée, couleurs des trois pages, mot de passe, fichier abîmé, lecteur dans l'éditeur, ligne où l'on écrit, collage d'un PDF), parcours `lecteur-de-pdf` (lecture, pages, zoom, clavier, thème sombre, ouverture), garde `boutons-sans-nom` avec un lecteur dans la note, scénarios « Lecteur de PDF » de l'essai de l'application réelle.
