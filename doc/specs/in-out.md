# IN/OUT

Spécification fonctionnelle rédigée le 10/12/2026 avec l'utilisateur ; **le fonctionnement est validé par l'utilisateur le 10/12**. **Les écrans sont validés le 10/12** sur leur maquette (§ 9). Le format des fichiers est décrit dans `doc/format/in-out.md`, seule référence sur ce point. Ce document se lit seul.

## 1. Idée

Équilibrer ce qu'on apprend et ce qu'on produit. Un **IN** est ce qu'on apprend (lire un article, une partie de livre, un livre) ; un **OUT** est ce qu'on produit (écrire un article, réaliser une fonction, sortir une application). On note chaque IN et chaque OUT dans le mois où il a eu lieu, avec sa taille ; l'IN/OUT calcule la part de chacun sur l'année et sur les derniers mois.

## 2. Vocabulaire

- **IN/OUT** : la fonction et son contenu, un seul par espace de travail.
- **IN** : ce qu'on apprend, noté dans l'IN/OUT.
- **OUT** : ce qu'on produit, noté dans l'IN/OUT.
- **Taille** (d'un IN ou d'un OUT) : SMALL, MEDIUM ou LARGE.
- **Poids** (d'une taille) : le nombre de points que vaut un IN ou un OUT de cette taille.

Il n'y a pas de mot commun : on ajoute un IN ou un OUT.
- **Période** (de l'IN/OUT) : l'année civile, ou les 3, 6 ou 12 mois glissants.

Ces mots entrent dans `doc/ontology.md` avant le code. « IN/OUT », « IN », « OUT », « SMALL », « MEDIUM » et « LARGE » restent écrits ainsi dans les six langues de l'application.

## 3. Principes

- **Un seul IN/OUT par espace de travail.** Il n'existe pas d'office : on l'active dans les réglages de l'espace de travail.
- **Un IN ou un OUT est une note**, en Markdown ordinaire, lisible et modifiable à la main (Obsidian, une IA) : renommage, corbeille, historique des versions, recherche, liens entre notes.
- **Les chiffres sont calculés à la lecture**, jamais écrits dans un fichier.
- **Pas de cible ni d'alerte** : l'IN/OUT montre les chiffres, il ne juge pas l'équilibre.

## 4. Activation et réglages (par espace de travail)

- Dans les réglages, une catégorie « IN/OUT », propre à l'espace de travail ouvert :
  - **Activer l'IN/OUT** ; tant qu'il n'est pas activé, l'espace de travail n'a pas d'IN/OUT ;
  - **le poids de chaque taille**, un nombre entier de 1 à 100. Par défaut : SMALL 1 point, MEDIUM 3 points, LARGE 10 points.
- Changer un poids recalcule tout, passé compris : un IN ou un OUT garde sa taille, le poids est appliqué au moment du calcul.
- Désactiver l'IN/OUT ne supprime aucun IN ni aucun OUT ; le réactiver les retrouve.

## 5. Place dans l'interface

- L'IN/OUT a son entrée dans la barre latérale, **sous Favoris** (donc au-dessus de Récentes) ; depuis le 11/12/2026, l'Inbox s'intercale entre les deux (`doc/specs/inbox.md`).
- Si l'IN/OUT n'est pas activé, l'entrée ouvre les réglages sur la catégorie « IN/OUT ».

## 6. Un IN ou un OUT

### 6.1 Ce qu'il porte

- **Titre** : obligatoire (« Lire *Clean Architecture* »).
- **IN ou OUT** : obligatoire.
- **Taille** : obligatoire, SMALL, MEDIUM ou LARGE.
- **Mois et année** : obligatoires.
- **Texte** : facultatif, libre (le corps de la note).
- **Lien vers une note** : facultatif (l'article lu, la note de la fonction livrée).

### 6.2 Exemples de tailles

- **SMALL** : IN, lire un article ; OUT, écrire un article.
- **MEDIUM** : IN, lire une partie d'un livre ; OUT, réaliser une fonction (pas une retouche minuscule).
- **LARGE** : IN, lire un livre ; OUT, sortir une application.

### 6.3 Mois et année

- Un IN ou un OUT est rangé dans un mois d'une année ; le jour n'est pas noté.
- **Le mois courant est permis, un mois futur est refusé.** Le mois courant est celui de l'horloge du Mac au moment du geste.
- **Un mois d'avant 1900 est refusé** (un livre lu en 2019 peut être noté) : 1900 est la plus ancienne année, pour l'écran comme pour les IA. Un IN ou un OUT qui porte déjà une année plus ancienne (fichier écrit à la main) la garde : en modification, les années permises vont jusqu'à la sienne.
- Quand le mois change, un IN ou un OUT du mois qui vient de finir reste modifiable : c'est un mois passé.

### 6.4 Gestes

- **Ajouter** un IN ou un OUT.
- **Modifier** tout ce qu'il porte (titre, IN ou OUT, taille, mois et année, texte, lien), avec les mêmes règles du mois (ni futur, ni d'avant 1900 sauf l'année qu'il porte déjà).
- **Supprimer** : l'IN ou l'OUT va à la corbeille, d'où on peut le restaurer comme toute note.

### 6.5 IN ou OUT illisible

Un fichier d'IN ou d'OUT modifié à la main peut être faux : type, taille, mois ou année absents ou invalides, ou mois futur. Un tel fichier est **laissé de côté et signalé** : il ne compte dans aucun chiffre, et l'application ne le modifie ni ne l'efface jamais d'elle-même.

## 7. Chiffres

### 7.1 Périodes

- **Année civile** : de janvier à décembre. Par défaut l'année en cours ; on peut aussi choisir une année passée.
- **3, 6 et 12 mois glissants** : le mois courant, même pas fini, et les 2, 5 ou 11 mois qui le précèdent (en décembre 2026, 3 mois glissants vont d'octobre à décembre 2026).

### 7.2 Chiffres d'une période

- **Points IN** : la somme des poids des IN de la période ; **points OUT** de même.
- **% IN** et **% OUT** : la part des points IN et des points OUT dans le total des points de la période, calculée sur les points (donc avec les poids), pas sur le nombre d'IN et d'OUT. En nombres entiers, IN + OUT faisant toujours 100 %.
- **Nombre d'IN et nombre d'OUT par taille**.
- Une période sans aucun IN ni OUT n'a ni pourcentage ni total : aucun indicateur.

### 7.3 Détail mois par mois

Pour la période choisie, mois par mois :

- **un graphique en barres des % IN et % OUT** : une barre par mois, toujours pleine à 100 %, la part IN (bleu) en bas, la part OUT (orange) au-dessus, chacune à sa part du mois (3 points IN et 10 points OUT : 23 % de bleu en bas, 77 % d'orange au-dessus) ; il a l'allure du graphique des points (mêmes couleurs, même largeur de barre, mêmes axes) ; changé le 11/12/2026 à la demande de l'utilisateur, il remplace la courbe des parts ;
- **un graphique en barres des points IN et des points OUT** de chaque mois.

**Un mois sans IN ni OUT n'a aucun indicateur** : aucune barre (pas de 0) dans aucun des deux graphiques. Les mois de l'année civile en cours qui ne sont pas encore arrivés n'en ont pas non plus.

### 7.4 Exemple

Poids par défaut. Octobre : 4 SMALL IN (4 points) et 1 MEDIUM OUT (3 points). Novembre : 1 LARGE IN (10 points). Décembre : aucun IN ni OUT.

- 3 mois glissants en décembre : 14 points IN, 3 points OUT ; 82 % IN, 18 % OUT.
- Barres des parts : octobre 57 % IN en bas et 43 % OUT au-dessus, novembre 100 % IN (barre toute bleue), décembre sans barre.
- Barres des points : octobre 4 IN et 3 OUT, novembre 10 IN et 0 OUT, décembre sans barre.

## 8. Les IA

Comme les autres contenus, les IA (outils MCP, Claude) peuvent lire les IN et les OUT, en ajouter, en modifier, en supprimer et lire les chiffres d'une période, avec les mêmes règles que l'écran (mois futur ou d'avant 1900 refusé, IN/OUT non activé refusé). La page de ces outils s'ajoute à `doc/mcp/`.

## 9. Écrans

Écran principal validé par l'utilisateur le 10/12/2026 sur la maquette `doc/changes/in-out/maquette.html` (thèmes clair et sombre, fenêtres de 900×600, 1100×700 et 1500×900, état vide).

### 9.1 Écran de l'IN/OUT

Il s'ouvre dans la zone de contenu par l'entrée « IN/OUT » de la barre latérale. De haut en bas :

- **La bande** : le titre « IN/OUT », le choix de la période, les boutons « + IN » et « + OUT ».
- **Le choix de la période** : quatre choix, « Année » (avec la liste des années : l'année en cours et celles qui ont au moins un IN ou un OUT ; l'année en cours par défaut), « 3 mois », « 6 mois », « 12 mois ». Le dernier choix est gardé d'une ouverture à l'autre. Sous la bande, la période en clair (« janvier 2026 à décembre 2026 »).
- **Les chiffres** : points IN (avec le nombre d'IN par taille), points OUT (de même), et l'équilibre de la période : une barre bleue et orange avec % IN et % OUT.
- **Les deux graphiques**, côte à côte dans une fenêtre large, l'un sous l'autre dans une fenêtre plus étroite : les barres des % IN et % OUT et les barres des points IN et OUT, mois par mois (§ 7.3). Chaque légende finit par « Mois sans IN ni OUT : aucune barre ». Les mois de l'année en cours pas encore arrivés sont grisés. Au survol d'une barre, une bulle donne le mois et la valeur : pour une barre des parts, le mois et ses deux parts (« octobre 2026 : 57 % IN, 43 % OUT »).
- **La liste des IN et des OUT de la période**, groupée par mois, du plus récent au plus ancien :
  - en tête de chaque mois, son nom, puis ses totaux bien visibles : une pastille bleue « IN n pts », une pastille orange « OUT n pts », une petite barre de l'équilibre du mois et ses % IN et % OUT ; un mois sans IN ni OUT n'apparaît pas ;
  - une ligne par IN ou OUT : pastille IN ou OUT, taille, titre, icône de lien s'il en a un, points ; un clic ou Entrée ouvre la fenêtre de modification ;
  - au-dessus de la liste, un filtre « Tous », « IN », « OUT » ; il ne change que la liste, jamais les chiffres ni les graphiques.
- **Les fichiers illisibles** : un encadré orange en tête de la liste donne leur nombre, puis chaque fichier et la raison ; un clic ouvre le fichier comme une note, pour le corriger.
- **État vide** (aucun IN ni OUT sur la période) : un texte qui rappelle ce qu'est un IN et un OUT, et les boutons « + IN » et « + OUT ».

**Couleurs** : IN en bleu, OUT en orange, deux couleurs de la palette employées telles quelles (la palette n'est pas modifiée).

### 9.2 Fenêtre d'ajout et de modification

Validée par l'utilisateur le 10/12/2026 sur la même maquette. Elle reprend la fenêtre d'action du design system (celle d'une action du CRM) : un panneau pleine hauteur collé au bord droit, large de 600 points au plus, sur un fond assombri. Titre : « Ajouter un IN », « Ajouter un OUT » ou « Modifier un IN », « Modifier un OUT ». Échap ou la croix ferment sans rien changer ; ⌘ Entrée enregistre.

- **Champs, dans l'ordre** :
  - IN ou OUT : boutons segmentés (« IN, ce qu'on apprend », « OUT, ce qu'on produit »), déjà choisi par « + IN » ou « + OUT », changeable ;
  - titre : le focus y va à l'ouverture ;
  - taille : boutons segmentés SMALL, MEDIUM, LARGE, chacun avec son poids ; dessous, les exemples de tailles pour IN ou pour OUT ;
  - mois et année : deux listes ; le mois courant par défaut ; les mois futurs n'y sont pas ; les années vont de l'année en cours à 1900 (ou à l'année plus ancienne de l'IN ou de l'OUT modifié) ;
  - lien vers une note, facultatif : « Choisir une note… » ouvre le sélecteur de lien existant ; une croix retire le lien ;
  - texte, facultatif.
- **Boutons** : « Annuler », et « Ajouter » (ajout) ou « Enregistrer » (modification).
- **Titre vide** : le bouton reste actif ; un clic met le champ en rouge avec « Le titre est obligatoire. » dessous ; rien n'est écrit.
- **Supprimer** : seulement en modification, à gauche du pied, sans confirmation : l'IN ou l'OUT va à la corbeille, la fenêtre se ferme, et un bandeau « Annuler » le remet (comme le retrait d'un favori).

### 9.3 Le dossier `in-out/`

Validé par l'utilisateur le 10/12/2026 sur la même maquette. Le dossier `in-out/` ne se montre pas dans l'arbre des dossiers (comme le dossier des événements d'un agenda 12) : on passe par l'entrée « IN/OUT ». Ses fichiers restent trouvés par la recherche et s'ouvrent comme des notes. S'il contient une note ordinaire (ni IN ni OUT), posée à la main, il réapparaît dans l'arbre pour qu'elle reste atteignable.
