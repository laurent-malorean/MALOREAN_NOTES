# Bande du haut centrée

> **Remplacé en partie (30/11/2026)** : le contenu et la disposition de la bande du haut décrits ici (mise en forme, copies, plan, machine à écrire dans la bande ; deux et trois lignes ; centrage) sont remplacés par `ecran-principal.md` (fiche 0138). La bande ne porte plus que le bouton des panneaux, « Note précédente » et « Note suivante », la recherche, « Focus », « Plein écran » et « Claude », sur une seule ligne ; « Plan » et « Machine à écrire » n'ont plus de bouton ; la mise en forme est dans la barre sous les onglets des colonnes. Restent valables : la bande unique à la place de la barre de titre du Mac, la réserve des boutons du Mac et du bouton des panneaux, le glisser de la fenêtre.

Spécification fonctionnelle (26/11/2026), demandée par l'utilisateur (« centre »), mise à jour le 28/11/2026 (place libre, fiche 0116). Ce document se lit seul.

## 1. Besoin

La bande du haut (gras, italique, lien, titres, listes, date ; copies ; focus, plan, machine à écrire, plein écran, Claude ; champ « Rechercher dans toutes les notes ») était collée à droite de la fenêtre, loin du texte. Elle doit être au milieu de ce qu'elle sert.

## 2. Comportement

- **Centrée sur la place libre du haut de la fenêtre** : la place libre va de la fin des boutons du Mac et du bouton des panneaux jusqu'à la colonne Claude Code si elle est ouverte, sinon jusqu'au bord droit de la fenêtre. Le milieu de chaque ligne de la bande est le milieu de cette place. Montrer ou cacher les panneaux latéraux ne la change pas : la bande ne bouge pas ; elle ne bouge que quand la colonne Claude Code s'ouvre ou se ferme.
- **Une ligne tant que la place libre suffit** : la bande ne passe pas sur deux lignes parce que la zone de l'éditeur seule est étroite (par exemple avec les deux listes, trois colonnes d'édition et la colonne Claude Code ouverte, à 1512 points : une ligne).
- **Deux lignes** seulement quand la place libre manque (722 points utiles ; règle inchangée) : la première ligne (mise en forme et copies) est centrée ; la seconde (affichage et recherche, qui prend toute la largeur restante) remplit la place libre. Dans une place encore plus étroite, l'affichage et la recherche passent chacun sur leur ligne, et l'affichage seul est centré lui aussi.
- **Rien d'autre ne change** : même ordre des boutons, mêmes groupes, mêmes seuils ; aucun bouton coupé, rien ne déborde, jamais sous les boutons du Mac ni sous le bouton des panneaux, le champ de recherche n'est jamais repoussé hors de l'écran.

## 3. Vérifié

Parcours `top-bar-free-width` (écart du milieu de chaque ligne à celui de la place libre au plus 1 point ; une ligne à 1512 points avec trois colonnes et la colonne Claude Code ouverte), `top-bar-rows`, `display-tools` ; scénario « Bande du haut » de l'essai de l'application réelle (fiches 0092, 0098 et 0116).
