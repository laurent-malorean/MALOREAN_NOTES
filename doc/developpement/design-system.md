# Design system

Ce qui fixe l'apparence et le comportement communs de l'interface. Décision : fiche 0164 (atomic design adapté en quatre niveaux) ; vocabulaire : `doc/ontology.md`. La page se lit seule ; elle se met à jour dans le même commit que tout changement d'une variable du thème ou d'un composant.

**État au 03/12** : complet pour les quatre niveaux : variables et échelles du thème (§ 2), valeurs encore écrites en dur et leur contrôle (§ 3), composants de base et assemblés avec leurs contrats (§ 4), dispositions d'écran (§ 5). Échelle des espacements ajoutée le 03/12 (§ 2.3). Catalogue vivant et ses captures ajoutés le 03/12 (§ 6).

## 1. Les quatre niveaux

1. **Variables du thème** : toutes dans `ui/src/theme.css`, seul fichier où s'écrivent une couleur, une police, une taille, un espacement, un rayon, une ombre ou une durée (fiche 0127).
2. **Composants de base** (`ui/src/components/base/`) : la plus petite pièce réutilisable, sans autre composant à l'intérieur (bouton, bouton-icône, champ de texte, case à cocher, interrupteur, liste déroulante, pastille, icône, bulle d'aide).
3. **Composants assemblés** (`ui/src/components/assembled/`) : faits de composants de base, chacun avec un contrat de comportement vérifié par un test.
4. **Dispositions d'écran** : l'organisation commune d'un type d'écran, décrite ici, sans dossier de code. Les écrans restent dans `ui/src/screens/`.

Sens des dépendances : un écran emploie des composants assemblés et de base ; un composant assemblé emploie des composants de base ; un composant de base n'emploie que les variables du thème et d'autres composants de base.

Ce qu'un composant peut importer (fiche 0164), tests des composants assemblés exceptés (un test peut monter un écran pour vérifier l'emploi du composant ; aucun test de composant de base n'a eu besoin de cette exception, elle n'y est donc pas écrite) :

- **Permis** : les composants de son niveau et ceux du niveau au-dessous (un composant assemblé emploie un composant de base), `ui/src/i18n/` (textes du catalogue, dates, nombres), `ui/src/state/` (logique sans DOM : listes de boutons, calculs), `ui/src/editor/` pour une constante ou un outil sans écran (la marque qui écarte un champ de la saisie vocale), les feuilles de style de son dossier, et `import type` depuis `ui/src/bridge/` (un type généré depuis Rust).
- **Refusé** : un écran (`ui/src/screens/`), un module de l'application (`ui/src/app/`), le code d'essai (`ui/src/essai/`), l'assemblage (`main.ts`, `entry.ts`), un appel à Rust (un import qui n'est pas `import type` depuis `ui/src/bridge/`) ; pour un composant de base, en plus, un composant assemblé. Un composant reçoit ce qu'il lui faut en paramètre : c'est l'écran qui appelle Rust et lui passe les données.

*Vérifié par* : ESLint dans la barrière (`ui/eslint.config.js`, règle `@typescript-eslint/no-restricted-imports` par dossier), et `scripts/controle-composants.sh` (chaque fichier de code de `ui/src/components/`, tests exceptés, est cité ici par son chemin) ; leurs preuves : `scripts/test-controle-composants.sh`.

## 2. Variables du thème

`ui/src/theme.css` compte 253 variables au 03/12 (relevé des noms après l'ajout des variables du survol des boutons et de l'anneau de focus) : 62 dans le bloc des couleurs claires (qui sert aussi à la feuille d'impression), dont 36 redéfinies pour le thème sombre, et 191 communes aux deux thèmes (polices, tailles, espacements, dimensions). Les réglages d'affichage ne font que poser des attributs sur l'interface (`data-font`, `data-text-size`, `data-text-width`, `data-appearance`), que le thème traduit en variables.

### 2.1 Couleurs

Règles d'usage :

- Le texte posé sur l'accent, le danger ou l'avertissement prend sa couleur « sur » (`--on-accent`, `--on-danger`, `--on-warning`), jamais `--text`.
- **Un bouton d'action dangereuse prend `--danger` et `--on-danger`, jamais une couleur de la palette** : une couleur de la palette n'assure pas un libellé lisible dans les deux thèmes.
- **La palette des 10 couleurs** colore le contenu (étiquettes, carte mentale, canvas, CRM, icônes de type) ; elle a la même valeur dans les deux thèmes ; **seul l'utilisateur décide d'en changer une valeur ou d'en ajouter une**. Besoin d'une autre teinte : le demander, ne pas toucher à la palette.
- Une couleur propre à un composant se dérive des couleurs du thème (`color-mix`) plutôt que d'ajouter une valeur : elle suit alors le thème sans redéfinition sombre.
- Deux couleurs restent volontairement hors thème : la page d'un PDF, blanche dans les deux thèmes (`--pdf-page-background`), et la bulle d'aide, inversée (fond `--text`, texte `--bg`, fiche 0136).

#### Fonds et surfaces

| Variable | Clair | Sombre |
|---|---|---|
| `--bg` | `#fbfaf7` | `#1c1c1e` |
| `--side-panel` | `#f2f0eb` | `#242426` |
| `--selected` | `#e4e1d9` | `#34343a` |
| `--border` | `#e2dfd7` | `#333336` |
| `--code-block-background` | `#f2f0eb` | `#242426` |
| `--shadow` | `#00000026` | `#00000080` |
| `--search-backdrop` | `#00000059` | `#000000b3` |

#### Textes

| Variable | Clair | Sombre |
|---|---|---|
| `--text` | `#1f1f1f` | `#e8e6e1` |
| `--muted` | `#6b6b6b` | `#9a9890` |
| `--marker` | `#b3b0a8` | `#5f5d58` |
| `--tag-text` | `#7a6f5a` | `#b3ab98` |
| `--tag-background` | `#ebe7dd` | `#313134` |
| `--code` | `#9a3b26` | `#e39a7f` |

#### Accent

| Variable | Clair | Sombre |
|---|---|---|
| `--accent` | `#2f6fdf` | `#6fa0ff` |
| `--on-accent` | `#ffffff` | `#0b1b3a` |
| `--folder-icon-color` | `var(--accent)` | `var(--accent)` |

#### États

| Variable | Clair | Sombre |
|---|---|---|
| `--danger` | `#c0392b` | `#c0392b` |
| `--on-danger` | `#ffffff` | `#ffffff` |
| `--warning` | `#b35c00` | `#f6b26b` |
| `--on-warning` | `#ffffff` | `#1c1c1e` |
| `--success` | `#2e7d32` | `#66bb6a` |
| `--info` | `#1565c0` | `#64b5f6` |

#### Surlignage et différences

| Variable | Clair | Sombre |
|---|---|---|
| `--highlight` | `#fbe38a` | `#6b5a1e` |
| `--highlight-current` | `#f5b83d` | `#a6781c` |
| `--difference-added-background` | `#dcf0d8` | `#23402a` |
| `--difference-removed-background` | `#f6dcd8` | `#4a2726` |

#### Coloration du code

| Variable | Clair | Sombre |
|---|---|---|
| `--syntax-plain` | `#1f1f1f` | `#e8e6e1` |
| `--syntax-keyword` | `#8a3ab9` | `#c792ea` |
| `--syntax-string` | `#2e7d32` | `#a5d6a7` |
| `--syntax-comment` | `#8a8780` | `#7d7b75` |
| `--syntax-number` | `#b35c00` | `#f6b26b` |
| `--syntax-function` | `#1f5fbf` | `#82aaff` |
| `--syntax-type` | `#00796b` | `#80cbc4` |
| `--syntax-property` | `#5c4d9a` | `#b4a7f0` |
| `--syntax-tag` | `#b0306a` | `#f48fb1` |

#### Palette des 10 couleurs (même valeur dans les deux thèmes)

| Variable | Clair | Sombre |
|---|---|---|
| `--palette-rouge` | `#dc2626` | `= clair` |
| `--palette-orange` | `#f97316` | `= clair` |
| `--palette-jaune` | `#e3c400` | `= clair` |
| `--palette-vert` | `#22a447` | `= clair` |
| `--palette-turquoise` | `#14b8b0` | `= clair` |
| `--palette-bleu` | `#2563eb` | `= clair` |
| `--palette-violet` | `#9333ea` | `= clair` |
| `--palette-rose` | `#ec6aa8` | `= clair` |
| `--palette-marron` | `#92643a` | `= clair` |
| `--palette-ardoise` | `#64748b` | `= clair` |

#### Couleurs dérivées (calculées à partir des autres, suivent le thème)

| Variable | Clair | Sombre |
|---|---|---|
| `--entry-bar` | `color-mix(in srgb, var(--accent) 55%, var(--bg))` | `= clair` |
| `--entry-number-border` | `color-mix(in srgb, var(--muted) 70%, var(--bg))` | `= clair` |
| `--entry-flash` | `color-mix(in srgb, var(--accent) 28%, transparent)` | `= clair` |
| `--block-dragged-veil` | `color-mix(in srgb, var(--bg) 65%, transparent)` | `= clair` |

#### Survol des boutons (fiche 0164, seconde série de cas tranchés)

| Variable | Clair | Sombre |
|---|---|---|
| `--button-hover-shade` | `#000000` (le fond s'assombrit) | `#ffffff` (le fond s'éclaircit) |
| `--button-hover-amount` | `8%` | `= clair` |
| `--button-hover-tool-background` | `color-mix(in srgb, var(--button-hover-shade) var(--button-hover-amount), transparent)` | `= clair` |
| `--button-hover-primary-background` | `color-mix(in srgb, var(--accent), var(--button-hover-shade) var(--button-hover-amount))` | `= clair` |
| `--button-hover-danger-background` | `color-mix(in srgb, var(--danger), var(--button-hover-shade) var(--button-hover-amount))` | `= clair` |

Usage : seulement le survol des variantes `tool`, `primary` et `danger` du composant bouton (`components/base/button.css`) ; jamais une couleur de la palette. La proportion de 8 % garde le libellé du bouton danger lisible en thème sombre (contraste d'au moins 4,5, vérifié par `button.browser.test.ts`) ; 12 % le faisait tomber à 4,47 (calcul WCAG).

### 2.2 Polices

- `--serif` (texte des notes par défaut), `--sans` (interface), `--mono` (code) ; `--text-font` suit le réglage « Police » (serif, sans, mono).

### 2.3 Échelle des espacements et contrôles (fiches 0084 et 0164)

Toute marge, tout retrait et tout écart des feuilles de style prend une valeur de l'échelle (validée par l'utilisateur le 03/12), nommée du plus petit au plus grand ; la barrière refuse une longueur écrite en dur (§ 3) :

- `--space-2xs` 2px, `--space-xs` 4px, `--space-s` 8px, `--space-m` 12px, `--space-l` 16px, `--space-xl` 24px, `--space-2xl` 32px (une grille de 4 points au-dessus de 2).
- Un espacement plus grand ou négatif se compose de l'échelle : `calc(2 * var(--space-xl))` (48px, haut et bas du texte d'une note), `calc(-1 * var(--space-s))` ; une progression aussi (retraits du plan : `--space-m`, puis 2 et 3 fois). Restent permis `0`, `auto` et les valeurs relatives au texte ou au conteneur (`em`, `%`).
- Les anciens noms `--space-1` à `--space-6` (4 à 32 pixels) sont devenus `--space-xs` à `--space-2xl` le 03/12 : un seul nom par valeur.
- `--control-height` 36px (hauteur d'un champ ou d'un bouton de fenêtre), `--control-radius` 8px, `--target-size` 32px (cible de clic minimale).
- Interligne de l'interface : `--ui-line-height` 1.5.

