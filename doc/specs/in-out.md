# IN/OUT

Spécification fonctionnelle rédigée le 10/12/2026 avec l'utilisateur ; **le fonctionnement est validé par l'utilisateur le 10/12**. **Les écrans restent à définir** (§ 9) : ce document ne décrit que les règles. Le format des fichiers est décrit dans `doc/format/in-out.md`, seule référence sur ce point. Ce document se lit seul.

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

- L'IN/OUT a son entrée dans la barre latérale, **juste sous Favoris** (donc au-dessus de Récentes).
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
- Le passé n'a pas de limite (un livre lu en 2019 peut être noté).
- Quand le mois change, un IN ou un OUT du mois qui vient de finir reste modifiable : c'est un mois passé.

### 6.4 Gestes

- **Ajouter** un IN ou un OUT.
- **Modifier** tout ce qu'il porte (titre, IN ou OUT, taille, mois et année, texte, lien), avec la même règle du mois futur refusé.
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

Pour la période choisie, un point par mois :

- **une courbe des % IN et % OUT** de chaque mois ;
- **un graphique en barres des points IN et des points OUT** de chaque mois.

**Un mois sans IN ni OUT n'a aucun indicateur** : ni point sur la courbe, ni barre (pas de 0). Les mois de l'année civile en cours qui ne sont pas encore arrivés n'en ont pas non plus.

### 7.4 Exemple

Poids par défaut. Octobre : 4 SMALL IN (4 points) et 1 MEDIUM OUT (3 points). Novembre : 1 LARGE IN (10 points). Décembre : aucun IN ni OUT.

- 3 mois glissants en décembre : 14 points IN, 3 points OUT ; 82 % IN, 18 % OUT.
- Courbe : octobre 57 % IN / 43 % OUT, novembre 100 % IN / 0 % OUT, décembre sans point.
- Barres : octobre 4 IN et 3 OUT, novembre 10 IN et 0 OUT, décembre sans barre.

## 8. Les IA

Comme les autres contenus, les IA (outils MCP, Claude) peuvent lire les IN et les OUT, en ajouter, en modifier, en supprimer et lire les chiffres d'une période, avec les mêmes règles que l'écran (mois futur refusé, IN/OUT non activé refusé). La page de ces outils s'ajoute à `doc/mcp/`.

## 9. Restent à définir avec les écrans

- L'écran de l'IN/OUT : liste des IN et des OUT, choix de la période, chiffres et graphiques.
- La fenêtre d'ajout et de modification d'un IN ou d'un OUT.
- La façon de montrer un IN ou un OUT illisible.
- Si le dossier `in-out/` se montre ou non dans l'arbre des dossiers.
