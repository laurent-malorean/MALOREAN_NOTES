# Le repère de type dans la liste des notes

Spécification fonctionnelle (29/11/2026), demandée par l'utilisateur. Elle complète la liste des notes (colonne du milieu : un élément par contenu, avec son titre, sa date et ses étiquettes). Ce document se lit seul.

> **Remplacée pour la liste des notes le 30/11/2026** (`doc/specs/barre-laterale-et-liste.md`, fiche 0137) : la ligne verticale de couleur disparaît de la liste des notes, l'icône de type (même dessin que la fenêtre de recherche, même table de couleurs) la remplace. Ce qui suit décrit l'ancien repère ; seule la table des couleurs (§ 2, §3) reste en vigueur.

## 1. Besoin

Reconnaître d'un coup d'œil, dans la liste, de quel type est chaque contenu (note, cahier de recherche, carte mentale, canvas, CRM, agenda 12), sans lire un texte.

## 2. Comportement

- **Chaque élément de la liste porte, à sa gauche, une ligne verticale de couleur** : le repère de type. Elle fait **3 px** de large, est **arrondie**, et couvre presque toute la hauteur de l'élément (une petite marge en haut et en bas).
- **Le texte ne bouge pas** : la ligne se range dans le retrait gauche que chaque élément avait déjà ; le titre, la date et les étiquettes sont exactement où ils étaient, pour tous les éléments.
- **Une couleur par type de contenu**, prise dans la palette de l'application (celle des dix couleurs de la carte mentale et du canvas) : aucune couleur nouvelle.

  - Note : ardoise (choisie par l'utilisateur le 30/11/2026 : neutre, contrastée sur fond clair).
  - Cahier de recherche : bleu.
  - Carte mentale : vert.
  - Canvas : orange.
  - CRM : rose ; ses fiches (entreprise, personne, action, projet) gardent la couleur de leur CRM.
  - Agenda 12 : turquoise ; ses événements gardent la couleur de leur agenda 12.
  - Reporting de la semaine : turquoise, comme l'Agenda 12 (demandé par l'utilisateur le 30/11/2026).
- **Un type inconnu ou à venir prend la couleur de la note** (ardoise) : aucun contenu n'est sans repère.
- **La même couleur en thème clair et en thème sombre** (celle de la palette, qui est la même dans les deux thèmes).
- **Au survol et à la sélection**, le repère est inchangé (même couleur, même place) ; seul le fond de l'élément change, comme avant.
- **Décoratif** : le repère n'ajoute ni texte, ni bulle, ni attribut pour les lecteurs d'écran ; la couleur n'est jamais la seule information utile, c'est un repère de plus.
- **Rien d'autre ne change** : tri, épinglage, étiquettes, sélection, clics et menus de la liste sont ceux d'avant. Les listes qui montrent des notes (dossier, étiquette, Récentes, corbeille, notes proches) ont le même repère.

## 3. Où se change une couleur

Une seule table type de contenu → couleur de la palette (`ui/src/state/type-colors.ts`) ; l'épaisseur et la marge du repère sont dans le thème. Décision : `doc/decisions/0125-couleur-par-type-de-contenu.md`.