### 2.3 bis Échelles de l'interface (validées le 03/12)

Toute valeur de ces familles prend une valeur de ces échelles : les feuilles de style y ont été ramenées le 03/12 (6px à 8px, 700 à 600… : léger changement d'apparence accepté), et la barrière refuse désormais un nombre écrit en dur (§ 3). Une valeur à égale distance de deux crans va au plus petit (14px à 13px, 16px à 15px).

- **Rayons des coins** : `--radius-small` 4px, `--radius-medium` 8px (celui des contrôles, `--control-radius`), `--radius-large` 12px, `--radius-pill` 999px (forme de pilule). Les 6px actuels passent à 8px, les 10px à 12px, les 2px et 1px à 4px.
- **Tailles de texte de l'interface** : `--ui-detail-size` 11px (détail), `--ui-small-size` 12px (petit), `--ui-label-size` 13px (libellé), `--ui-text-size` 15px (texte de l'interface), `--ui-title-size` 17px (titre de fenêtre), `--ui-heading-size` 20px (grand titre). Chaque valeur actuelle va à la taille la plus proche. Le texte des notes n'en dépend pas (§ 2.4).
- **Graisses** : `--weight-normal` 400 et `--weight-strong` 600 ; les 700 et 500 actuels passent à 600.
- **Superpositions**, de bas en haut (une fenêtre native `dialog`, comme le sélecteur ou la confirmation, passe au-dessus de tout, hors échelle) :
  1. `--layer-content` 1 : ce qui dépasse à peine du contenu (outils et marque de dépôt des blocs de l'éditeur, bords des panneaux, titre collant d'un groupe des serveurs MCP) ;
  2. `--layer-floating` 2 : ce qui flotte sur une vue (barre de contrôles de la vue) ;
  3. `--layer-bars` 10 : les barres (bande du haut) ;
  4. `--layer-windows` 500 : les fenêtres de l'application qui ne sont pas natives (fenêtre de recherche, fenêtre d'une action du CRM). Le fond assombri de la recherche reste juste sous la bande du haut (`calc(var(--layer-bars) - 1)`) : le champ de recherche de la bande reste net et utilisable pendant que la fenêtre est ouverte (spécification de la recherche en fenêtre) ;
  5. `--layer-menus` 600 : tout ce qui s'ouvre sur un clic et se ferme ensuite (menu contextuel, menu des liens, menu du compte Claude, menu des réglages de Claude, liste des pays de l'agenda 12, calendrier du sélecteur de date, choix de la période, propositions du champ d'étiquettes) ; au-dessus des fenêtres, puisqu'un menu s'ouvre aussi dans une fenêtre ;
  6. `--layer-messages` 1000 : les messages en haut à droite et l'image d'une fiche glissée du CRM ;
  7. `--layer-tooltip` 2000 : la bulle d'aide, toujours au-dessus.

  Une septième couche (messages) s'ajoute aux six prévues : le relevé l'a montrée nécessaire.

### 2.4 Lecture

- Taille du texte des notes : `--text-size-small` 16px, `--text-size-medium` 18px (par défaut), `--text-size-large` 21px, `--text-size-larger` 24px ; `--text-size` suit le réglage.
- Largeur du texte : `--text-width-narrow` 34rem, `--text-width-medium` 42rem (par défaut), `--text-width-wide` 54rem, `--text-width-wider` 70rem ; `--text-width` suit le réglage.
- Interligne `--line-height` 1.65 ; titres `--heading1-size` 1.8em, `--heading2-size` 1.45em, `--heading3-size` 1.2em.

### 2.5 Variables propres à un composant ou à un écran

