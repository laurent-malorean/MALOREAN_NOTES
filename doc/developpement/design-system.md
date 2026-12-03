# Design system

Ce qui fixe l'apparence et le comportement communs de l'interface. Décision : fiche 0164 (atomic design adapté en quatre niveaux) ; vocabulaire : `doc/ontology.md`. La page se lit seule ; elle se met à jour dans le même commit que tout changement d'une variable du thème ou d'un composant.

**État au 03/12** : première version. Elle contient les variables du thème, le relevé des valeurs encore écrites en dur et l'inventaire des composants existants. Les fiches détaillées de chaque composant, ses contrats de comportement et les dispositions d'écran viendront avec les tâches suivantes (section « Design system » de `todo.md`).

## 1. Les quatre niveaux

1. **Variables du thème** : toutes dans `ui/src/theme.css`, seul fichier où s'écrivent une couleur, une police, une taille, un espacement, un rayon, une ombre ou une durée (fiche 0127).
2. **Composants de base** (`ui/src/components/base/`, à créer) : la plus petite pièce réutilisable, sans autre composant à l'intérieur (bouton, bouton-icône, champ de texte, case à cocher, interrupteur, liste déroulante, pastille, icône, bulle d'aide).
3. **Composants assemblés** (`ui/src/components/assembled/`, à créer) : faits de composants de base, chacun avec un contrat de comportement vérifié par un test.
4. **Dispositions d'écran** : l'organisation commune d'un type d'écran, décrite ici, sans dossier de code. Les écrans restent dans `ui/src/screens/`.

Sens des dépendances : un écran emploie des composants assemblés et de base ; un composant assemblé emploie des composants de base ; un composant de base n'emploie que les variables du thème.

## 2. Variables du thème

`ui/src/theme.css` compte 223 variables au 03/12 : 57 dans le bloc des couleurs claires (qui sert aussi à la feuille d'impression), dont 35 redéfinies pour le thème sombre, et 166 communes aux deux thèmes (polices, tailles, espacements, dimensions). Les réglages d'affichage ne font que poser des attributs sur l'interface (`data-font`, `data-text-size`, `data-text-width`, `data-appearance`), que le thème traduit en variables.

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

### 2.2 Polices

- `--serif` (texte des notes par défaut), `--sans` (interface), `--mono` (code) ; `--text-font` suit le réglage « Police » (serif, sans, mono).

### 2.3 Échelle d'espacement et contrôles (fiche 0084)

Une grille de 4 points, à employer pour toute nouvelle marge, tout nouvel écart et tout nouveau retrait :

- `--space-1` 4px, `--space-2` 8px, `--space-3` 12px, `--space-4` 16px, `--space-5` 24px, `--space-6` 32px.
- `--control-height` 36px (hauteur d'un champ ou d'un bouton de fenêtre), `--control-radius` 8px, `--target-size` 32px (cible de clic minimale).
- Interligne de l'interface : `--ui-line-height` 1.5.

### 2.3 bis Échelles de l'interface (validées le 03/12)

Toute nouvelle valeur prend une valeur de ces échelles ; une valeur écrite en dur y est ramenée quand on touche son écran (ramener 6px à 8px ou 700 à 600 change légèrement l'apparence : accepté).

- **Rayons des coins** : `--radius-small` 4px, `--radius-medium` 8px (celui des contrôles, `--control-radius`), `--radius-large` 12px, `--radius-pill` 999px (forme de pilule). Les 6px actuels passent à 8px, les 10px à 12px, les 2px et 1px à 4px.
- **Tailles de texte de l'interface** : `--ui-detail-size` 11px (détail), `--ui-small-size` 12px (petit), `--ui-label-size` 13px (libellé), `--ui-text-size` 15px (texte de l'interface), `--ui-title-size` 17px (titre de fenêtre), `--ui-heading-size` 20px (grand titre). Chaque valeur actuelle va à la taille la plus proche. Le texte des notes n'en dépend pas (§ 2.4).
- **Graisses** : `--weight-normal` 400 et `--weight-strong` 600 ; les 700 et 500 actuels passent à 600.
- **Superpositions**, de bas en haut (une fenêtre native `dialog`, comme le sélecteur ou la confirmation, passe au-dessus de tout, hors échelle) :
  1. `--layer-content` 1 : ce qui dépasse à peine du contenu (outils et marque de dépôt des blocs de l'éditeur, bords des panneaux, titre collant d'un groupe des serveurs MCP) ;
  2. `--layer-floating` 2 : ce qui flotte sur une vue (barre de contrôles de la vue) ;
  3. `--layer-bars` 10 : les barres (bande du haut) ;
  4. `--layer-windows` 500 : les fenêtres de l'application qui ne sont pas natives (fenêtre de recherche et son fond assombri, fenêtre d'une action du CRM) ;
  5. `--layer-menus` 600 : tout ce qui s'ouvre sur un clic et se ferme ensuite (menu contextuel, menu des liens, menu du compte Claude, menu des réglages de Claude, liste des pays de l'agenda 12, calendrier du sélecteur de date, choix de la période, propositions du champ d'étiquettes) ; au-dessus des fenêtres, puisqu'un menu s'ouvre aussi dans une fenêtre ;
  6. `--layer-messages` 1000 : les messages en haut à droite et l'image d'une fiche glissée du CRM ;
  7. `--layer-tooltip` 2000 : la bulle d'aide, toujours au-dessus.

  Une septième couche (messages) s'ajoute aux six prévues : le relevé l'a montrée nécessaire.

