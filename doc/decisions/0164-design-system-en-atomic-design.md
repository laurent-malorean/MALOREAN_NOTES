# 0164 — Design system construit selon l'atomic design

- **Date** : 2026-12-03
- **Statut** : acceptée
- **Spécification** : `doc/ontology.md` (design system, variable du thème, composant de base, composant assemblé, contrat de comportement, disposition d'écran), `doc/developpement/code.md` § 8 Interface. Complète les fiches 0127 (thème clair et sombre), 0125 (couleur par type de contenu), 0070 (champ d'étiquettes) et 0133 (barre de contrôles commune).
- **Origine** : constat du 03/12. Les variables du thème existent, mais aucune page ne décrit l'ensemble. Les composants partagés ne sont décrits nulle part comme un ensemble : `ui/src/screens/` compte 152 fichiers de code rangés à plat par fonction ; onze composants y sont déjà partagés (le menu contextuel par 15 modules, la bulle d'aide par 11, le sélecteur par 9, le champ d'étiquettes et la barre de mise en forme par 8 chacun) ; deux seulement ont une fiche ; 85 boutons sont créés directement dans le code ; les icônes vivent dans quatre modules séparés. Les défauts d'interface reviennent fonction par fonction (état oublié, bulle d'aide absente, menu qui ne se ferme pas), signe d'une cause commune.

## Décision

L'interface a un design system, construit selon l'atomic design, adapté au projet en quatre niveaux :

1. **Variables du thème** (les « atomes de valeur ») : seulement dans `ui/src/theme.css`, déjà la règle (fiche 0127). Elles s'étendent aux espacements, rayons, ombres et durées aujourd'hui écrits en dur dans les feuilles de style. La palette des 10 couleurs n'en change pas : seul l'utilisateur la modifie.
2. **Composants de base** (les atomes) : la plus petite pièce réutilisable, qui ne contient aucun autre composant. Dossier `ui/src/components/base/`.
3. **Composants assemblés** (les molécules et organismes réunis : la distinction n'apporte rien à une application de cette taille) : faits de composants de base, chacun avec son contrat de comportement vérifié par un test. Dossier `ui/src/components/assembled/`.
4. **Dispositions d'écran** (les gabarits) : l'organisation commune d'un type d'écran ; elles se décrivent dans la documentation, sans dossier de code propre. Les écrans restent dans `ui/src/screens/`, par fonction.

**Règle de réutilisation** : un écran emploie les composants existants. S'il lui en faut un nouveau, il l'ajoute au bon niveau, documenté dans la page du design system, jamais une copie locale. Un composant de base ne dépend d'aucun composant assemblé ni d'aucun écran ; un composant assemblé ne dépend d'aucun écran.

**Documentation** : une seule page, `doc/developpement/design-system.md`, qui se lit seule : chaque variable du thème (valeur claire et sombre, usage permis et interdit), chaque composant (rôle, variantes, états, clavier, nom pour lecteur d'écran, textes longs des six langues, qui l'emploie), chaque contrat de comportement et chaque disposition d'écran.

**Migration progressive** : les onze composants déjà partagés rejoignent leur dossier dans une tâche dédiée, sans changer leur comportement. Le reste (les 85 boutons créés directement, les quatre modules d'icônes) migre quand on touche l'écran concerné, jamais dans un grand remaniement d'un coup.

**Contrôles** (dans `./scripts/ci.sh`, chacun ajouté avec son test et sa ligne dans `doc/developpement/code.md`) :

- aucune couleur, taille, espacement, rayon, ombre ou durée en dur hors de `ui/src/theme.css` ;
- aucun bouton créé directement hors du composant bouton : liste d'exceptions motivées, qui ne peut que diminuer ;
- le sens des dépendances entre niveaux (base, puis assemblé, puis écran) ;
- tout composant des deux dossiers figure dans la page du design system.

## Ce qu'un composant peut importer (précisé le 03/12, au rangement des composants)

Le sens des dépendances se lit sur les imports des fichiers de code des deux dossiers ; les tests en sont exceptés (un test peut monter un écran pour vérifier l'emploi du composant).

- **Permis** : les composants de son niveau et du niveau au-dessous ; `ui/src/i18n/` (catalogue, dates, nombres) ; `ui/src/state/` (logique sans DOM) ; `ui/src/editor/` pour une constante ou un outil sans écran (la marque qui écarte un champ de la saisie vocale) ; les feuilles de style de son dossier ; `import type` depuis `ui/src/bridge/`.
- **Refusé** : `ui/src/screens/`, `ui/src/app/`, `ui/src/essai/`, l'assemblage (`main.ts`, `entry.ts`), toute valeur importée de `ui/src/bridge/` (un composant n'appelle pas Rust : l'écran lui passe les données) ; pour un composant de base, en plus, `ui/src/components/assembled/`.
- **Contrôle** : la règle ESLint `@typescript-eslint/no-restricted-imports`, par dossier (`ui/eslint.config.js`), plutôt qu'un script : elle lit les imports sur plusieurs lignes et distingue `import type`. `scripts/controle-composants.sh` vérifie que chaque fichier de code des deux dossiers est cité dans la page du design system. Preuves des deux : `scripts/test-controle-composants.sh`.
- **Rangement du 03/12** : les onze composants partagés ont rejoint leur dossier. Pour cela, quatre dépendances vers des écrans ont été retirées sans changer le comportement : les quatre modules d'icônes (`app-icons`, `canvas-icons`, `format-icons`, `claude-icon`) sont rangés parmi les composants de base (une icône en est un) ; l'élément et le bouton d'action (`h`, `actionButton`), nés dans le CRM, vont dans `components/base/element.ts` ; le nom de la commande du micro va avec les boutons de la barre de mise en forme (`state/format-bar.ts`). La réserve gauche de la bande du haut et les bords des panneaux, qui ne servent qu'à la fenêtre principale, n'emploient aucun écran : ils sont des composants assemblés.

## Bilan : composant bouton et jeu d'icônes unique (03/12)

- **Bouton** : un seul composant de base, `ui/src/components/base/button.ts`, deux formes (`textButton`, `iconButton`) et la forme courte du CRM (`actionButton`), cinq variantes qui reprennent les classes du thème déjà en place (`tool`, `link`, `primary`, `danger`, `icon`), sans en inventer : aucun bouton migré ne change d'apparence ni de comportement, à l'état grisé près (opacité commune `--button-disabled-opacity`, qui manquait aux variantes). Le type `submit` existe parce que les fenêtres « dialog » (confirmation, demande d'un nom, historique, proposition, réglages, « À propos ») se ferment par leur bouton. Un bouton-icône exige son nom à la compilation et le refuse vide à l'exécution ; `h` refuse la balise `button` à la compilation.
- **Migration** : 83 boutons créés directement avant (dont 17 dans des gabarits HTML), 21 après, tous listés avec leur motif dans `scripts/boutons-exceptions.txt` : 4 boutons dont le nom est posé après leur création par l'application (trois micros de la saisie vocale, l'étoile des favoris), 17 boutons écrits dans des gabarits HTML (barre latérale, accueil, fenêtre de recherche, colonne Claude Code, compte Claude), qu'on ne migre qu'en refaisant le gabarit. Les tests existants sont restés verts sans changement.
- **Contrôle** : `scripts/controle-boutons.sh` dans la barrière, plutôt qu'une règle ESLint : il voit aussi les balises `<button` des gabarits et compte les exceptions. Le plafond des exceptions vient de Git (le fichier au point de départ de la branche, `git merge-base HEAD main`) plutôt que d'un nombre écrit dans le fichier, qu'on pourrait relever dans le même commit que la nouvelle exception. Preuves : `scripts/test-controle-boutons.sh`.
- **Icône** : les quatre modules d'icônes sont réunis en un seul composant de base, `ui/src/components/base/icon.ts` (383 lignes), sans changer aucun dessin ni aucun rendu : trois familles de dessins gardées (menus et listes, canvas, barre de mise en forme), chacune avec son point d'entrée (`appIcon`, `canvasIcon`, `formatIcon`), un seul dessin SVG commun, les rayons de Claude en une seule géométrie. Les 22 modules qui les employaient importent ce seul module ; la taille et le trait des icônes du canvas viennent du thème (`--canvas-icon-size`, `--canvas-icon-stroke`).

## Bilan : contrats de comportement des composants assemblés (03/12)

- **Dix contrats**, un par composant assemblé (`ui/src/components/assembled/<composant>.contract.browser.test.ts`, joués dans WebKit) : cinq composants qui ouvrent une surface (menu contextuel, sélecteur, confirmation, sélecteur de date, propositions du champ d'étiquettes : ouverture, fermeture par Échap et clic dehors sans effet, focus rendu, clavier, rôles et noms, couche des menus au-dessus d'une fenêtre) et cinq sans surface (barre de mise en forme, barre de contrôles de la vue, réserve gauche, contrôles des réglages, bords des panneaux : atteints au clavier, nommés, bulle d'aide, grisé inactif). Le détail de chacun : `doc/developpement/design-system.md` § 4.2. Aides communes : `ui/test-support/contract.ts`, code de test seulement.
- **Seuls les attendus écrits** (spécification, fiche, `CLAUDE.md`) entrent dans un contrat ; les cas que rien ne tranche restent à décider par l'utilisateur, sans test désactivé.
- **Défaut trouvé, cause commune traitée une fois** : WebKit ne tabule que sur les champs de texte et les listes déroulantes, sauf `tabindex` posé (réglage « Tabulation pour les éléments », éteint par défaut dans la fenêtre de l'application). Aucun bouton n'était donc atteint par Tab : la confirmation, les barres, le champ d'étiquettes, le calendrier, et tous les écrans. Le composant bouton pose maintenant `tabindex="0"` ; un composant qui tient lui-même l'ordre de Tab (barre de contrôles de la vue, jours du calendrier, onglets des Réglages) le retire comme avant. Les boutons segmentés des Réglages, boutons radio, avaient la même cause : le choix en vigueur porte l'entrée de Tab.
- **Reste de la même cause, hors des composants assemblés** : les cases à cocher et boutons radio créés par sept écrans (réglages du journal, des rapports, de la connexion, de la saisie vocale, de la recherche par le sens, des serveurs MCP ; checklist de la fenêtre d'une action du CRM) et les 21 boutons créés hors du composant bouton ne sont toujours pas atteints par Tab ; à traiter avec le futur composant de base « case à cocher » et la migration des exceptions.
- **Réponse tardive** : aucun composant assemblé n'attend de réponse de Rust ni de promesse de l'écran ; le contrat s'ajoutera au premier qui en attendra une.
- **Contrôle** : `scripts/controle-composants.sh` refuse un composant assemblé sans son contrat ; preuves dans `scripts/test-controle-composants.sh`.

## Cas tranchés (validés par l'utilisateur le 03/12)

Chaque cas suit le comportement habituel d'un logiciel Mac ou le modèle d'accessibilité du web (WAI-ARIA) ; il entre dans le contrat du composant.

- **Titres au-dessus de l'échelle** : le titre d'un agenda (24 points, 28 dans son champ) et celui d'une fiche du CRM (24 points) passent à la plus grande taille de l'échelle, 20 points ; les trois exceptions disparaissent.
- **Tab dans le menu contextuel** : ferme le menu sans rien choisir, comme Échap ; le focus revient à l'élément qui l'a ouvert.
- **Nom du menu contextuel pour un lecteur d'écran** : « Actions de » suivi du nom de l'élément visé (une note, une carte…), tiré du catalogue des textes ; « Actions » seul quand l'élément n'a pas de nom.
- **Clic à côté de la confirmation** : vaut « Annuler » ; rien n'est fait.
- **Confirmation demandée alors qu'une autre est ouverte** : la première reste à l'écran et garde sa réponse ; la seconde répond aussitôt « annulé », sans rien afficher.
- **Largeur des panneaux au clavier** : le bord d'un panneau est atteint par Tab ; les flèches gauche et droite changent la largeur de 16 pixels, Début et Fin la mettent à son minimum et à son maximum ; il annonce sa largeur au lecteur d'écran (séparateur réglable).
- **Cartes du canvas au clavier** : Tab entre dans le canvas une seule fois, sur la carte choisie (ou la première) ; les flèches vont à la carte la plus proche dans leur direction ; Entrée entre dans la carte, où Tab parcourt ses liens ; Échap revient à la carte. Les liens des cartes quittent les exceptions de l'ordre de Tab.
- **Échelle des espacements** (marges, retraits, écarts) : 2, 4, 8, 12, 16, 24 et 32 pixels, variables `--space-…` du thème ; une valeur en dur se ramène à la plus proche (relevé du 03/12 : 0,5 rem, soit 8 pixels, la plus employée) ; le contrôle des échelles du thème les ajoute.
- **Boutons créés hors du composant** : les 21 exceptions sont rationalisées d'un coup (les 4 nommés après leur création et les 17 des gabarits HTML passent par le composant bouton ou un gabarit qui l'emploie) ; la liste d'exceptions finit vide, sauf cas motivé.
- **Catalogue vivant** : un écran caché de l'application d'essai, ouvert par une commande de développement, montre chaque composant de base et assemblé dans tous ses états (repos, survol, focus clavier, grisé, erreur, vide), en thème clair et sombre ; les captures de la page du design system en sont tirées.

## Bilan : suite des cas tranchés (03/12)

- **Titres** : le titre d'un agenda 12 (24 points, 28 dans son champ) et celui d'une fiche du CRM (24 points) prennent `--ui-heading-size` (20 points) ; les exceptions du contrôle des échelles passent de 3 à 0 (`ui/src/screens/heading-sizes.browser.test.ts`).
- **Boutons hors du composant** : 21 exceptions avant, 0 après. Les 17 boutons des gabarits HTML (barre latérale, accueil, liste des notes, fenêtre de recherche, colonne Claude Code, compte Claude) sont faits par le composant et posés à leur emplacement (`buttonSlot`, `placeButtons` du composant bouton) ; les 3 micros par `microphoneButton` (barre de mise en forme) et l'étoile par `favoriteStarButton`, qui leur donnent leur nom dès la création. Apparence et comportement inchangés : les tests existants sont restés verts.
- **Échelle des espacements** : `--space-2xs` 2px, `--space-xs` 4px, `--space-s` 8px, `--space-m` 12px, `--space-l` 16px, `--space-xl` 24px, `--space-2xl` 32px (les anciens `--space-1` à `--space-6` renommés : un seul nom par valeur). 264 déclarations d'espacement en dur avant (366 longueurs, 38 valeurs), 0 après : chaque longueur à la plus proche (le détail : `doc/developpement/design-system.md` § 3) ; `scripts/controle-echelles-du-theme.sh` refuse désormais une marge, un retrait ou un écart en `px` ou `rem`. Tous les tests d'écran sont restés verts sans changement.
- **Cartes du canvas au clavier** (`ui/src/screens/canvas-keyboard.ts`, spécification `doc/specs/canvas-comportement.md` § 11 bis) : une seule carte dans l'ordre de Tab (la choisie, sinon la dernière atteinte, sinon la première), flèches vers la carte la plus proche dans leur direction, Entrée entre dans la carte (Tab et Maj + Tab parcourent ses liens en boucle), Échap revient à la carte ; une carte atteinte devient la carte choisie. Exceptions de l'ordre de Tab : 8 avant, 6 après (les deux liens des cartes de note et de page web). Les raccourcis du canvas ont rejoint le même module pour garder `canvas-view.ts` sous 600 lignes.
- **Catalogue vivant** (`ui/src/essai/catalog.ts`, `doc/developpement/design-system.md` § 6) : écran caché de l'application d'essai, ouvert par Cmd + Option + Maj + K ; 6 sections, 28 lignes (chaque composant de base et assemblé, et leurs variantes), chacune dans ses états (repos, survol, focus clavier, grisé, erreur, vide, coché) ; survol et focus forcés par recopie des règles `:hover` et `:focus` sous une classe ; thème clair et sombre. Deux captures de 1 400 pixels de large tirées sans intervention par son test et rangées dans `doc/developpement/captures/design-system/`. Le catalogue a montré un défaut corrigé dans le même travail : le bord d'un panneau atteint au clavier ne se voyait pas (style `:focus-visible` ajouté, le même qu'au survol).
- **Contrats tranchés** ajoutés aux contrats des composants : Tab ferme le menu contextuel (focus rendu à l'ouvreur) ; le menu se nomme « Actions de <nom> » (liste des notes, onglet, résultat de recherche, dossier, nœud de carte mentale) ou « Actions » ; un clic à côté de la confirmation vaut « Annuler » ; une confirmation demandée pendant qu'une autre est ouverte répond aussitôt « annulé » ; le bord d'un panneau est un séparateur réglable au clavier (Tab, flèches ±16 pixels, Début et Fin, largeur annoncée). Trois textes nouveaux dans les six langues (`menus-actions`, `menus-actions-de`, `fenetre-largeur-valeur`) ; « Actions » du menu et celui du CRM gardés distincts (exception motivée des doublons du catalogue).

## Cas tranchés, seconde série (validés par l'utilisateur le 03/12, après le catalogue vivant)

- **Survol des boutons** : les boutons d'outil, principal et danger changent au survol, comme le bouton lien ; le fond s'assombrit légèrement en thème clair et s'éclaircit en thème sombre, par des variables du thème (jamais une couleur de la palette) ; le grisé ne réagit pas.
- **Focus clavier** : un seul anneau de focus pour tous les composants, à la couleur d'accent du thème, montré seulement quand on arrive au clavier (`:focus-visible`), lisible sur les deux thèmes ; il remplace l'anneau par défaut de WebKit.
- **Liste « Après avoir lu une page web… » des Réglages** : aucun choix coupé à 900×600, 1100×700 et 1500×900 dans les six langues ; la liste prend la largeur de son plus long choix ou passe sous son libellé.
- **Vue du canvas et clavier** : une carte atteinte au clavier est amenée dans la vue par le plus petit déplacement, sans changer le zoom ; rien ne bouge si elle est déjà visible.
- **Exceptions de l'ordre de Tab** : restent, motivées, le contenu rendu d'une note (liens, adresses, case grisée) et la case d'une tâche dans l'éditeur ; les deux lignes du texte riche, qui ne créent aucun élément, sortent de la liste : le contrôle ne les compte plus.

## Bilan : seconde série de cas tranchés (03/12)

- **Survol des boutons** : les variantes outil, principale et danger n'avaient aucun survol (seuls le lien et le bouton-icône en avaient un). Cinq variables du thème (`--button-hover-shade`, noire en clair et blanche en sombre, `--button-hover-amount` 8 %, et un fond de survol par variante, dérivé de l'accent, du danger ou transparent) ; règles dans `ui/src/components/base/button.css`, sans effet sur un bouton grisé. Mesuré dans WebKit (`button.browser.test.ts`) : le fond s'assombrit en clair, s'éclaircit en sombre, le libellé garde un contraste d’au moins 4,5 (calcul WCAG du bouton danger en sombre, libellé blanc : 5,44 au repos, 4,78 au survol à 8 %, 4,47 à 12 %, d’où 8 %). Le catalogue vivant le montre (ligne « survol » de chaque variante, clair et sombre, captures refaites).
- **Anneau de focus clavier** : avant, la plupart des composants montraient l'anneau de WebKit, et neuf règles posaient chacune leur propre contour (accent plein, accent à 40 % ou 60 %, couleur du texte, ombre intérieure). Après : une seule règle `:focus-visible` dans `ui/src/style.css`, quatre variables du thème (`--focus-ring-color` = accent, largeur 2px, décalage 2px, décalage en dedans) ; sept règles alignées sur ces variables, le contour à 40 % du champ de recherche retiré, l'anneau de WebKit du catalogue retiré. Deux exceptions gardées parce qu'une spécification les écrit : contour orange de « Clore » et rouge de la corbeille (agenda 12, § 4.2). Mesuré dans WebKit : 9 sortes de contrôles atteints par Tab montrent l'anneau d'accent dans les deux thèmes, contraste de l'accent d'au moins 3 sur les trois fonds ; rien au clic. Contrôle : `ui/src/components/base/focus-ring-rules.browser.test.ts`, relevé de toutes les feuilles de style (joué par la barrière avec les tests).

## Échelles retenues (validées par l'utilisateur le 03/12)

Les valeurs écrites en dur se ramènent à des échelles nommées dans le thème ; le léger changement d'apparence (un ou deux pixels, une graisse) est accepté. Valeurs et répartition : `doc/developpement/design-system.md` § 2.3 bis.

- **Rayons** : petit 4px, moyen 8px, grand 12px, pilule.
- **Tailles de texte de l'interface** : 11, 12, 13, 15, 17 et 20 pixels.
- **Graisses** : normale 400, appuyée 600.
- **Superpositions** : contenu, éléments flottants, barres, fenêtres, menus, messages, bulle d'aide. Deux écarts avec la proposition validée, imposés par le relevé des 22 superpositions : les menus passent au-dessus des fenêtres (un menu s'ouvre aussi dans une fenêtre, comme le sélecteur de date de la fenêtre d'une action du CRM), et les messages forment une septième couche, sous la bulle d'aide.



- **Les cinq niveaux de l'atomic design d'origine** (atomes, molécules, organismes, gabarits, pages) : la frontière entre molécule et organisme se discute à chaque composant sans rien éviter ; les pages sont les écrans eux-mêmes.
- **Une bibliothèque de composants extérieure** : elle ajouterait une dépendance et un style étranger au thème, alors que les composants existent déjà dans le code.
- **Tout migrer d'un coup** : risque de régressions sur des écrans que personne ne regarde, pour un gain qui ne se voit qu'au prochain changement de l'écran.
- **Le mot « jeton »** pour une variable du thème : déjà pris par Claude Code (l'unité de texte du modèle). **« Modèle d'écran »** : « modèle » désigne déjà une note de départ.
