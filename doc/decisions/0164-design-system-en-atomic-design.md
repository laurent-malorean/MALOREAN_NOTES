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

## Bilan : jeu d'icônes unique (03/12)

- **Icône** : les quatre modules d'icônes sont réunis en un seul composant de base, `ui/src/components/base/icon.ts` (383 lignes), sans changer aucun dessin ni aucun rendu : trois familles de dessins gardées (menus et listes, canvas, barre de mise en forme), chacune avec son point d'entrée (`appIcon`, `canvasIcon`, `formatIcon`), un seul dessin SVG commun, les rayons de Claude en une seule géométrie. Les 22 modules qui les employaient importent ce seul module ; la taille et le trait des icônes du canvas viennent du thème (`--canvas-icon-size`, `--canvas-icon-stroke`).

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