### 2.4 Lecture

- Taille du texte des notes : `--text-size-small` 16px, `--text-size-medium` 18px (par défaut), `--text-size-large` 21px, `--text-size-larger` 24px ; `--text-size` suit le réglage.
- Largeur du texte : `--text-width-narrow` 34rem, `--text-width-medium` 42rem (par défaut), `--text-width-wide` 54rem, `--text-width-wider` 70rem ; `--text-width` suit le réglage.
- Interligne `--line-height` 1.65 ; titres `--heading1-size` 1.8em, `--heading2-size` 1.45em, `--heading3-size` 1.2em.

### 2.5 Variables propres à un composant ou à un écran

Les 136 autres variables communes portent le nom de ce qu'il règle : `--claude-*` (14, colonne Claude Code), `--format-*` (9, barre de mise en forme), `--tooltip-*` (8, bulle d'aide), `--new-content-*` (7, menu de création), `--voice-*` (7, saisie vocale), `--pdf-*` (7, lecteur de PDF), `--folders-*` et `--folder-*` (11, arbre des dossiers), `--side-*` (6, panneaux latéraux), `--context-menu-*` (5), `--tag-*` et `--tags-*` (7), `--workspace-*` (5), `--window-*` (5, bande du haut), `--search-*` (4), `--history-*` (4), `--mind-map-*` (4), et quelques autres (fenêtre « À propos », proposition, plan, liens entrants, onglets). S'y ajoutent, dans le bloc des couleurs, 8 variables `--entry-*` de mesure de l'entrée de cahier de recherche.

Règle : une variable propre se construit, quand c'est possible, à partir de l'échelle (`var(--space-3)`) ou d'une couleur du thème, plutôt que d'une nouvelle valeur. Beaucoup des variables existantes sont encore écrites en valeurs propres (`0.3rem`, `6px`) : à ramener sur l'échelle quand on touche le composant.

## 3. Valeurs encore écrites en dur (relevé du 03/12)

Mesuré sur les 24 feuilles de style de `ui/src/` autres que le thème (7 100 lignes), commentaires exclus. Une déclaration compte une fois même si elle porte plusieurs valeurs. Ce relevé sert de point de départ au contrôle automatique « aucune valeur en dur » (fiche 0164), qui ne pourra que faire baisser ces nombres.

