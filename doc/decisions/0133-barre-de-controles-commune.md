# 0133 — Barre de contrôles commune à la carte mentale et au canvas

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécifications** : `doc/specs/carte-mentale.md` § 6.4 et 6.6, `doc/specs/canvas-comportement.md` § 9, 11, 12 et 14. Modifie les fiches 0050 (boutons de la carte mentale) et 0052 (colonne de commandes du canvas) ; reprend la première proposition de la section « 2. Carte mentale et canvas » du rapport d'audit de l'interface.

## Contexte

La carte mentale avait quatre boutons de texte (« − + Tout afficher Image ») en bas à droite ; le canvas, une colonne de neuf boutons-icônes en haut à droite (réglages, zoom avant, rétablir le zoom, tout voir, zoom arrière, export en image, annuler, rétablir, aide). Deux jeux de contrôles pour les mêmes actions, avec des libellés différents (« Agrandir » et « Zoomer », « Réduire » et « Dézoomer », « Tout afficher » et « Tout voir »), et aucun affichage du niveau de zoom. D'autres vues graphiques viendront.

## Décisions

- **Un seul composant, `ui/src/components/assembled/view-controls.ts`.** Il reçoit les actions et le niveau de zoom ; il ne connaît ni la carte mentale ni le canvas. Mot de l'ontologie : « barre de contrôles de la vue ».
- **Une barre d'outils en bas à droite**, de gauche à droite : « Zoom arrière » (−), le niveau de zoom (lecture seule, `percentText` de `ui/src/i18n/dates.ts`, pourcentage entier dans la langue de l'interface ; 100 % = échelle 1), « Zoom avant » (+), un séparateur, « Tout afficher », « Exporter en image », puis les boutons propres à la vue s'il y en a, un séparateur, et « Aide » si la vue a une aide. Mêmes icônes (`components/base/icon.ts`), même ordre, même place ; le libellé est l'infobulle et le nom accessible ; rôle `toolbar`, une seule tabulation d'entrée puis les flèches gauche et droite (un seul bouton dans l'ordre de tabulation à la fois).
- **Libellés partagés au catalogue** : une clé par libellé dans `commun.ftl` (`commun-zoom-arriere`, `commun-zoom-avant`, `commun-tout-afficher`, `commun-niveau-de-zoom`, `commun-controles-de-la-vue`) ; « Exporter en image » et « Aide » reprennent les clés existantes. Disparaissent les clés propres à chaque vue (`carte-mentale-reduire`, `carte-mentale-agrandir`, `carte-mentale-tout-afficher`, `carte-mentale-exporter-bouton`, `canvas-commande-zoomer`, `canvas-commande-dezoomer`, `canvas-commande-tout-voir`).
- **Canvas : la colonne de droite disparaît.** « Annuler » et « Rétablir » ne sont plus des boutons : Cmd + Z et Cmd + Maj + Z (ou Cmd + Y) restent, comme leur ligne dans l'aide. « Tout voir » et « Plein écran » de l'ancienne colonne n'étaient qu'un seul bouton (les quatre coins) : c'est « Tout afficher », qui garde aussi Maj + 1 et la commande « Canvas : tout voir » du menu Présentation. Le canvas n'a pas de plein écran propre. « Exporter en image » reste aussi dans la palette de commandes et le menu.
- **Rien ne disparaît sans trace.** Deux fonctions de l'ancienne colonne n'avaient aucun autre accès : les **réglages du canvas** (accrocher à la grille, aux objets, lecture seule) et **rétablir le zoom** (retour à 100 %). Elles restent comme boutons de la même barre, après « Exporter en image » et avant le séparateur de l'aide. L'utilisateur peut décider de les ranger ailleurs (commandes du menu, raccourci) ; ce serait une autre fiche.
- **Carte mentale : pas de bouton d'aide.** Elle n'a ni aide ni liste de raccourcis ; le bouton n'est montré que si la vue fournit une aide. Inventer une aide serait une autre fonction.
- **Inchangés** : le contenu de l'image exportée, les raccourcis, les gestes (pincer, molette), le comportement du zoom, du cadrage et de l'export. La barre du bas du canvas (carte texte, note, média) reste : elle ajoute des cartes, ce n'est pas un contrôle de la vue.

## Conséquences

- Les captures `doc/specs/captures/canvas/boutons.png` et `doc/specs/captures/carte-mentale/carte.png`, et la capture du canvas du `README.md`, montrent l'ancien écran : à refaire.
- L'accès au clavier de la barre est testé (une entrée de tabulation, flèches, noms des boutons) ainsi que sa présence identique dans les deux vues.

## Contrôles

Tests d'écran du composant (`view-controls.browser.test.ts`), de la carte mentale (`mind-map-view`) et du canvas (`canvas-view`, `canvas-menus`, `canvas-interaction`) ; parcours Playwright du canvas et de la carte mentale ; contrôle du catalogue de textes (six langues, aucun texte en dur de plus).