Les autres variables communes portent le nom de ce qu'il règle : `--claude-*` (16, colonne Claude Code), `--codex-column-width` (1, colonne Codex), `--canvas-icon-*` (2, icônes du canvas), `--button-disabled-opacity` (1, bouton grisé), `--focus-ring-*` (4, anneau de focus clavier : `--focus-ring-color` = `var(--accent)`, `--focus-ring-width` 2px, `--focus-ring-offset` 2px, `--focus-ring-inset` = moins la largeur, pour un contour dessiné en dedans d'un conteneur qui coupe ce qui dépasse), `--format-*` (9, barre de mise en forme), `--tooltip-*` (8, bulle d'aide), `--new-content-*` (7, menu de création), `--voice-*` (7, saisie vocale), `--pdf-*` (7, lecteur de PDF), `--folders-*` et `--folder-*` (8, arbre des dossiers), `--height-*` (3, poignée de hauteur), `--side-*` (6, panneaux latéraux), `--context-menu-*` (5), `--tag-*` et `--tags-*` (7), `--workspace-*` (5), `--window-*` (5, bande du haut), `--search-*` (4), `--history-*` (4), `--mind-map-*` (4), et quelques autres (fenêtre « À propos », proposition, plan, liens entrants, onglets). S'y ajoutent, dans le bloc des couleurs, 8 variables `--entry-*` de mesure de l'entrée de cahier de recherche, et 7 variables `--in-out-*` de l'écran de l'IN/OUT (`--in-out-in` = bleu de la palette, `--in-out-out` = orange de la palette, leurs teintes de fond `--in-out-in-tint` et `--in-out-out-tint` à 22 % sur le fond, `--in-out-future-month` pour un mois futur grisé, `--in-out-chart-grid` pour la grille des graphiques, `--in-out-chart-height` 190px, hauteur des deux graphiques). Et 23 variables `--inbox-*` de l'écran de l'Inbox (spécification `doc/specs/inbox.md` § 9) : fonds de la carte d'un élément, de son survol et de sa vignette, du cadre de dépôt (teinte d'accent à 10 %) et de la pastille du compteur (gris à 12 %, un stock à traiter, pas une alerte) ; la vue en grand sur fond noir dans les deux thèmes (`--inbox-full-view-*`, 4) ; `--inbox-list-width` 860px, la vignette 112 × 76 px, le champ « Écrire » de 48px à 40vh, et les tailles d'icônes de l'écran ; la marque d'un élément coupé (`--inbox-cut` = `var(--accent)` pour sa bordure en tirets, `--inbox-cut-border-width` 1.5px, `--inbox-cut-opacity` 0.75 pour la carte pâlie, fiche 0187). Aucune couleur de la palette.

Règle : une variable propre se construit, quand c'est possible, à partir de l'échelle (`var(--space-m)`, `var(--radius-medium)`, `var(--ui-label-size)`) ou d'une couleur du thème, plutôt que d'une nouvelle valeur. Les rayons et les tailles de texte des variables propres sont pris dans les échelles depuis le 03/12 (24 variables ramenées, par exemple `--tooltip-radius` ou `--side-row-text-size`) ; restent en valeurs propres les tailles des titres de la carte mentale (`--mind-map-title-size-*`, 19,2 à 10,24 points, fixées par sa spécification), les tailles d'icônes et de boutons, et les espacements des variables propres du thème (`0.3rem`), à ramener sur l'échelle quand on touche le composant (le contrôle ne lit que les feuilles de style hors du thème).

### 2.6 Variables de la fonction annotations

Proposées par le plan d'interface (`doc/changes/annotations/ui-plan.md`, §§ 3.1, 8.2) ; aucune valeur de la palette des 10 couleurs n'est ajoutée ni changée. Les couleurs sont des `color-mix` de variables existantes, donc elles suivent le thème clair et le thème sombre sans redéfinition. Valeurs validé par l'utilisateur le 08/12/2026 sur la maquette `doc/changes/annotations/maquette.html`.

- `--annotation-passage-background` : `color-mix(in srgb, var(--highlight) 35%, transparent)` (fond d'un passage annoté au repos).
- `--annotation-passage-hover-background` : 45 % de `--highlight` (survol du passage).
- `--annotation-passage-current-background` : `color-mix(in srgb, var(--highlight-current) 40%, transparent)` (mise en évidence après un clic sur une carte).
- `--annotation-passage-mark` : `var(--warning)`, trait sous le passage.
- `--annotation-mark-thickness` : 2px (épaisseur du trait).
- `--annotation-card-hover-background` : `color-mix(in srgb, var(--selected) 45%, var(--bg))` (survol d'une carte).
- `--annotation-card-active-background` : `color-mix(in srgb, var(--accent) 8%, var(--bg))` (carte en modification ou au passage du curseur).
- `--annotation-flash-duration` : alias de `--entry-flash-duration` (2,4 s).
- `--annotation-icon-size` : 16px (icône de suppression, cible de 32 × 32 px).
- `--annotations-panel-min-width` : 220px ; `--annotations-panel-share` : 30 % ; `--annotations-panel-max-width` : 340px (largeur du panneau à côté du texte).
- `--annotations-band-max-height` : 40 % (hauteur maximale du panneau sous le texte).
- `--annotation-input-max-lines` : 8 (la zone de texte d'une carte en modification grandit jusqu'à 8 lignes, puis défile ; 10/12/2026).
- `--annotation-count-size` : 14px (hauteur et largeur minimale de la pastille du bouton des annotations de l'en-tête de la colonne ; 10/12/2026).

Le seuil de 36 rem de la disposition à deux zones est une constante de `ui/src/screens/note-zones.ts` (`SIDE_BY_SIDE_FROM_REM`), pas une variable du thème (§ 5.6).

Déjà dans `ui/src/theme.css` (09/12/2026, affichage du passage dans le texte) : `--annotation-passage-background`, `--annotation-passage-hover-background`, `--annotation-passage-current-background`, `--annotation-passage-mark` et `--annotation-mark-thickness`, des mélanges de `--highlight`, `--highlight-current` et `--warning` qui suivent le thème clair et le thème sombre sans redéfinition (testés dans les deux thèmes) ; le style du passage (classe `cm-annotation-passage`) est dans `ui/src/editor/annotations/annotation-passage.css`. Depuis les gestes de l'éditeur (09/12/2026) : `--annotation-flash-duration` (alias de `--entry-flash-duration`) et, dans le même fichier, l'annotation en attente (`cm-annotation-pending` : fond `--annotation-passage-current-background`, sans trait) et le passage montré (`cm-annotation-flash` : animation `annotation-flash` du fond de la mise en évidence au fond du passage ; avec « réduire les animations », `steps(1, end)`, sans fondu). Les variables de la carte (`--annotation-card-*`, `--annotation-icon-size`) et du panneau (`--annotations-panel-*`, `--annotations-band-max-height`) sont dans le thème depuis le 09/12/2026, avec le panneau ; deux mélanges, trois longueurs et une part, testés dans `ui/src/theme-annotations.browser.test.ts` (clair et sombre).

## 3. Valeurs encore écrites en dur (relevé du 03/12, après la migration des échelles)

Mesuré sur les 24 feuilles de style de `ui/src/` autres que le thème (7 100 lignes), commentaires exclus. Une déclaration compte une fois même si elle porte plusieurs valeurs. Les superpositions, rayons, tailles de texte et graisses ont été ramenés aux échelles du § 2.3 bis le 03/12, puis les espacements à celle du § 2.3 ; le contrôle `scripts/controle-echelles-du-theme.sh` de la barrière refuse depuis tout nombre écrit en dur dans ces cinq familles (fiche 0164).

- **Couleurs : aucune.** La règle « couleurs dans le thème » est tenue, dans les feuilles de style comme dans le code TypeScript (aucune couleur hexadécimale hors du thème et des tests).
- **Superpositions (`z-index`)** : 22 déclarations, toutes sur une couche `--layer-*` (avant : 22 en dur, 9 valeurs de `1` à `2000`, aucun ordre écrit).
- **Rayons** : aucune longueur en dur ; 155 déclarations sur une variable (avant : 97 en dur, 9 valeurs, et 58 sur une variable). Restent sans variable, comme permis : 13 cercles (`50%`) et 2 rayons nuls (`0`).
- **Tailles de texte** : 154 déclarations sur une variable (avant : 87). Plus aucune taille en `px` ou `rem` (avant : 70), sans exception : les titres d'un agenda 12 (24 points, 28 dans son champ) et d'une fiche du CRM (24 points), plus grands que le haut de l'échelle, ont pris le grand titre `--ui-heading-size` (20 points) le 03/12 (décision de l'utilisateur ; prouvé par `ui/src/screens/heading-sizes.browser.test.ts`). Restent permises 18 tailles relatives au texte qui les entoure (`em`, `%`, `inherit`).
- **Graisses** : 79 déclarations, toutes sur `--weight-normal` ou `--weight-strong` (avant : aucune variable ; `600` (64), `400` (8), `700` (5), `500` (2)).
- **Espacements** (marges `margin*`, retraits `padding*`, écarts `gap`, `row-gap`, `column-gap`) : aucune longueur en dur depuis le 03/12 ; 494 déclarations sur une variable `--space-*` (avant : 264 déclarations en dur, 366 longueurs, 38 valeurs différentes, et 232 sur une variable). Chaque longueur est allée à la valeur la plus proche de l'échelle (§ 2.3), à égale distance au plus petit : `0.5rem`, `0.4rem`, `0.6rem`, `0.45rem`, `0.55rem`, `8px`, `10px` à 8 (142) ; `0.3rem`, `0.25rem`, `0.2rem`, `0.35rem`, `6px`, `4px` à 4 (87) ; `0.8rem`, `0.7rem`, `0.75rem`, `12px` à 12 (54) ; `1rem`, `0.9rem`, `1.2rem`, `1.1rem` à 16 (41) ; `0.15rem`, `0.1rem`, `0.05rem`, `2px`, `3px`, `1px` à 2 (28) ; `1.6rem`, `1.5rem`, `1.4rem` à 24 (7) ; `2rem`, `2.2rem` à 32 (3) ; `3rem` à `calc(2 * var(--space-xl))` ; les trois négatives en `calc(-1 * …)`. Trois cas faits à la main : les retraits du plan (`0.8rem`, `1.6rem`, `2.4rem`) gardent leur progression en multiples de `--space-m` ; les poignées et les points de lien d'une carte du canvas, centrés sur le bord par une marge de moins la moitié de leur taille, le sont par `translate: -50% -50%` (même rendu). Les positions (`top`, `left`…) ne sont pas des espacements : hors du contrôle.
- **Largeurs et hauteurs** : 124 déclarations en dur (151 avec une variable).
- **Ombres** : 33 déclarations avec une taille en dur (39 avec une variable) ; la couleur vient toujours du thème.
- **Interlignes** : 21 déclarations en dur (12 avec une variable).
- **Opacités** : 14 déclarations en dur (6 avec une variable), 10 valeurs de `0` à `0.85`.
- **Durées d'animation** : 2 en dur (`0.12s`, `0.15s`), 4 avec une variable.

Écarts de superposition corrigés par la migration (prouvés par `ui/src/screens/layers.browser.test.ts`) :

- Le menu contextuel, le menu du compte Claude, le menu des réglages de Claude et la liste des pays de l'agenda 12 étaient à 10, au niveau de la bande du haut, et sous la fenêtre d'une action du CRM (500) ; le menu des liens était à 50. Tous sont à la couche des menus : ils passent au-dessus de la fenêtre d'une action du CRM et de la bande du haut.
- La fenêtre de recherche (10) est à la couche des fenêtres ; son fond assombri reste juste sous la bande du haut (§ 2.3 bis).
- Les outils des blocs, les bords des panneaux, la réserve gauche de la bande du haut et le titre collant d'un groupe des serveurs MCP sont à la couche du contenu, la barre de contrôles de la vue à la couche flottante, les messages et l'image d'une fiche glissée à celle des messages, la bulle d'aide au-dessus de tout.

## 4. Composants existants (inventaire du 03/12)

Les composants partagés ont rejoint `ui/src/components/` le 03/12, sans changement de comportement (fiche 0164) ; leurs tests et leurs feuilles de style les ont suivis. Chaque chemin s'écrit depuis `ui/src/`. « Employé par » compte les modules de l'interface qui l'importent, tests exclus.

### 4.1 Composants de base

- **Bouton** (`components/base/button.ts`, fiche 0164, employé par 67 modules) : le seul point de création d'un bouton. Il pose le type (`button` : il n'envoie aucun formulaire ; `submit` seulement sur demande, pour le bouton d'une fenêtre « dialog » qui la ferme), la classe du thème de sa variante puis la classe de l'écran, le nom pour lecteur d'écran et, pour un bouton sans texte à lire, la bulle d'aide par `setHelp`.
  - **Deux formes** : `textButton(texte ou morceaux, options)`, un bouton qui a un texte à lire (son texte est son nom ; `label` donne un nom pour lecteur d'écran plus précis, « Retirer « Dupont » » ; `help` une bulle d'aide qui en dit plus) ; `iconButton(icône ou signe, nom, options)`, un bouton-icône (une icône du composant icône ou un signe seul, « × ») : son nom, exigé à la compilation et refusé vide à l'exécution, est son nom pour lecteur d'écran et sa bulle d'aide, avec le raccourci de la commande (`shortcut`, lu par `commandShortcut` dans la liste des commandes) ; `help` remplace le texte de la bulle quand il en dit plus que le nom. `actionButton(classe, texte, nom)`, forme courte née dans le CRM et l'agenda 12, choisit l'une ou l'autre : un texte sans lettre ni chiffre fait un bouton-icône.
  - **Variantes** (`look`, classe du thème) : `tool` (bouton encadré des réglages et des barres), `link` (texte discret), `primary` (action principale, couleur d'accent `--accent`/`--on-accent`), `danger` (action dangereuse : `--danger`/`--on-danger`, jamais une couleur de la palette), `icon` (glyphe seul, discret). Sans variante, le bouton ne prend que la classe de son écran (lignes de liste, boutons de la barre de mise en forme, du canvas…). Les styles des variantes sont dans `ui/src/style.css` (`.tool`, `.link`, `.primary`, `.danger`, `.icon`), avec les variables du thème.
  - **États** : survol (le bouton lien et le bouton-icône passent du gris au texte ; le fond des boutons d'outil, principal et danger s'assombrit légèrement en thème clair et s'éclaircit en thème sombre, variables `--button-hover-*` du thème, § 2.1 ; un bouton grisé ne réagit pas ; règles dans `components/base/button.css`) ; grisé (`disabled` : ne reçoit plus de clic ; opacité `--button-disabled-opacity` et curseur ordinaire, communs aux cinq variantes, `components/base/button.css`) ; focus clavier (Tab l'atteint, Entrée le déclenche ; le composant pose `tabindex="0"` sur chaque bouton, car WebKit ne tabule sur un bouton que s'il en porte un, réglage « Tabulation pour les éléments » éteint par défaut dans la fenêtre de l'application ; un composant qui tient lui-même l'ordre de Tab, comme la barre de contrôles de la vue ou les jours du calendrier, le retire ensuite ; la bulle d'aide d'un bouton-icône vient tout de suite au focus, après 0,4 s au survol ; l'anneau de focus est l'anneau commun, ci-dessous). Un bouton-icône grisé garde son nom.
  - **Contrôle** : hors de ce module et des tests, `scripts/controle-boutons.sh` refuse toute création directe (`createElement("button")`, `h("button", …)`, un `element("button", …)` local, une balise `<button` dans un gabarit HTML) ; `h` refuse aussi la balise `button` à la compilation. Les créations restantes seraient listées une à une, avec leur motif, dans `scripts/boutons-exceptions.txt`, dont le nombre ne peut que baisser : la liste est vide depuis le 03/12.
  - **Bouton d'un gabarit HTML** : un gabarit écrit en texte (`innerHTML`) n'écrit pas de balise `<button` ; il pose l'emplacement `buttonSlot("nom")`, et l'écran y met le bouton du composant par `placeButtons(racine, { nom: bouton })`, qui refuse un bouton sans emplacement et un emplacement resté vide (barre latérale, accueil, liste des notes, fenêtre de recherche, colonne Claude Code, compte Claude).
  - **Micro et étoile** : leur nom est connu dès la création ; seul leur état change ensuite. Le micro hors de la barre de mise en forme (en-tête d'une colonne, panneau du CRM, entrée de cahier de recherche) vient de `microphoneButton(classe)` de la barre de mise en forme (même nom, même dessin que le sien, grisé jusqu'à ce que la saisie vocale le règle) ; l'étoile des favoris de `favoriteStarButton()` (`screens/favorite-star.ts`).
  - **Bilan de la migration (03/12)** : 83 boutons créés directement avant (dont 17 dans des gabarits HTML), 21 après la première migration, 0 après la seconde le même jour (les 17 des gabarits par `buttonSlot` et `placeButtons`, les 3 micros et l'étoile par leur fabrique, qui leur donne leur nom à la création). 136 appels au composant (46 `textButton`, 16 `iconButton`, 74 `actionButton`). Tests : `button.browser.test.ts` (chaque variante, grisé, focus clavier, bulle d'aide, bouton-icône sans nom refusé, envoi d'un formulaire seulement sur demande).

- **Atteint par Tab** (`components/base/reachable.ts`, fiche 0166) : `reachable(élément)` met un contrôle dans l'ordre de Tab (`tabindex="0"`) et le rend ; un `tabindex` déjà posé est gardé, pour qu'un composant qui tient lui-même l'ordre de Tab ait le dernier mot. WebKit, réglé comme le Mac par défaut (comme la fenêtre de l'application), ne s'arrête à Tab que sur les champs de texte et les listes déroulantes : sans `tabindex`, il saute bouton, lien, case à cocher, bouton radio, curseur et choix de couleur. Appelé par le bouton, les contrôles de choix, le panneau rechercher et remplacer de l'éditeur, et sur la ligne de création de chaque bouton ou lien créé hors des composants. Test : `reachable.browser.test.ts` (WebKit : chaque famille sautée sans lui, atteinte avec lui, dans l'ordre de la page).
- **Contrôles de choix** (`components/base/choice-input.ts`, fiche 0166, employés par 8 modules : réglages du journal, des rapports, de la connexion, de la saisie vocale, de la recherche par le sens, des serveurs MCP, checklist de la fenêtre d'une action du CRM, contrôles des réglages) : le seul point de création d'une case à cocher (`checkbox`), d'un bouton radio (`radioButton`) et d'un curseur à crans (`slider`), chacun atteint par Tab dès sa création ; identifiant, nom, classe, état coché, grisé et nom pour lecteur d'écran (`label`, quand aucun libellé visible n'est relié) en options ; le libellé visible et l'aide restent à l'écran. Test : `choice-input.browser.test.ts`.
- **Contrôle** : `scripts/controle-tabulation.sh` (barrière) refuse un type `checkbox`, `radio`, `range` ou `color` donné hors des contrôles de choix, un bouton ou un lien créé sans `reachable(` sur sa ligne, une balise `<button`, `<a ` ou `<input` de ces types dans un gabarit sans `tabindex=` (un texte cherché, premier argument de `replaceAll`, `replace`, `includes`, `indexOf`, `split`…, ne crée aucun élément et ne compte pas ; ce qui le remplace compte) ; 4 éléments laissés hors de l'ordre de Tab exprès, motivés dans `scripts/tabulation-exceptions.txt` (HTML rendu d'une note, case d'une tâche dans l'éditeur), dont le nombre ne peut que baisser (8 avant le 03/12 : les deux liens des cartes du canvas en sont sortis avec le parcours des cartes au clavier, `screens/canvas-keyboard.ts`, spécification `doc/specs/canvas-comportement.md` § 11 bis ; puis les deux textes cherchés du texte riche, `rendering/rich-text.ts`, que le contrôle ne compte plus). Dans les tests, `outOfTabOrder(racine)` (`ui/test-support/contract.ts`) donne les éléments que WebKit sauterait.

- **Anneau de focus clavier** (fiche 0164, seconde série de cas tranchés) : un seul pour tous les composants, posé une fois dans `ui/src/style.css` sur `:focus-visible` (montré quand on arrive au clavier, jamais au clic), contour plein à la couleur d'accent (`--focus-ring-color`, `--focus-ring-width` 2px, décalé de `--focus-ring-offset` 2px, § 2.5) ; il remplace l'anneau de WebKit. Contraste de l'accent sur `--bg`, `--side-panel` et `--selected` d'au moins 3 dans les deux thèmes (mesuré dans WebKit). Les composants qui posaient leur propre focus s'y alignent : menu contextuel, numéro d'entrée du cahier de recherche, pastille du CRM (contour du texte avant), ligne et calendrier des périodes de l'agenda 12, boutons segmentés des Réglages, pages du lecteur de PDF (ombre intérieure avant) prennent les variables de l'anneau, en dedans (`--focus-ring-inset`) dans un conteneur qui coupe ce qui dépasse ; le champ de recherche perd son contour d'accent à 40 % ; le catalogue vivant montre l'anneau commun au lieu de celui de WebKit. Aucune exception : « Clore » et la corbeille de l'agenda 12 prennent aussi l'anneau commun (décidé le 03/12). Tests : `focus-ring.browser.test.ts` (WebKit) et `focus-ring-rules.browser.test.ts` (relevé des feuilles de style chargées dans WebKit).

Ce qui tient aussi lieu de composant de base :

- **Icône** (`components/base/icon.ts`, fiches 0073 et 0164, employée par 22 modules) : le seul jeu d'icônes de l'application, réuni le 03/12 (il vivait dans quatre modules : `app-icons`, `canvas-icons`, `format-icons`, `claude-icon`), sans changer aucun dessin ni aucun rendu. Trait fin de la couleur du texte (`currentColor`), grille de 24 sur 24, SVG décoratif (`aria-hidden`) : le nom pour lecteur d'écran et la bulle d'aide viennent du bouton ou du choix qui porte l'icône, jamais de l'icône. Trois familles de dessins, chacune avec son point d'entrée : `appIcon` (menus du clic droit, menu de création, listes, bande du haut, réglages ; 63 dessins, dont l'invite de commande de la colonne Codex), `canvasIcon` (canvas et barre de contrôles de la vue ; classe `canvas-icon`, taille `--canvas-icon-size` et trait `--canvas-icon-stroke` du thème), `formatIcon` (barre de mise en forme et bloc d'outils d'affichage ; trait de 1,6). Un dessin commun à deux familles est repris, jamais redessiné ; les douze rayons de Claude (`claudeRay`) sont une seule géométrie, partagée avec l'en-tête de la colonne Claude Code. La taille vient de la feuille de style du contrôle qui porte l'icône (variables `--*-icon-size` du thème). Tests : `icon.browser.test.ts` (rendu de chaque famille, dessins tous différents, dessins repris) et `icon.test.ts` (rayons de Claude).
- **Élément** (`components/base/element.ts`) : `h(balise, classe, …enfants)` crée un élément d'une balise et d'une classe (vide : aucun attribut `class`), avec ses enfants dans l'ordre (textes et nœuds ; un texte vide n'ajoute rien), toute balise sauf `button` (refusée à la compilation : un bouton passe par le composant bouton). Né dans le CRM (fiche 0060), employé par 66 modules (écrans, composants, éditeur) : le 11/12/2026, il a remplacé les copies locales de neuf écrans et deux modules de l'éditeur (`element<K>(tag, className, text)` et ses variantes à enfants) et les quatre copies de `paragraph`. Test : `element.browser.test.ts`.
  - **Contrôle** : hors de ce module et des tests, `scripts/controle-elements.sh` (barrière) refuse tout `createElement(…)` dont la balise n'est pas écrite entre guillemets, la marque d'une copie de `h` ; aucune exception. Preuves : `scripts/test-controle-elements.sh`.

- **Bulle d'aide** (`components/base/tooltip.ts`, fiche 0136, employée par 11 modules) : un seul mécanisme pour toute la fenêtre ; un contrôle a une bulle quand il porte un nom d'aide, posé par `setHelp(élément, nom, raccourci)`, le raccourci venant de la liste des commandes. Test : `tooltip.browser.test.ts`.
- **Champ de recherche** (`components/base/search-field.ts`, employé par 1 module) : chaque frappe donne tout le texte, Échap le vide. Test : un fichier.

- **Composition d'un caractère** (`components/base/composition.ts`, fiche 0189) : la seule règle qui dit si une touche appartient à la composition d'un caractère (accent par touche morte, méthode de saisie) : `composingKey(event)` (`isComposing` ou `keyCode` 229) et `watchComposition(element)` (pendant la composition, et de sa fin au prochain relâchement d'une touche, cas WebKit). Tout champ qui réagit à Entrée l'emploie. *Vérifié par : `scripts/controle-composition.sh` dans la barrière ; tests : `composition.browser.test.ts`.*
- **Couche modale** (`components/base/modal-layer.ts`, fait le 11/12/2026 à partir de deux copies, employé par 2 modules : fenêtre d'action, vue en grand). Ce que partagent les fenêtres posées au-dessus de toute la page : `openModalLayer(racine, { focus, submit?, closing?, closed? })` pose la fenêtre dans la page, met le focus sur `focus`, ferme sur Échap (sans que la page voie la touche), lance `submit` sur ⌘ Entrée, jamais pendant la composition d'un caractère (fiche 0189), appelle `closing` quand la fenêtre est encore là (dernier moment pour lire ses champs), puis la retire, rend le focus à l'élément d'origine s'il est encore dans la page et appelle `closed` ; rend `{ isOpen(), close() }`, une seconde fermeture ne fait rien. L'apparence (panneau, fond) reste à la fenêtre qui l'emploie. Test : `modal-layer.browser.test.ts`.

### 4.2 Composants assemblés

- **Menu contextuel** (`components/assembled/context-menu.ts`, employé par 15 modules : listes des dossiers et des notes, onglets, résultats de recherche, menu de création, menu d'une note, sélecteur et liste des espaces de travail, carte mentale, canvas, aide à l'écriture). Quelques choix, chacun avec son icône dans une même colonne ; se ferme quand on choisit, qu'on clique ailleurs ou qu'on tape Échap ; flèches du clavier ; rôles pour lecteur d'écran. Un choix peut porter `help`, sa bulle d'aide (posée par `setHelp`) : pour un choix grisé, la raison ; la raison s'écrit aussi au pied du menu (`note`), seul endroit que lisent le clavier et les lecteurs d'écran, qui n'atteignent pas un choix grisé. Tests : un fichier, `context-menu-help.browser.test.ts` et son contrat.
- **Sélecteur** (`components/assembled/picker.ts`, employé par 9 modules : ouverture rapide, palette de commandes, choix d'un modèle, export, choix et saisie d'un lien, espaces de travail, pièce jointe de la colonne Claude Code, hôte du canvas). Fenêtre de choix : on tape pour filtrer, flèches ou clic choisissent, Entrée valide, Échap ou clic à côté ferment (fenêtre native `dialog`). Un choix peut être grisé (`disabled`) avec sa raison (`reason`, écrite sous son nom et lue avec lui) : il ne se choisit ni au clic ni à Entrée, les flèches le sautent, le choix en avant n'est jamais un choix grisé (aucun si tous le sont). Tests : un fichier, `picker-disabled.browser.test.ts` et son contrat.
- **Champ d'étiquettes** (`components/assembled/tag-field.ts`, fiche 0070, employé par 8 modules : note, liste des étiquettes, CRM). Pastilles colorées avec « × », champ d'ajout qui propose les étiquettes existantes ; clavier complet. Tests : quatre fichiers et le contrat.
- **Barre de mise en forme** (`components/assembled/format-bar.ts`, fiche 0138, employée par 8 modules). Boutons de mise en forme et de copie sous les onglets de chaque colonne, sans prendre le focus de l'éditeur ; bulles d'aide posées. Tests : un fichier et son contrat.
- **Confirmation** (`components/assembled/confirmation.ts`, employée par 5 modules : fenêtre principale, brancher une IA, CRM, recherche par le sens, agenda 12). Petite fenêtre native qui pose une question avant une action ; Échap ou « Annuler » ne fait rien, Entrée ou le bouton de l'action la lance. Options (10/12/2026) : `refuse` nomme le bouton qui ne fait rien (« Continuer » pour « Abandonner ce texte ? » du panneau des annotations), `signal` ferme la fenêtre quand son contexte disparaît (réponse fausse ; déjà interrompu, rien ne s'ouvre). Tests : trois fichiers et le contrat.
- **Sélecteur de date** (`components/assembled/date-picker.ts`, fiche 0084, employé par 3 modules : agenda 12, CRM). Champ « JJ/MM/AAAA » et calendrier dans la langue de l'interface, le même partout où l'on demande une date. Tests : un fichier et son contrat.
- **Barre de contrôles de la vue** (`components/assembled/view-controls.ts`, fiche 0133, employée par 3 modules : carte mentale, canvas). Zoom, tout afficher, export en image, boutons propres à la vue, aide. Tests : un fichier et son contrat.
- **Bande du haut, réserve gauche** (`components/assembled/window-bar.ts`, fiches 0098 et 0138, employée par 3 modules). Place des boutons de fenêtre du Mac, bouton des panneaux latéraux, flèches du parcours ; bulles d'aide posées. Tests : un fichier et son contrat.
- **Contrôles des réglages** (`components/assembled/settings-controls.ts`, employés par 6 modules : écran des Réglages, réglages de l'Inbox, de l'IN/OUT, du journal et de la saisie vocale, catalogue vivant). Une ligne par réglage (nom et aide à gauche, contrôle à droite) : champ de nombre, liste déroulante, boutons segmentés, curseur à crans, case à cocher. Une liste déroulante fait au moins 14 rem (les listes s'alignent) et s'élargit à son plus long choix : aucun choix coupé (avant le 03/12, largeur fixe de 14 rem, qui coupait la liste « Après avoir lu une page web… » en allemand, anglais, français et portugais). Pour un réglage que Rust garde (11/12/2026, faits de quatre copies) : `checkboxRow({ id, name, label, help?, checked, layout?, className?, change })` (rend `{ element, box, show }`) et `numberRow({ id, name, label, help, error, value, change })`, où `change` dit, tout de suite ou par une promesse (la réponse de Rust), si le choix est gardé ; disposition `row` (case à droite) ou `leading` (la case puis son nom, l'aide dessous, classe `setting-leading` : journal, bips de la saisie vocale) ; `settingText(id, classe, texte)` écrit l'aide ou l'erreur d'une ligne, reliée par son identifiant. `numberField` et `choiceField` servent les réglages de l'écran (`state/settings`). Tests : un fichier et son contrat.
- **Boutons segmentés** (`components/assembled/segmented.ts`, `segmented.css`, sortis des Réglages le 11/12/2026, employés par 4 modules : Réglages, écran de l'IN/OUT (période, filtre de la liste), fenêtre d'un IN ou d'un OUT (IN ou OUT, taille), agenda 12 (vue, nombre de colonnes)). Une rangée de boutons collés, un par choix, le choisi marqué ; un groupe de boutons radio (`radiogroup`) fait des contrôles de choix. `segmented({ name, label?, choices, current, choose, disabled?, className? })` rend `{ element, set(value) }` ; un choix porte `value`, `content` (texte ou nœuds : un sous-titre `small` se montre en petit et discret), et au besoin `label` (nom lu quand le texte ne suffit pas : « 3 » se lit « 3 colonnes »), `help` (bulle d'aide) et `className` (une teinte propre à l'écran, comme IN et OUT). Le nom du groupe est rendu unique dans la page : deux agendas 12 ouverts côte à côte ne se partagent pas leurs choix. `keepSegmentedFocus(root, render)` redessine un écran en gardant le focus sur le choix en vigueur du même groupe (l'IN/OUT redessine tout à chaque période : sans lui, la flèche perdait le focus). Avant le 11/12/2026, l'IN/OUT et l'agenda 12 en avaient chacun leur copie, faite de boutons marqués `aria-pressed` : chaque bouton était un arrêt de Tab et les flèches n'y faisaient rien. Tests : son contrat, et ceux des écrans qui l'emploient.
- **Zone de saisie multiligne** (`components/assembled/multiline-input.ts`, `multiline-input.css`, faite le 11/12/2026, employée par 5 modules : champ « Écrire » de l'Inbox, zone de saisie du cahier de recherche, saisie d'une annotation, texte de la fenêtre d'un IN ou d'un OUT, zone du message des colonnes Claude Code et Codex, qui envoie par Entrée). Un texte libre sur plusieurs lignes, qui grandit avec son texte (la feuille de style de l'écran fixe son maximum : au-delà, elle défile ; seule une poignée de hauteur la règle à la main). `multilineInput({ label?, placeholder?, value?, className?, submit?, cancel?, input?, fitting? })` rend `{ field, fit(), send(), sending() }` : `submit` est l'envoi (⌘Entrée, ou `send` pour le bouton de l'écran) ; une promesse rendue ferme la zone aux envois jusqu'à sa fin ; `cancel` est Échap ; `input` suit chaque frappe ; `fitting` entoure chaque prise de hauteur (garder un défilement, ou ne pas la faire quand la hauteur est réglée à la main) ; sans `label`, un `label for` de l'écran la nomme. Avant le 11/12/2026, chaque écran avait sa zone et sa règle : ⌘Entrée pouvait valider en pleine composition dans l'Inbox et la fenêtre d'action (fiche 0189). Tests : son contrat, et ceux des écrans qui l'emploient.
- **Encadré des fichiers illisibles** (`components/assembled/unreadable-files.ts`, `unreadable-files.css`, fait le 11/12/2026 à partir de trois copies, employé par 3 modules : écran de l'IN/OUT, écran de l'Inbox, agenda 12). Ce que Rust a laissé de côté parce qu'il ne se lit pas (un IN ou un OUT, un élément de l'Inbox, un événement d'un agenda 12) : `unreadableFiles({ title, files, open, className? })` rend un cadre à la couleur d'avertissement (`--warning`, bordure de 1 pt, `--radius-medium`), son titre qui dit leur nombre (texte du catalogue de l'écran), puis un bouton lien par fichier (`files` : chemin et ligne déjà traduite, chemin et raison) ; un clic ou Entrée appelle `open(chemin)`, qui ouvre le fichier comme une note pour le corriger. Rien (`null`) quand aucun fichier n'est illisible ; `className` ne sert qu'à placer l'encadré dans l'écran (marges). Avant, chaque écran avait sa copie (deux encadrés identiques à la marge près, et une bande teintée sans titre dans l'agenda 12, qui prend désormais le titre « 1 événement illisible : ») ; leurs styles sont retirés des feuilles des écrans. Tests : son contrat ; les tests des trois écrans.
- **Fenêtre d'action** (`components/assembled/action-window.ts`, `action-window.css`, faite le 10/12/2026 pour l'IN/OUT, employée par 4 modules : fenêtre d'ajout et de modification d'un IN ou d'un OUT, fenêtre d'un texte de l'Inbox, fenêtre d'une action du CRM et panneau d'une fiche du CRM, ces deux derniers depuis le 11/12/2026). La disposition du § 5.3 en composant, posée par la couche modale (§ 4.1) : `openActionWindow({ title, detail?, className?, headTools?, body, footStart?, footEnd, focus?, submit?, closing?, closed? })` pose le panneau, son titre, sa croix « Fermer » (cible de 32 points au moins), le corps et le pied (actions de gauche, comme « Supprimer », et de droite ; aucun pied sans aucun bouton : panneau d'une fiche) ; `detail` (11/12/2026, pour l'Inbox) écrit une précision discrète après le titre, hors du nom de la fenêtre (le moment d'ajout d'un texte : « aujourd'hui, 08:15 ») ; `className` ajoute la classe de l'écran sur la fenêtre entière (`crm-aw`, qui porte les styles du contenu du CRM) ; `headTools` pose des outils avant la croix (le micro de la saisie vocale) ; `closing` est appelé avant la fermeture, la fenêtre encore là (le CRM y enregistre ce qui est tapé) ; rend `{ panel, body, isOpen(), close() }` (`body`, le corps qui défile, pour un écran qui le redessine). Marges de la décision 0084 : en-tête et pied 16 sur 24, corps 24, 24 entre deux blocs. Tests : son contrat ; les espacements mesurés dans le CRM (`screens/crm-spacing.browser.test.ts`).
- **Vue en grand** (`screens/inbox-full-view.ts`, `inbox-full-view.css`, faite le 11/12/2026 pour l'Inbox, employée par 1 module : une image ou un PDF de l'Inbox). La disposition du § 5.7, posée par la couche modale (§ 4.1) : `openFullView({ name, added, content, cut, remove, closed? })` pose le contenu (une image, le lecteur de PDF) sur fond noir, son nom et son moment d'ajout en haut, « Couper », « Supprimer » et la croix « Fermer » ; rend `{ isOpen(), close() }`. Tests : un fichier.
- **Poignée de hauteur** (`components/assembled/height-handle.ts`, `height-handle.css`, employée par 3 modules : arborescence des dossiers, zone du message des colonnes Claude Code et Codex, zone de saisie d'un cahier de recherche). `connectHeightHandle({ label, className?, container, place, side, zone, kept })` : `side` dit si la zone réglée est au-dessus ou au-dessous de la poignée ; `zone` la mesure et la règle (`fix`, `release`, `bounds`) ; `kept` garde la hauteur (`state/kept-height.ts`) ; rend de quoi débrancher la poignée quand sa zone quitte l'écran. Tests : son contrat, et ceux des écrans qui l'emploient.
- **Bords des panneaux** (`components/assembled/panel-edges.ts`, employés par 1 module). Largeur des panneaux latéraux et des colonnes Claude Code et Codex réglée en tirant le bord ou au clavier (flèches, Début, Fin), double-clic pour la largeur par défaut. Tests : un fichier et son contrat.

La réserve gauche de la bande du haut et les bords des panneaux ne servent qu'à la fenêtre principale, mais ils n'emploient aucun écran (seulement le catalogue, la logique de `state/`, les icônes et la bulle d'aide) : ils sont rangés parmi les composants assemblés, comme les autres pièces qu'un écran reçoit toutes faites.

Composants refaits ailleurs, à rapprocher quand on les touche : les menus propres à la carte mentale, au canvas et aux notes (`mind-map-menu.ts`, `canvas-menus.ts`, `note-menu.ts`, `new-content-menu.ts`), qui s'appuient sur le menu contextuel mais ajoutent chacun leur propre construction. La fenêtre d'une action du CRM et le panneau d'une fiche emploient la fenêtre d'action depuis le 11/12/2026.

#### Contrats de comportement (03/12)

Chaque composant assemblé a son contrat : ce qu'il garantit partout où il est employé, vérifié par un test `<composant>.contract.browser.test.ts` à côté de lui, joué dans WebKit. Les aides communes de ces tests (élément d'origine qui tient le focus, clic dehors, fenêtre posée dessous, nom lu par les lecteurs d'écran, éléments atteints par Tab) sont dans `ui/test-support/contract.ts`, code de test seulement. `scripts/controle-composants.sh` refuse un composant assemblé sans son contrat. Un attendu n'entre dans un contrat que s'il est écrit dans une spécification, une fiche ou `CLAUDE.md`.

Composants qui ouvrent une surface :

- **Menu contextuel** (fiches 0139 et 0073) : ouvert au clavier, le premier choix possible a le focus ; ouvert à la souris, le focus ne bouge pas. Échap ou Tab ferment sans rien faire et rendent le focus à l'élément d'origine ; un clic dehors ferme sans rien faire. Flèches (choix grisés sautés), Entrée fait le choix et rend le focus à l'origine ; un choix grisé ne se fait pas. Rôles `menu` et `menuitem`, chaque choix nommé par son seul nom (ni icône ni raccourci) ; le menu se nomme « Actions de » suivi du nom de l'élément visé (option `subject` : la note de la liste, de l'onglet ou d'un résultat de recherche, le dossier, le nœud de carte mentale), « Actions » seul sans nom (menu de création, sélecteur d'espace de travail, canvas, aide à l'écriture) ; clés `menus-actions-de` et `menus-actions`. Au-dessus d'une fenêtre, sur la couche `--layer-menus`.
- **Sélecteur** (fiche 0094) : s'ouvre avec le focus dans son champ. Échap ou un clic à côté ferment sans choisir et rendent le focus à l'élément d'origine ; flèches et Entrée choisissent, et le focus est rendu à l'origine avant que l'écran reçoive le choix. Fenêtre nommée, champ `combobox` relié à sa liste `listbox`, choix en avant désigné par `aria-activedescendant`. Fenêtre native : au-dessus de tout.
- **Confirmation** (fiche 0094) : s'ouvre avec le focus sur le bouton de l'action. Échap refuse, Entrée accepte, « Annuler » choisi au clavier refuse ; chaque fois le focus revient à l'élément d'origine. Tab passe d'« Annuler » au bouton de l'action. Un clic à côté de la fenêtre vaut « Annuler » (un clic dans la fenêtre, hors des boutons, ne la ferme pas). Une seule à la fois : demandée pendant qu'une autre est ouverte, elle répond aussitôt « annulé » sans rien afficher, et la première garde sa question et sa réponse. Fenêtre nommée « Confirmation », boutons nommés ; la question de clôture d'un événement de l'agenda 12 suit le même contrat. Au-dessus de tout.
- **Sélecteur de date** (fiche 0084) : s'ouvre au clavier par la flèche du bas, à la souris par son bouton. Échap (focus gardé au champ), un clic dehors ou Tab ferment sans changer la date. Flèches pour les jours, Entrée choisit ; un jour choisi au clavier comme à la souris rend le focus au champ. Champ nommé (`aria-haspopup="dialog"`, `aria-expanded`), calendrier `dialog` nommé, jours nommés par leur date en toutes lettres. Ouvert dans une fenêtre, au-dessus d'elle, sur la couche `--layer-menus`.
- **Fenêtre d'action** (fiche 0084, spécification `doc/specs/in-out.md` § 9.2) : s'ouvre avec le focus sur le champ désigné (`focus`), sinon sur le panneau. Échap, la croix ou un clic sur le fond assombri ferment sans rien faire et rendent le focus à l'élément d'origine ; ⌘Entrée lance l'action principale (`submit`), jamais pendant la composition d'un caractère (fiche 0189). Panneau `dialog` modal nommé par son titre, croix nommée « Fermer » avec sa bulle d'aide. Couche `--layer-windows` ; ses menus au-dessus.
- **Propositions du champ d'étiquettes** (fiches 0070, 0084 et 0138) : s'ouvrent quand le champ prend le curseur, au clavier (Tab) comme à la souris. Échap (focus gardé au champ), Tab ou un clic dehors les ferment sans rien ajouter ; flèches et Entrée ajoutent l'étiquette atteinte, le focus reste au champ. Champ compact : Échap ferme la liste, un second Échap annule la saisie et rend le focus à « + étiquette ». Champ `combobox` relié à sa liste nommée « Étiquettes proposées », chaque proposition nommée avec son nombre de notes. Dans une fenêtre, au-dessus d'elle, sur la couche `--layer-menus`.

Composants sans surface (contrat court : atteint au clavier, nommé, bulle d'aide d'un bouton sans texte à lire, grisé inactif) :

- **Barre de mise en forme** (fiche 0138) : barre d'outils nommée ; chaque bouton actif atteint par Tab, Entrée lance sa commande ; chaque bouton nommé avec sa bulle d'aide ; le micro grisé ne lance rien.
- **Barre de contrôles de la vue** (fiche 0133) : barre d'outils nommée, une seule entrée de Tab ; les flèches atteignent chaque bouton actif en sautant le grisé ; chaque bouton nommé avec sa bulle d'aide ; « Exporter en image » grisé ne lance rien.
- **Réserve gauche de la bande du haut** (fiches 0098 et 0138) : le bouton des panneaux atteint par Tab, nommé, avec sa bulle d'aide et son état (`aria-pressed`) ; les flèches du parcours, grisées au départ, sautées par Tab et inactives.
- **Contrôles des réglages** (fiche 0130) : champ de nombre, liste déroulante, boutons segmentés et curseur à crans atteints au clavier, nommés par leur réglage et décrits par son aide ; une saisie refusée le dit (`aria-invalid`, message d'erreur relié) ; boutons segmentés : une seule entrée de Tab (le choix en vigueur), les flèches choisissent ; curseur : le nom du cran est lu ; case à cocher : un refus (immédiat ou arrivé de Rust) la remet à la dernière valeur gardée, seule la réponse au dernier geste touche la case ; champ de nombre : une réponse arrivée après une autre frappe ne marque pas le champ, le quitter après un refus le remet à la valeur gardée.
- **Boutons segmentés** (fiches 0130 et 0164) : groupe `radiogroup` nommé ; une seule entrée de Tab, sur le choix en vigueur (`tabindex="0"`, les autres `-1`, mis à jour à chaque choix) ; les flèches gauche et droite passent au choix voisin et le choisissent ; un clic choisit ; chaque choix est lu avec son état (coché ou non) et son nom ; le focus clavier prend l'anneau commun autour du choix ; grisé (`aria-disabled`, boutons radio `disabled`) : rien ne se choisit, hors de l'ordre de Tab ; `set` change le choix montré sans rien demander ; un écran redessiné par `keepSegmentedFocus` garde le focus sur le choix en vigueur.
- **Zone de saisie multiligne** (fiche 0189) : nommée ; atteinte par Tab ; focus clavier à l'anneau commun ; Entrée va à la ligne ; ⌘Entrée envoie, jamais pendant la composition d'un caractère (`isComposing`, `keyCode` 229, ni sur la touche qui suit tout juste `compositionend` dans WebKit, jusqu'au relâchement d'une touche) ; un seul envoi à la fois (un second ⌘Entrée ou clic pendant l'envoi ne part pas ; un envoi refusé libère la zone) ; Échap annule ; grisée (`disabled`), rien ne part et elle sort de l'ordre de Tab ; elle grandit avec son texte.
- **Encadré des fichiers illisibles** : lu comme une remarque (`role="note"`) ; son titre, puis un bouton lien par fichier, nommé par sa ligne ; chaque fichier atteint par Tab, ouvert par Entrée ou un clic ; focus clavier à l'anneau commun ; cadre et titre à la couleur d'avertissement ; un chemin long passe à la ligne, jamais coupé ni recouvert ; rien quand aucun fichier n'est illisible. Test : `unreadable-files.contract.browser.test.ts`.
- **Poignée de hauteur** : un séparateur horizontal nommé, avec sa bulle d'aide qui dit le geste ; Tab l'atteint ; tirée, elle suit le pointeur entre les bornes de sa zone, et un simple clic ne change rien ; les flèches haut et bas la déplacent de 16 pixels, Début et Fin mettent la zone à son minimum et à son maximum ; un double-clic rend la hauteur par défaut ; elle annonce la hauteur, son minimum et son maximum.
- **Bords des panneaux** : chaque bord est un séparateur vertical réglable nommé d'après son panneau, avec sa bulle d'aide qui dit le geste ; Tab l'atteint ; les flèches gauche et droite déplacent le bord de 16 pixels (la colonne Claude Code, tirée par son bord gauche, s'élargit vers la gauche), Début et Fin mettent la largeur à son minimum et à son maximum, gardée comme au pointeur ; il annonce sa largeur, son minimum et son maximum (`aria-valuenow`, `aria-valuetext` « 216 pixels », `aria-valuemin`, `aria-valuemax`).

Défauts trouvés par les contrats et corrigés le 03/12 (même cause : WebKit ne tabule que sur les champs de texte et les listes déroulantes, sauf `tabindex` posé, réglage « Tabulation pour les éléments » éteint par défaut dans la fenêtre de l'application) :

- **Aucun bouton n'était atteint par Tab** (confirmation, barre de mise en forme, réserve gauche, « × » et « + » du champ d'étiquettes, boutons du calendrier, et tous les boutons des écrans) : corrigé une fois, dans le composant bouton, qui pose `tabindex="0"`. Les 21 boutons créés hors du composant (`scripts/boutons-exceptions.txt`) ont suivi le même jour (fiche 0166) : `reachable(…)` pour les 4 nommés après leur création, `tabindex="0"` dans la balise des 17 gabarits.
- **Les boutons segmentés des Réglages n'étaient pas atteints par Tab** : le choix en vigueur porte `tabindex="0"`, les autres `-1`, mis à jour à chaque choix.
- **Le curseur à crans des Réglages n'était pas atteint par Tab** : son contrat le croyait atteint, car l'aide des tests ne traitait que les boutons comme sautés par WebKit ; l'aide `tabbable` traite maintenant toute la famille, et le curseur vient des contrôles de choix.
- **Même cause, 2e fois : traitée à la racine** (fiche 0166). Mesure : 23 boutons à l'écran créés hors du composant, 6 boutons et 3 cases du panneau rechercher et remplacer de l'éditeur (CodeMirror), les cases à cocher de six écrans (réglages du journal, des rapports, de la connexion, de la saisie vocale, des serveurs MCP ; checklist de la fenêtre d'une action du CRM), les boutons radio de la recherche par le sens, le curseur à crans, le lien « Malorean.net » de « À propos » et celui d'un commentaire du CRM. Corrigés par `reachable` et les contrôles de choix, et gardés par `scripts/controle-tabulation.sh`. Restent hors de l'ordre de Tab, exprès et motivés : le HTML rendu d'une note, la case d'une tâche dans l'éditeur (Tab y indente), les liens des cartes du canvas (la surface du canvas n'a pas encore de parcours de ses cartes au clavier : à décider dans sa spécification).

**Demande d'un nom (constat du 04/12/2026, hors inventaire)** : `askName` (`ui/src/screens/name-prompt.ts`, options `NamePromptOptions`, mot « Demande d'un nom » de l'ontologie) est la petite fenêtre qui demande un titre ou un nom (nouvel espace de travail, renommage d'un contenu, nouveau contenu, canvas, cahier de recherche). Elle est employée par six modules de `ui/src/app/` (`main.ts` mis à part : `workspaces`, `renaming`, `new-contents`, `canvas-host`, `research-notebook`) et vit dans `screens/`, pas dans `components/assembled/` : elle n'a donc pas de contrat `.contract.browser.test.ts` (seulement `name-prompt.browser.test.ts`), et ses états (champ prérempli, nom refusé qui reste affiché en rouge sous le champ, Échap, Entrée) ne sont décrits que par l'ontologie. **À décider** : la déplacer en composant assemblé avec son contrat (la règle des « réponses tardives » s'y appliquerait, puisque `refuse` attend Rust) ou l'inscrire ici comme écran, avec ses états.

**Icône d'un choix de menu** : le jeu d'icônes (`components/base/icon.ts`, ci-dessus) dit quelles icônes existent, pas ce que chacune veut dire. Une icône peut servir deux choix voisins (`copy` est employée par « Copier en texte mis en forme » ; elle serait celle de « Dupliquer… »). **À décider** : une table nom d'icône → emploi, ou la règle « une icône, un geste ».

Aucun composant assemblé n'attend aujourd'hui de réponse de Rust par lui-même (l'écran leur passe des données déjà lues) ; seul le panneau des annotations rend une promesse à ses appelants (`change`, `validate`) et ignore la réponse d'une autre note : son contrat joue la règle « réponse tardive ignorée ».

### 4.3 Fonction annotations

Proposés par `doc/changes/annotations/technical-plan.md` (§ 5.3) et `ui-plan.md` (§ 8.2). Jetons, icône et largeurs validé par l'utilisateur le 08/12/2026 sur la maquette `doc/changes/annotations/maquette.html` ; chaque composant arrive avec son contrat.

- **Icône `annotate`** : dans la famille des menus de `components/base/icon.ts`, une bulle de dialogue (contour carré, petite queue en bas à gauche) avec une ligne de texte, trait fin de `currentColor`, grille 24 sur 24. Faite le 09/12/2026 : son test de rendu et de dessin différent des autres icônes est dans `icon.browser.test.ts`. Dessin validé par l'utilisateur le 08/12/2026 sur la maquette `doc/changes/annotations/maquette.html` (proposition A) : tracés `M4 5h16v11H9l-5 4z` et `M8 10.5h8`.
- **Classe `screen-reader-only`** (« lu seulement par les lecteurs d'écran », `ui/src/style.css`) : un pixel, hors du flux, rogné ; le texte reste dans l'arbre d'accessibilité sans rien montrer. Employée par le nom d'état d'un choix coché du menu contextuel (elle remplace `.context-menu-state`, 09/12/2026) et par la région d'annonce du panneau des annotations. Une seule règle : jamais une seconde copie locale. Test : `theme-annotations.browser.test.ts` (rendu) et `context-menu.browser.test.ts` (non-régression du menu).
- **Champ `help` de `MenuEntry`** (`components/assembled/context-menu.ts`, fait le 09/12/2026) : bulle d'aide facultative d'un choix grisé, posée par `setHelp`. Une entrée grisée n'est pas atteinte par les flèches et sa bulle n'est pas lue par un lecteur d'écran : la raison est donc aussi écrite au pied du menu. Les quinze modules qui emploient le menu n'ont rien à changer.
- **État grisé et raison de `PickerEntry`** (`components/assembled/picker.ts`, fait le 09/12/2026) : un choix peut être grisé avec sa raison (utilisé par « Annoter la sélection » dans un contenu non annotable). Les douze modules qui emploient le sélecteur n'ont rien à changer.
- **Panneau des annotations** (`components/assembled/annotations-panel.ts`, `annotations-panel.css`, fait le 09/12/2026) : composant assemblé, un `<aside>` nommé par son titre (« Annotations ») qui contient une liste de cartes d'annotation (`<li>` portant un `div role="group"` atteint par Tab, nommé « Annotation sur « passage », décrit par son texte et « Entrée pour modifier ») et une région `role="status"` (classe `screen-reader-only`) qui dit les changements. Il reçoit des données déjà lues (`show(liste | null, changements)` : `null` est l'état « pas encore lu », titre seul et `aria-busy`, sans invite ; `[]` le panneau vide et son invite), l'annotation en attente (`pend` ; déjà en attente, sa carte cite seulement le nouveau passage, à sa nouvelle place, le texte tapé et le focus gardés, fiche 0183), la carte à ouvrir (`edit`), celle à mettre en évidence (`current`), et rend la main par des rappels (`reveal`, `change`, `remove`, `validate`, `abandon`, `focusText`, `focused`) ; il n'appelle ni Rust ni l'éditeur. La logique sans écran est dans `state/annotations.ts` (citation coupée à 100 caractères perçus, place de l'annotation en attente, flèches, focus après une suppression, issue d'une saisie, annonce, texte de chaque refus). États d'une carte : repos, survol, focus clavier (anneau commun en dedans), mise en évidence, en modification (zone de texte sur plusieurs lignes qui grandit jusqu'à `--annotation-input-max-lines` puis défile, et sous elle « Annuler » en lien discret, « Enregistrer » en bouton principal grisé tant que le texte est vide, et l'aide « ⌘↩ enregistre » ; `components/assembled/annotations-panel-input.ts`, 10/12/2026, avec son contrat ; la modification d'une carte et l'annotation en attente sont dans `components/assembled/annotations-panel-editing.ts` (11/12/2026, sorti du panneau qui touchait le plafond de 600 lignes ; le panneau garde la liste, ses cartes et leurs gestes), avec son contrat ; le cadre d'une carte et la remise en ordre de la liste sont dans `components/assembled/annotations-panel-parts.ts`, avec son contrat), neuve et vide (annotation en attente), refus (`aria-invalid`, bordure `--danger`, la raison écrite dans la ligne d'aide) ; jamais grisée. Gestes : un clic sur la citation ou le bord va au passage, un clic sur le texte y va et met en modification, Entrée sur la carte fait les deux, Échap sur la carte rend le focus au texte, flèches haut et bas, Début et Fin passent d'une carte à l'autre, Entrée dans la zone va à la ligne, Cmd+Entrée enregistre, Échap ou « Annuler » abandonne (un texte changé demande d'abord « Abandonner ce texte ? » par le rappel `confirmDiscard`, question fermée si la carte disparaît), un clic ailleurs enregistre (texte vide : abandon), Entrée sur le bouton supprime sans modifier, le focus passe à la carte voisine après une suppression au clavier. En-tête du panneau (10/12/2026) : le titre et un bouton-icône « Masquer les annotations » (×, bulle d'aide avec Cmd+Maj+A), rappel `hide`. Une relecture ne recrée que ce qui change : la carte en modification garde sa zone de texte, son curseur, son focus et le défilement du panneau. Une réponse de Rust (`change`, `validate`) qui arrive après un changement de note est ignorée. Tests : `annotations-panel.browser.test.ts`, `-edit`, `-gestures`, `-catalog` (textes dans les six langues) et son contrat ; aides de test : `ui/test-support/annotations-panel.ts` ; catalogue vivant : `essai/catalog-annotations.ts`. Dans l'application (09/12/2026), chaque colonne pose son panneau dans la zone du panneau de la colonne à deux zones (§ 5.6) et le relie à son éditeur par `ui/src/screens/note-annotations.ts` (la carte courante suit le curseur ; le focus sur une carte met son passage en évidence dans le texte, classe `cm-annotation-focused`).
- **Bouton des annotations** (`screens/annotations-button.ts`, `annotations-button.css`, 10/12/2026) : dans l'en-tête de la colonne, avant l'étoile des favoris, un bouton-icône `annotate` (composant bouton, `aria-pressed`) qui masque ou montre le panneau des annotations, nommé « Masquer les annotations » ou « Afficher les annotations » avec sa bulle d'aide et le raccourci Cmd+Maj+A, et une pastille (`.column-annotations-count`, non lue) qui dit le nombre d'annotations de la note ; caché hors d'une note annotable qu'on écrit. L'affichage est un réglage de l'application (`app/annotations-display.ts`, valeur par défaut donnée par Rust). Tests : `note-annotations-display.browser.test.ts`.

## 5. Dispositions d'écran

Une nouvelle surface de l'interface prend l'une de ces dispositions ; une disposition nouvelle s'ajoute ici avant d'être codée. Chaque largeur vient d'une variable du thème et reste bornée par la fenêtre, pour tenir aux trois tailles de référence (900×600, 1100×700, 1500×900) : aucune surface ne dépasse la fenêtre, aucun texte n'est tronqué ni recouvert (vérifié par l'essai de l'application réelle, `scripts/essai-application.sh`, après tout changement transversal).

### 5.1 Fenêtre principale

De haut en bas, puis de gauche à droite :

- **Bande du haut** (`window-bar`, couche des barres), unique (fiche 0098) : à gauche, la réserve des trois boutons de fenêtre du Mac (`--window-bar-inset` 78px), le bouton des panneaux latéraux et les flèches du parcours (`--window-button-size` 30px) ; au milieu, les pilules de la barre d'outils et le champ de recherche (fiche 0092). Sa hauteur est celle d'une pilule plus deux pas de l'échelle (`--window-bar-height`). Les outils ne passent jamais sous la réserve gauche.
- **Panneaux latéraux** (fiche 0085), à gauche : la liste des dossiers (`--folders-width` 200px) puis la liste des notes (`--notes-panel-width` 280px). Chaque largeur se règle en tirant le bord droit (`--panel-edge-width` 6px, double-clic : largeur par défaut), entre `--side-panel-min-width` 9rem et `--side-panel-max-width` min(28rem, 30vw). Cachés ou montrés ensemble (Cmd+0, bouton de la bande). Un écran qui prend la zone de contenu sans liste de notes (l'IN/OUT, l'Inbox) suit la disposition « Écran sur la zone de contenu » (§ 5.8). Une entrée de la barre latérale peut porter un compteur en pastille grise (`.inbox-count`, celui de l'Inbox : absent à zéro, lu avec le nom de l'entrée, « Inbox, 3 éléments »).
- **Colonnes d'édition**, au centre : elles se partagent la place restante à parts égales ; chacune a ses onglets (`--tab-max-width` 14rem), sa barre d'étiquettes, sa barre de mise en forme sous les onglets (fiche 0138), puis le contenu. Le texte d'une note est centré à la largeur de lecture réglée (`--text-width`, 42rem par défaut).
- **Colonne Claude Code**, à droite des colonnes d'édition, quand elle est ouverte : `--claude-column-width` 340px, réglable en tirant son bord gauche entre `--claude-column-min-width` 16rem et `--claude-column-max-width` min(40rem, 35vw).
- **Colonne Codex** (fiche 0176), à droite de la colonne Claude Code, quand elle est ouverte (les deux peuvent l'être, fiche 0196 : l'éditeur garde alors au moins `--editor-beside-assistants-min-width`, min(16rem, 12vw), et les colonnes se resserrent si la place manque) : la même colonne d'assistant (`ui/src/app/assistant-column.ts`, vue `screens/claude-column-view.ts` avec l'assistant `ColumnAssistant` : textes, modèles, icône, commande), mêmes classes `claude-*` plus `codex-column` sur la section ; sa largeur `--codex-column-width` 340px, réglée à part, entre les mêmes bornes ; une piste `auto` de plus dans la grille de la fenêtre, vide quand la colonne est fermée. Elle n'est remplie qu'à sa première ouverture.
- **Messages** (couche des messages) : des cartes empilées en haut à droite, le plus récent en haut, qui ne prennent jamais le clic sous elles.

### 5.2 Fenêtre native (`dialog`)

Une fenêtre qui pose une question ou montre un écran à part, au centre, sur un fond assombri, au-dessus de tout (hors échelle des superpositions) ; Échap la ferme ; le focus va dans la fenêtre à l'ouverture et revient à l'origine à la fermeture (contrats § 4.2).

- **Réglages** : min(56rem, 94vw) × min(54rem, hauteur de la fenêtre − 2rem), même hauteur pour toutes les catégories ; les catégories en onglets dans une colonne à gauche, le contenu de la catégorie à droite, qui défile s'il est plus long.
- **Confirmation** (`--confirmation-width` 26rem), **À propos** (`--about-width` 20rem), **Historique** (`--history-width` 56rem × `--history-height` 70vh), **Proposition de l'aide à l'écriture** (`--proposal-width` 60rem × `--proposal-height` 50vh), **Sélecteur** (ouverture rapide, palette de commandes, modèles ; hauteur de liste `--picker-max-height` 50vh).

### 5.3 Fenêtre d'action (fiche 0084)

Un panneau pleine hauteur collé au bord droit, large de min(600px, largeur de la fenêtre), sur un fond assombri, dans la couche des fenêtres ; ses menus et son calendrier s'ouvrent au-dessus (couche des menus). Sert à la fenêtre d'une action du CRM, au panneau d'une fiche du CRM, à la fenêtre d'un IN ou d'un OUT et à celle d'un texte de l'Inbox, qui emploient tous le composant assemblé « Fenêtre d'action » (§ 4.2) : en-tête et pied 16 sur 24, corps 24, 24 entre deux blocs (décision 0084).

### 5.4 Fenêtre de recherche (fiche 0051)

Sous la bande du haut (`--search-window-top` 3.4rem), large de min(`--search-window-width` 60rem, 94vw), haute jusqu'au bas de la fenêtre moins 1.5rem, dans la couche des fenêtres ; son fond assombri reste sous la bande du haut, dont le champ de recherche reste net et utilisable.

Un résultat trouvé par une annotation le dit par une ligne discrète au-dessus de son extrait (`.search-in-annotation`, même style que `.search-type`, clé `annotations-dans-une-annotation`) ; son aperçu montre, sous le titre, l'annotation trouvée (`.search-preview-annotation` : la même ligne, le texte de l'annotation, un trait de `--annotation-passage-mark` à gauche) avant le texte propre.

### 5.5 Vue graphique

Carte mentale, canvas et vues graphiques à venir : la vue occupe tout le contenu de la colonne ; la barre de contrôles de la vue (fiche 0133) flotte en bas à droite (couche des éléments flottants) ; les menus de la vue sont des menus contextuels.

### 5.6 Colonne à deux zones

Le texte et le panneau des annotations partagent la colonne (`ui/src/screens/columns-view.ts`, zone du panneau dans `ColumnParts`) :

- **Côte à côte** à partir de 36 rem de largeur de colonne (576 pt) : panneau à droite, pleine hauteur, trait `--border` de 1 pt, fond `--side-panel`, largeur de 30 % bornée entre 220 et 340 pt.
- **En bande** en dessous : panneau sous le texte, sur toute la largeur, hauteur de son contenu au plus 40 % de l'enveloppe, puis défilement dans le panneau.

La bascule suit la largeur de l'enveloppe : un `ResizeObserver` (`ui/src/screens/note-zones.ts`) lui pose la classe `side-by-side` à partir de 36 rem, et la feuille de style (`ui/src/screens/note-zones.css`) range les zones d'après cette classe ; largeurs validées par l'utilisateur le 08/12/2026. **Jamais de règle `@container` dont le conteneur entoure l'éditeur** (09/12/2026) : avec un conteneur de requêtes autour de CodeMirror, WebKit reprend, à la mise en page qui suit un défilement, une hauteur de défilement périmée, et un saut d'un coup au bas d'une note longue s'arrêtait vers les deux tiers du texte (885 pt sur 1 432) ; les sauts demandés à CodeMirror (aller au passage, plan, recherche dans la note) se rattrapaient, pas un défilement direct (retour par « ← », position retrouvée). Panneau masqué (affichage du panneau des annotations), la zone du panneau est cachée et le texte prend toute la largeur. Panneau montré, la largeur de la zone du texte se calcule d'après celle de l'enveloppe seule, sans attendre la classe (posée une mise en page plus tard) : sinon une colonne qu'on divise gardait un instant le côte à côte trop étroit, l'éditeur s'y mesurait et gardait des lignes trois fois trop hautes. Test : `ui/src/screens/note-zones-scroll.browser.test.ts`. L'enveloppe garde `contain: inline-size layout style` (sa largeur ne dépend pas de son contenu). Structure (09/12/2026) : l'enveloppe `.note-body` (entre les étiquettes et les liens entrants) tient `.note-zones`, qui tient la zone du texte `.note-text` (l'éditeur, `ColumnParts.text`) puis la zone du panneau `.annotations-zone` (`ColumnParts.annotations`, cachée tant que la colonne ne montre pas une note annotable qu'on écrit) : le panneau vient après le texte dans l'ordre de Tab (Échap puis Tab depuis le texte). En bande, le titre du panneau est dessiné comme côte à côte depuis le 10/12/2026 (il porte le bouton « Masquer les annotations »). La bascule ne déplace aucun élément : la carte en modification garde son focus et le panneau son défilement. Une vue qui prend la place du texte (§ 5.5) cache l'enveloppe avec l'éditeur. Tests : `ui/src/screens/note-zones.browser.test.ts` (fenêtres de 900 × 600, 1100 × 700 et 1500 × 900).

### 5.7 Vue en grand (11/12/2026, Inbox)

Une image ou un PDF montré seul, à sa taille (réduit s'il dépasse), sur un fond noir (`--inbox-full-view-background`, le même dans les deux thèmes) qui couvre toute la fenêtre, dans la couche des fenêtres. En haut : le nom du fichier et le moment d'ajout à gauche, « Couper », « Supprimer » et la croix « Fermer » à droite (texte et boutons clairs, `--inbox-full-view-*`). Fenêtre nommée « {nom}, en grand » ; la croix reçoit le focus ; Échap, la croix ou un clic sur le fond ferment et rendent le focus à l'élément d'origine. Un PDF s'y lit dans le lecteur de PDF de l'application.

### 5.8 Écran sur la zone de contenu (11/12/2026, IN/OUT et Inbox)

Un écran ouvert par son entrée de la barre latérale, posé sur la zone de contenu au-dessus des colonnes d'édition, à la place de la liste des notes. Une seule primitive le porte, `ContentScreen` (`ui/src/app/content-screen.ts`) ; l'écran n'y ajoute que ce qu'il montre (sa vue, sa feuille de style) et ce qui se ferme avec lui (une fenêtre ouverte depuis lui).

- **Cadre** (`.content-screen`, `ui/src/style.css`) : `position: absolute`, `inset: 0`, couche des éléments flottants, colonne flexible, fond `--bg`, texte `--text`, police `--sans`, taille `--ui-label-size` ; caché par `hidden`. La classe d'un écran (`.in-out-screen`, `.inbox-screen`) ne garde que ce qui lui est propre.
- **Zone principale** : tant que l'écran est montré, elle porte `content-screen-shown` : la liste des notes s'efface, la zone de contenu prend sa place (la liste des dossiers garde sa largeur réglée ; panneaux cachés, la zone de contenu part du bord gauche), et seule l'entrée de l'écran (`aria-current="page"`, classe `selected`) reste en évidence.

Contrat de comportement (vérifié par `ui/src/app/content-screen.browser.test.ts`) :

- **Ouvrir** : sans espace de travail, rien ; l'écran pas activé, l'entrée ouvre les réglages sur sa catégorie ; activé, l'écran est lu, posé une seule fois dans la zone de contenu, montré, et l'entrée marquée.
- **Fermer** : une autre note montrée par les colonnes (des colonnes relues sur la même note le laissent), une note demandée, ou un clic sur une autre entrée de la barre latérale (Favoris, IN/OUT, Inbox, Récentes, dossier, étiquette, corbeille ; jamais sa propre entrée ni le bouton des réglages) ; la fenêtre ouverte depuis l'écran se ferme avec lui. La zone principale est commune : un écran qui n'est pas montré, fermé (par exemple quand les colonnes changent), ne retire pas la marque de celui qui l'est.
- **Réponses tardives** : chaque ouverture et chaque lecture reçoit un numéro ; des réglages ou une lecture arrivés après une fermeture, une autre ouverture ou une autre lecture sont ignorés ; une lecture arrivée après un changement d'espace de travail ferme l'écran.

## 6. Catalogue vivant (fiche 0164)

Un écran caché de l'application d'essai (`ui/src/essai/catalog.ts`, ses exemples dans `ui/src/essai/catalog-sections.ts`) montre chaque composant de base et assemblé du § 4 dans ses états : repos, survol, focus clavier, grisé, erreur, vide, et coché pour les contrôles de choix. Il sert à regarder un composant sans chercher l'écran qui l'emploie, et à voir d'un coup ce que change une variable du thème.

- **Ouvrir** : dans l'application construite pour l'essai (`MALOREAN_ESSAI_BUILD=1`), Cmd + Option + Maj + K ; le bouton « Clair / sombre » passe d'un thème à l'autre, × ferme et rend le thème d'avant. L'application livrée n'en contient rien (code de développement, textes en français, hors du contrôle des textes en dur).
- **États forcés** : chaque règle `:hover`, `:focus` ou `:focus-visible` des feuilles de style est recopiée sous une classe (`catalog-hover`, `catalog-focus`) que le catalogue pose sur l'exemple ; le focus clavier montre l'anneau commun du § 4.1 (règle `:focus-visible` recopiée comme les autres).
- **Surfaces** : le menu contextuel et la bulle d'aide sont posés à leur place dans la page ; le sélecteur et la confirmation, fenêtres natives, s'ouvrent pour de vrai par un bouton (ils ne figurent pas sur les captures).
- **Captures** (tirées sans intervention par `ui/src/essai/catalog.browser.test.ts`, qui les écrit dans `build/vitest/catalogue/` ; les refaire : `cd ui && npx vitest run --project écran src/essai/catalog.browser.test.ts`, puis les copier ici) :
  - thème clair : `doc/developpement/captures/design-system/catalogue-clair.png` ;
  - thème sombre : `doc/developpement/captures/design-system/catalogue-sombre.png`.

![Catalogue vivant, thème clair](captures/design-system/catalogue-clair.png)

![Catalogue vivant, thème sombre](captures/design-system/catalogue-sombre.png)

Fonction annotations : le catalogue montre le panneau des annotations dans ses états (repos, survol, focus clavier, mise en évidence, en modification, annotation en attente, vide, pas encore lu, citation longue, texte de 500 caractères, erreur ; côte à côte de 220 et de 340 pt, et en bande) depuis le 09/12/2026 (`essai/catalog-annotations.ts` ; les captures ci-dessous datent d'avant et ne le montrent pas encore), et montrera le passage annoté dans ses états (repos, survol, mise en évidence, en attente) sur texte, lien, gras, titre, citation et puce.

**Régression visuelle (fiche 0175)** : le catalogue montre les composants un par un et ses captures ne sont comparées à rien ; les écrans assemblés (éditeur avec la liste des notes, Réglages, recherche, carte mentale, canvas, CRM, agenda 12, cahier de recherche), eux, ont chacun une photo de référence en clair et en sombre (`ui/e2e/visuel/photos/`), comparée à chaque fin de fonction, sans un pixel de différence permis. Un changement voulu d'un jeton, d'un composant ou d'une disposition se termine par `scripts/regression-visuelle.sh --accepter` et les photos changées, regardées, se commitent avec lui (`doc/developpement/code.md`, § 7).