- **Couleurs : aucune.** La règle « couleurs dans le thème » est déjà tenue, dans les feuilles de style comme dans le code TypeScript (aucune couleur hexadécimale hors du thème et des tests).
- **Espacements** (marges, retraits, écarts, positions) : 287 déclarations en dur (248 emploient déjà une variable), 43 valeurs différentes ; les plus fréquentes : `0.5rem` (56), `0.4rem` (36), `0.3rem` (32), `0.6rem` (31), `0.8rem` (30), `1rem` (22), `0.2rem` (18), `0.7rem` (18), `0.25rem` (15), `0.35rem` (13). La plupart ne tombent pas sur la grille de 4 points (`0.3rem` = 4,8px, `0.6rem` = 9,6px).
- **Largeurs et hauteurs** : 124 déclarations en dur (151 avec une variable).
- **Rayons** : 97 déclarations en dur (58 avec une variable), 9 valeurs : `6px` (35), `4px` (16), `999px` (15, forme de pilule), `8px` (14), `10px` (10), `12px` (5), `2px` (2), `0.3rem` (1), `1px` (1).
- **Tailles de texte** : 87 déclarations en dur (87 avec une variable), 29 valeurs ; les plus fréquentes : `0.85rem` (17), `0.8rem` (17), `0.75rem` (7), `1.25rem` (5), `1rem` (4).
- **Graisses** : 79 déclarations, aucune variable ; `600` (64), `400` (8), `700` (5), `500` (2).
- **Ombres** : 33 déclarations avec une taille en dur (39 avec une variable) ; la couleur vient toujours du thème.
- **Superpositions (`z-index`)** : 22 déclarations, aucune variable, 9 valeurs : `1` (6), `10` (6), `600` (3), `1000` (2), `2`, `9`, `50`, `500`, `2000` (1 chacune). Aucun ordre écrit ne dit quelle couche passe au-dessus de laquelle.
- **Interlignes** : 21 déclarations en dur (12 avec une variable).
- **Opacités** : 14 déclarations en dur (6 avec une variable), 10 valeurs de `0` à `0.85`.
- **Durées d'animation** : 2 en dur (`0.12s`, `0.15s`), 4 avec une variable.

Fichiers les plus concernés : `ui/src/style.css` (3 120 lignes, la grande majorité des cas), puis les feuilles du CRM, du canvas, de la carte mentale et de la fenêtre de recherche.

Échelles décidées le 03/12 (§ 2.3 bis). Écarts relevés entre les superpositions actuelles et leur couche, à corriger en migrant :

- Le menu contextuel, le menu du compte Claude, le menu des réglages de Claude et la liste des pays de l'agenda 12 sont à 10, au niveau de la bande du haut et de la fenêtre de recherche, et sous la fenêtre d'une action du CRM (500) ; le menu des liens est à 50. Tous vont à la couche des menus (600).
- La fenêtre de recherche (10) et son fond (9) vont à la couche des fenêtres (500).
- Les outils des blocs, les bords des panneaux et la réserve gauche de la bande du haut sont à 1, la barre de contrôles de la vue à 2 : déjà à leur couche.

## 4. Composants existants (inventaire du 03/12)

Les composants vivent encore dans `ui/src/screens/`, parmi les écrans. Ils rejoindront `ui/src/components/` dans une tâche dédiée, sans changement de comportement (fiche 0164). « Employé par » compte les modules de l'interface qui l'importent, tests exclus.

### 4.1 Composants de base

Aucun n'existe encore comme composant : **85 boutons sont créés directement dans le code** (`createElement("button")`), chacun posant lui-même ses classes, son nom pour lecteur d'écran et sa bulle d'aide. Les icônes sont dessinées dans quatre modules séparés : `app-icons.ts`, `canvas-icons.ts`, `format-icons.ts`, `claude-icon.ts`.

Deux mécanismes communs tiennent déjà lieu de composant de base :

- **Bulle d'aide** (`screens/tooltip.ts`, fiche 0136, employée par 11 modules) : un seul mécanisme pour toute la fenêtre ; un contrôle a une bulle quand il porte un nom d'aide, posé par `setHelp(élément, nom, raccourci)`, le raccourci venant de la liste des commandes. Test : `tooltip.browser.test.ts`.
- **Champ de recherche** (`screens/search-field.ts`, employé par 1 module) : chaque frappe donne tout le texte, Échap le vide. Test : un fichier.

