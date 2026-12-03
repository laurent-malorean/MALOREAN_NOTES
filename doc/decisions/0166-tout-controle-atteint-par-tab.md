# 0166 — Tout contrôle de l'interface atteint par Tab

- **Date** : 2026-12-03
- **Statut** : acceptée
- **Complète** la fiche 0164 (design system en atomic design : composant bouton, contrats des composants assemblés).
- **Page** : `doc/developpement/design-system.md` § 4.1 ; règle : `doc/developpement/code.md` § 8 ; `CLAUDE.md`, « Terminé veut dire », ligne Interface.

## Contexte

WebKit, réglé comme le Mac par défaut (« Tabulation pour les éléments » éteint ; c'est aussi le réglage de la fenêtre de l'application), ne s'arrête à Tab que sur les champs de texte, les listes déroulantes, les zones éditables et les `summary`. Un bouton, un lien, une case à cocher, un bouton radio, un curseur ou un choix de couleur n'entrent dans l'ordre de Tab que s'ils portent un `tabindex` (mesuré dans WebKit, `ui/src/components/base/reachable.browser.test.ts`).

Cette cause a été corrigée une première fois le 03/12 dans le composant bouton (`tabindex="0"`). Elle revenait une 2e fois (règle « Bug corrigé » de `CLAUDE.md`) : mesure du 03/12, au relevé du code puis par un test WebKit par écran, des éléments hors d'atteinte par Tab :

- **Boutons créés hors du composant bouton** : 21 créations (`scripts/boutons-exceptions.txt`), soit 23 boutons à l'écran : 17 lignes de gabarits HTML (accueil, barre latérale dont l'entrée sert trois fois, fenêtre de recherche, colonne Claude Code, compte Claude) et 4 boutons nommés après leur création (3 micros, l'étoile des favoris).
- **Panneau rechercher et remplacer de l'éditeur** (créé par CodeMirror) : 6 boutons et 3 cases à cocher.
- **Cases à cocher** de six écrans : réglages du journal, des rapports (une par jour), de la connexion (une par espace de travail), de la saisie vocale, des serveurs MCP (une par serveur), checklist de la fenêtre d'une action du CRM (une par élément).
- **Boutons radio** : réglages de la recherche par le sens (un par modèle).
- **Curseur à crans** des Réglages (taille du texte) : son contrat le croyait atteint, parce que l'aide des tests ne traitait que les boutons comme sautés par WebKit.
- **Liens** : « Malorean.net » de la fenêtre « À propos » ; le lien d'un commentaire de la fenêtre d'une action du CRM (trouvé par la mesure) ; les liens des cartes du canvas.

## Décision

1. **Un seul mécanisme** : `reachable(élément)` (`ui/src/components/base/reachable.ts`) met l'élément dans l'ordre de Tab (`tabindex="0"`) et le rend ; un `tabindex` déjà posé est gardé, pour qu'un composant qui tient lui-même l'ordre de Tab (barre de contrôles de la vue, jours du calendrier, onglets des Réglages, boutons segmentés) ait le dernier mot.
2. **Les composants de base l'appellent à la création** : le bouton (`button.ts`) et le nouveau composant des **contrôles de choix** (`ui/src/components/base/choice-input.ts` : `checkbox`, `radioButton`, `slider`), seul point de création d'une case à cocher, d'un bouton radio et d'un curseur à crans. Les sept écrans et les contrôles des réglages y sont passés.
3. **Ailleurs, sur la ligne de création** : un bouton ou un lien créé hors des composants s'écrit `reachable(document.createElement("a"))` (« À propos », lien d'un commentaire du CRM, micros, étoile) ; une balise d'un gabarit HTML porte `tabindex="0"` (les 17 boutons des gabarits) ; le panneau de CodeMirror reçoit `reachable` sur chacun de ses boutons et de ses cases dès qu'il est ouvert (`ui/src/editor/writing/find-replace.ts`).
4. **Contrôle automatique** : `scripts/controle-tabulation.sh` (barrière ; preuves `scripts/test-controle-tabulation.sh`) refuse, dans le code de l'interface hors tests, un champ qui reçoit le type `checkbox`, `radio`, `range` ou `color` hors des contrôles de choix, un bouton ou un lien créé sans `reachable(` sur sa ligne, une balise `<button`, `<a ` ou `<input type="checkbox|radio|range|color">` d'un gabarit sans `tabindex=`. Les éléments laissés hors de l'ordre de Tab exprès sont écrits un à un, avec leur motif, dans `scripts/tabulation-exceptions.txt`, dont le nombre ne peut que baisser (comparé au point de départ de la branche, comme les exceptions des boutons). Côté tests, `outOfTabOrder(racine)` (`ui/test-support/contract.ts`) donne les éléments que WebKit sauterait ; chaque écran corrigé l'affirme vide, et `tabbable` traite désormais toute la famille, plus seulement les boutons.

