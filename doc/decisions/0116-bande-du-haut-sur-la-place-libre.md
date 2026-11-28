# 0116 : la bande du haut décide de ses lignes sur toute la place libre du haut de la fenêtre

- **Date** : 2026-11-28
- **Statut** : acceptée, demande de l'utilisateur (« il y a la place pour les deux barres, donc on n'a pas à mettre sur deux lignes »)
- **Complète** les fiches 0072 (une ou deux lignes), 0092 (centrage) et 0098 (bande unique) : elle en change la zone de référence, pas les seuils.

## Contexte

Les outils de la bande du haut (mise en forme, copies, affichage, recherche) n'occupaient que la colonne de l'éditeur, et la requête de conteneur mesurait cette seule colonne, moins ses marges. Avec le panneau de gauche, trois colonnes d'édition et la colonne Claude Code ouverte, cette colonne mesure 692 points (666 utiles, sous les 722 d'une ligne) : la bande passait sur deux lignes alors que le haut de la fenêtre avait de la place libre (la bande est sur toute la largeur de la fenêtre).

Mesures dans WebKit (Playwright), fenêtre de 1512 points, panneaux montrés, colonne Claude Code ouverte (340 points) : colonne de l'éditeur 692 points ; place libre de la réserve (116 points) à la colonne Claude Code : 1056 points, soit **1030,4 points utiles** (marges comprises : 25,6 points). Avant : 666,4 points utiles, deux lignes (bande de 97,75 points) ; après : une ligne (54,19 points).

## Décision

1. **La place libre** est celle du haut de la fenêtre, de la fin de la réserve gauche (boutons du Mac et bouton des panneaux, 116 points) jusqu'à la colonne Claude Code si elle est ouverte, sinon jusqu'au bord droit. Elle ne dépend pas des panneaux latéraux : montrés ou cachés, elle est la même. Les outils la couvrent entièrement (les colonnes des deux listes comprises) ; la réserve est une marge gauche qu'ils ne recouvrent jamais.
2. **Le nombre de lignes suit la place libre** : une ligne dès que la place libre a 722,4 points utiles (45,15 rem, sans la réserve ni les marges) ; deux lignes sinon (mise en forme et copies, puis affichage et recherche) ; sous 283,2 points utiles (17,7 rem), l'affichage et la recherche passent chacun sur leur ligne. **Les seuils ne bougent pas** (fiches 0072 et 0100) ; seule la largeur mesurée change. Aucune ligne à moitié vide, aucune recherche tronquée, blocs centrés.
3. **Centrage sur la place libre, toujours** (et non sur la zone de l'éditeur quand la place suffit) : le plus simple (une règle CSS, aucun JavaScript, aucune bascule entre deux références) et le plus stable : la bande ne bouge pas quand on montre ou cache les panneaux (mesuré : écart de milieu inférieur à 1 point), elle ne se déplace que lorsque la colonne Claude Code s'ouvre ou se ferme. Chaque ligne a son milieu au milieu de la place libre, à 1 point près. L'ancien centrage sur la zone de l'éditeur (fiche 0092) est donc remplacé par celui-ci.
4. **Mise en œuvre** : `.editor-tools` couvre toutes les pistes de la grille sauf la dernière (celle de la colonne Claude Code) et a pour marge gauche la réserve plus 0,8 rem, panneaux montrés comme cachés. La règle propre aux panneaux cachés disparaît.

## Mesures (WebKit, hauteur 800 points)

- 1512 points, panneaux montrés, colonne Claude Code ouverte : 1030,4 points utiles, une ligne, bande de 54,19 points.
- 1512 points, colonne fermée : 1370,4 points utiles, une ligne.
- 1512 points, panneaux cachés, colonne ouverte : 1030,4 points utiles, une ligne (zone de l'éditeur : 1172 points).
- 1100 points, colonne fermée, panneaux montrés ou cachés : 958,4 points utiles, une ligne (54,19 points) ; avant, panneaux montrés, zone de 620 points : deux lignes.
- 1100 points, colonne Claude Code ouverte, panneaux montrés ou cachés : 618,4 points utiles, deux lignes (97,75 points), la recherche passe à 431,6 points.
- 900 points, colonne fermée : 758,4 points utiles, une ligne ; 800 points : 658,4 points utiles, deux lignes.

## Conséquences

- Tests : nouveau parcours Playwright `top-bar-free-width` (1512 points avec trois colonnes et la colonne Claude Code ouverte puis fermée, panneaux montrés et cachés, 1100 points deux lignes, fenêtre qui rétrécit de une à quatre lignes, seuil à 8 points près, centrage sur la place libre, rien de coupé ni sous la réserve) ; il remplace `top-bar-centered`. Les parcours `top-bar-rows`, `top-bar-spacing`, `window-bar` et les scénarios « Bande du haut » de l'essai de l'application réelle sont adaptés.
- À 1100 points avec les deux listes montrées et la colonne Claude Code fermée, la bande tient maintenant sur une ligne (la fiche 0098 voulait deux lignes).