### 4.2 Composants assemblés

- **Menu contextuel** (`screens/context-menu.ts`, employé par 15 modules : listes des dossiers et des notes, onglets, résultats de recherche, menu de création, menu d'une note, sélecteur et liste des espaces de travail, carte mentale, canvas, aide à l'écriture). Quelques choix, chacun avec son icône dans une même colonne ; se ferme quand on choisit, qu'on clique ailleurs ou qu'on tape Échap ; flèches du clavier ; rôles pour lecteur d'écran. Test : un fichier.
- **Sélecteur** (`screens/picker.ts`, employé par 9 modules : ouverture rapide, palette de commandes, choix d'un modèle, export, choix et saisie d'un lien, espaces de travail, pièce jointe de la colonne Claude Code, hôte du canvas). Fenêtre de choix : on tape pour filtrer, flèches ou clic choisissent, Entrée valide, Échap ou clic à côté ferment (fenêtre native `dialog`). Test : un fichier.
- **Champ d'étiquettes** (`screens/tag-field.ts`, fiche 0070, employé par 8 modules : note, liste des étiquettes, CRM). Pastilles colorées avec « × », champ d'ajout qui propose les étiquettes existantes ; clavier complet. Tests : quatre fichiers.
- **Barre de mise en forme** (`screens/format-bar.ts`, fiche 0138, employée par 8 modules). Boutons de mise en forme et de copie sous les onglets de chaque colonne, sans prendre le focus de l'éditeur ; bulles d'aide posées. Test : un fichier.
- **Confirmation** (`screens/confirmation.ts`, employée par 5 modules : fenêtre principale, brancher une IA, CRM, recherche par le sens, agenda 12). Petite fenêtre native qui pose une question avant une action ; Échap ou « Annuler » ne fait rien, Entrée ou le bouton de l'action la lance. Tests : trois fichiers.
- **Sélecteur de date** (`screens/date-picker.ts`, fiche 0084, employé par 3 modules : agenda 12, CRM). Champ « JJ/MM/AAAA » et calendrier dans la langue de l'interface, le même partout où l'on demande une date. Test : un fichier.
- **Barre de contrôles de la vue** (`screens/view-controls.ts`, fiche 0133, employée par 3 modules : carte mentale, canvas). Zoom, tout afficher, export en image, boutons propres à la vue, aide. Test : un fichier.
- **Bande du haut, réserve gauche** (`screens/window-bar.ts`, fiches 0098 et 0138, employée par 3 modules). Place des boutons de fenêtre du Mac, bouton des panneaux latéraux, flèches du parcours ; bulles d'aide posées. Test : un fichier.
- **Contrôles des réglages** (`screens/settings-controls.ts`, employés par l'écran des Réglages). Une ligne par réglage (nom et aide à gauche, contrôle à droite) : champ de nombre, liste déroulante, boutons segmentés, curseur à crans. Test : un fichier.
- **Bords des panneaux** (`screens/panel-edges.ts`, employés par 1 module). Largeur des panneaux latéraux et de la colonne Claude Code réglée en tirant le bord, double-clic pour la largeur par défaut. Test : un fichier.

Composants refaits ailleurs, à rapprocher quand on les touche : la fenêtre d'une action du CRM (`screens/crm-action-window.ts`, fiche 0084) et les menus propres à la carte mentale, au canvas et aux notes (`mind-map-menu.ts`, `canvas-menus.ts`, `note-menu.ts`, `new-content-menu.ts`), qui s'appuient sur le menu contextuel mais ajoutent chacun leur propre construction.

Contrats de comportement : aucun composant n'a encore de test de contrat commun (fermeture, focus rendu, réponse tardive de Rust ignorée) ; chacun est testé sur ses propres cas. Premier à écrire : le menu contextuel (15 modules), puis la bulle d'aide (11).

## 5. Dispositions d'écran

À décrire : colonne d'édition, panneaux latéraux, fenêtre d'action, écran des Réglages, vue graphique (carte mentale, canvas), aux trois tailles de fenêtre de référence (900×600, 1100×700, 1500×900).