## Pistes écartées

- **Allumer la tabulation de tous les éléments dans la vue web** (`WKPreferences.tabFocusesLinks`, par `with_webview`, comme l'impression) : une ligne côté Rust, mais les tests d'écran tournent dans le WebKit de Playwright au réglage par défaut, qui ne peut pas la poser : l'application et les tests ne se comporteraient plus pareil, et la règle ne serait vérifiée que par l'essai de l'application réelle, hors barrière. Elle mettrait aussi dans l'ordre de Tab ce qui ne doit pas y être (case d'une tâche dans l'éditeur, liens du contenu rendu).
- **Un observateur global** (`MutationObserver` posé une fois, qui ajoute `tabindex` à tout élément inséré) : couvre tout sans rien changer aux écrans, mais agit en différé, partout, y compris dans l'éditeur et le contenu rendu, et ne tourne pas dans les tests de composants, qui ne montent pas l'application : un composant fautif passerait ses tests.
- **Un contrôle à l'exécution dans tous les tests d'écran** (vérifier le document à la fin de chaque test) : les éléments que les tests créent eux-mêmes comme points de départ seraient refusés (25 fichiers de test), et seuls les écrans montés seraient vus. Le relevé du code voit tout le code, sans dépendre des tests ; les tests ciblés (`outOfTabOrder`) couvrent ce que le relevé ne voit pas (panneau de CodeMirror).
- **Migrer les 17 boutons des gabarits vers le composant bouton** : il faudrait refaire chaque gabarit en DOM ; ce n'est pas mécanique. `tabindex="0"` dans la balise suffit à les rendre atteignables ; la migration reste à faire quand on touche ces écrans (exceptions des boutons inchangées : 21). Les 4 boutons nommés après leur création restent aussi des exceptions des boutons : le composant exige un nom à la création.

## Conséquences

- Mesure après : aucun bouton, case à cocher, bouton radio, curseur ou lien de l'interface hors de l'ordre de Tab, sauf 8 exceptions motivées : le HTML rendu d'une note (deux formes de lien, la case grisée d'une tâche ; export, copie, message de Claude, nœud de carte mentale, corps d'une carte du canvas), deux textes cherchés pour les remplacer par « ☑ » et « ☐ » (aucun élément créé), la case d'une tâche dans l'éditeur (Tab y indente ; on coche en écrivant `x`), les deux liens d'une carte du canvas.
- **Décidé le 03/12** (fiche 0164) : les liens des cartes du canvas, parcourus depuis la carte (Entrée, puis Tab ; spécification du canvas § 11 bis), ont quitté les exceptions (6 restent). Les deux textes cherchés du texte riche en sont sortis aussi le 03/12 (fiche 0164, seconde série) : le contrôle ne compte plus un texte cherché (premier argument de `replaceAll`, `replace`, `includes`…) ; 4 restent. **Reste à décider** : les liens du contenu rendu dans la fenêtre (message de Claude, carte mentale, canvas). C'est une question de spécification (parcours des cartes et du contenu au clavier), pas une correction mécanique.
- Un contrôle créé par du code tiers échappe au relevé du code : il a son test WebKit (`outOfTabOrder`), comme le panneau de CodeMirror.
