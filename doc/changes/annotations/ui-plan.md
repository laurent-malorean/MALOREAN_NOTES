# Plan d'interface : annoter le texte d'une note

Plan de l'agent designer, pour `doc/specs/annotations.md` (sections 2.1 à 2.7). Il ne contient aucun code : il fixe la disposition, les composants, les états, les textes et les chiffres. Il s'appuie sur `doc/changes/annotations/technical-plan.md` (où s'insère le panneau, composants prévus) et sur `doc/changes/annotations/plan-de-test.md` (sections 8 et 9). Vocabulaire de `doc/ontology.md` : « note », « annotation », « passage annoté », « panneau des annotations », « colonne ». Le mot « carte d'annotation » est proposé par le plan technique (section 1.7) et n'est pas encore dans l'ontologie : à y ajouter avant le code ; il se dit toujours en entier (« carte » seule désigne une carte du canvas, de la carte mentale ou du CRM).

## 0. Ce qui est mesuré, calculé, lu

Un chiffre est marqué **mesuré** quand je l'ai relevé dans WebKit (le moteur de l'application, via Playwright) sur une page qui charge les vraies feuilles `ui/src/theme.css` et `ui/src/style.css` et les dimensions proposées ici ; **calculé** quand il vient d'une formule des feuilles de style ou de `ui/src/theme.css` ; **lu** quand il est écrit dans le code ; **non mesuré** sinon. Les maquettes de pixels ne sont pas dans l'application : le panneau n'existe pas encore, tout chiffre de carte d'annotation est donc celui d'un gabarit à confirmer par le catalogue du design system puis par l'essai de l'application réelle (`scripts/essai-application.sh`).

- Contrastes : calcul WCAG sur les valeurs de `ui/src/theme.css`, thème clair et thème sombre.
- Hauteurs de chrome de la colonne (mesurées sur un gabarit des vraies feuilles) : bande du haut 54,2 pt (formule `--window-bar-height`), en-tête de colonne avec un onglet 25,1 pt, barre de mise en forme sur une ligne 37,8 pt ; barre d'étiquettes compacte 32 pt (calculé d'après `ui/src/components/assembled/tag-field.css`). La barre de mise en forme passe sur deux lignes dans une colonne étroite (visible sur `assets/captures/vue-principale.png`, colonnes d'environ 600 pt) : +32,8 pt (non mesuré dans l'application).
- Hauteur utile d'une colonne sous ces quatre éléments, avant le bandeau de l'éditeur (calculé) : **451 pt à 600 de haut, 551 à 700, 751 à 900**. C'est la hauteur du panneau en mode côte à côte.

## 1. Disposition

### 1.1 Où est le panneau

Le panneau des annotations est **dans la colonne de la note**, dans une enveloppe qui contient seulement l'éditeur de texte et le panneau, sous les étiquettes et la barre de mise en forme, au-dessus des liens entrants et des notes proches (`ui/src/screens/columns-view.ts` crée l'enveloppe ; `ui/src/screens/note-pane.ts` la montre ou la cache comme il montre la barre de mise en forme). Ce n'est pas le modèle du plan de la note : le plan est un élément unique de la fenêtre (`<nav class="outline">` de `ui/src/screens/layout.ts`, règles `.outline` de `ui/src/style.css`, 220 pt, à droite de la zone des colonnes) qui suit la colonne active ; le panneau suit l'onglet de **sa** colonne.

Ce que cela donne de gauche à droite dans la fenêtre : listes latérales (si montrées), colonne (texte, panneau), plan (si montré), colonne Claude Code (si ouverte, `ui/src/state/claude-column.ts` et `.claude-column` de `ui/src/style.css`).

### 1.2 Deux dispositions selon la largeur de la colonne

Le panneau reste toujours montré (spécification 2.2, aucun bouton pour le cacher) : quand la colonne est étroite, il ne disparaît pas, il passe **sous le texte**. La bascule se fait par une règle de conteneur de la feuille de style (`@container`, déjà employée par `ui/src/screens/agenda-12.css` et `agenda-12-list.css`), sans code TypeScript, sur la largeur de l'enveloppe.

- **Côte à côte** (colonne d'au moins 36 rem, soit 576 pt) : le panneau est à droite du texte, pleine hauteur, séparé par un trait `--border` de 1 pt (comme `.outline`), fond `--side-panel`. Largeur : 30 % de la colonne, bornée à **220 pt au minimum** et **340 pt au maximum**. Le texte de la note garde son comportement : il est centré dans la place qui reste, sur la largeur de lecture réglée (`--text-width`).
- **En bande** (colonne de moins de 576 pt) : le panneau est sous le texte, sur toute la largeur de la colonne, trait de séparation en haut, même fond. Hauteur : celle de son contenu, au plus **40 % de l'enveloppe** (comme `.backlinks`, qui est limité à 30 % : `--backlinks-max-height`), puis défilement vertical dans le panneau. Mesuré par calcul : 180 pt à 600 de haut, 220 à 700, 300 à 900. Le texte garde le reste (271 pt à 600 de haut, dont le bandeau de comptes de l'éditeur). Le titre « Annotations » n'est pas dessiné en bande (il reste le nom du panneau pour les lecteurs d'écran) : seul le contenu prend de la place. Un panneau vide en bande ne montre que l'invite, sur une à trois lignes : **36,5 pt sur une ligne, 56 pt sur deux, 75,5 pt sur trois** (calculé ; mesuré : l'invite française tient sur une ligne à 447 pt, sur deux à 220 pt).

Variables à ajouter au thème (pas de valeur de palette) : `--annotations-panel-min-width` 220px, `--annotations-panel-share` 30 %, `--annotations-panel-max-width` 340px, `--annotations-band-max-height` 40 %. Le seuil de 36 rem du conteneur s'écrit dans la règle `@container` (une requête de conteneur ne lit pas une variable) ; le contrôle d'échelles du thème ne regarde pas ces règles. La largeur n'est pas réglable à la souris dans cette version (pas de bord à tirer, donc pas d'état de plus ; le composant « bords des panneaux » reste réservé aux panneaux de la fenêtre).

Pourquoi 576 pt : sous cette largeur le texte côte à côte descend sous 292 pt de zone de lecture (mesuré : 9 lignes pour un passage de 300 caractères à 292 pt, contre 4 lignes à 608 pt). À 576 pt exactement, le panneau fait 220 pt et la zone de texte 356 pt, soit un texte de 292 pt (calculé : 356 moins les 2 × 32 pt de marge de `.cm-content`).

### 1.3 Ce que cela donne aux trois tailles de fenêtre (calculé)

Largeur des listes latérales : dossiers 200 pt, liste des notes 280 pt (270 à 900 de large, car limitée à 30 vw) ; colonne Claude Code 340 pt (315 à 900 de large, 35 vw) ; plan 220 pt ; séparateur entre deux colonnes 5 pt.

- **900 × 600** :
  - listes latérales montrées, une colonne : colonne 430 pt, **en bande** (c'est la disposition par défaut de la plus petite fenêtre) ; texte de 366 pt.
  - listes cachées (Cmd+0), une colonne : colonne 900 pt, côte à côte, panneau 270 pt, zone de texte 630 pt.
  - listes cachées, deux colonnes : 448 pt chacune, en bande.
  - listes cachées, plan montré : colonne 680 pt, côte à côte, panneau 220 pt, zone de texte 460 pt.
  - listes cachées, colonne Claude Code ouverte : colonne 585 pt, côte à côte, panneau 220 pt, zone de texte 365 pt.
  - listes montrées avec le plan ou Claude Code : la colonne tombe à 210 pt ou 115 pt ; c'est déjà vrai pour le texte seul aujourd'hui (non traité par ce plan) ; le panneau reste en bande, ses cartes d'annotation passent à la largeur de la colonne et leur texte se coupe partout (`overflow-wrap: anywhere`), aucun défilement horizontal.
- **1100 × 700** :
  - listes montrées, une colonne : colonne 620 pt, côte à côte, panneau 220 pt, zone de texte 400 pt, texte 336 pt.
  - deux colonnes : 308 pt chacune, en bande.
  - listes montrées avec le plan : colonne 400 pt, en bande ; avec Claude Code : 280 pt, en bande.
  - listes cachées, une colonne : 1 100 pt, panneau 330 pt, zone de texte 770 pt, texte 608 pt ; avec Claude Code : 760 pt, panneau 228 pt.
- **1500 × 900** :
  - listes montrées, une colonne : colonne 1 020 pt, côte à côte, panneau 306 pt, zone de texte 714 pt, texte 608 pt.
  - avec le plan : colonne 800 pt, panneau 240 pt ; avec Claude Code : 680 pt, panneau 220 pt.
  - deux colonnes : 508 pt chacune, en bande ; trois colonnes : 340 pt chacune (listes montrées), en bande.
  - listes cachées, une colonne : 1 500 pt, panneau 340 pt (maximum).

Trois colonnes dans 900 × 600 : jamais côte à côte (297 pt chacune listes cachées, 212 pt listes montrées) ; chaque colonne a sa bande.

### 1.4 Quand il apparaît, ce qui le remplace

- **Apparaît** : pour une note ordinaire (type absent, `note` ou inconnu), colonne montrant son texte. Il se cache avec l'éditeur pour tout autre contenu (cahier de recherche, carte mentale, canvas, CRM, et, par recommandation du plan technique, agenda 12 et reporting de la semaine).
- **Ce qui le remplace** : rien. L'enveloppe est cachée, l'éditeur prend toute la colonne, comme avant. Aucun espace réservé, aucune bande vide, aucun message « non annotable » : l'absence de panneau est le signal.
- **Changement d'onglet** : le panneau est vidé à l'instant même (liste de la note précédente jamais visible sous la nouvelle) et **ne montre pas l'invite « Aucune annotation » avant la première réponse** de la lecture : sinon une note annotée montrerait un instant le texte « Aucune annotation » (le plan technique, section 3.4, vide le panneau avant la réponse). État « pas encore lu » : titre seul, aucune carte d'annotation, aucune invite, `aria-busy="true"` ; aucun indicateur de chargement (la lecture est locale). Les relectures suivantes (après chaque frappe) gardent la liste affichée jusqu'à la réponse : pas de clignotement. À ajouter au plan de test (section 10).
- **Deux colonnes sur la même note** : chaque colonne a son panneau ; une carte d'annotation en modification dans l'une est fermée quand l'annotation disparaît dans l'autre (plan technique, 3.4).

## 2. La carte d'annotation

### 2.1 Anatomie

Une carte d'annotation est un élément de liste (`<li>`), dans une liste `<ul>` sous le titre du panneau. De haut en bas :

- **Rangée du haut** : la citation du passage, sur une seule ligne, à gauche ; le bouton « Supprimer l'annotation » à droite, à l'angle. Hauteur de la rangée : 32 pt (`--target-size`), la citation centrée verticalement.
- **Texte de l'annotation**, dessous, passé à la ligne, jamais coupé.
- **En modification** : le texte est remplacé par une zone de texte, et une ligne d'aide courte la suit.

Bouton « Supprimer l'annotation » : `iconButton(appIcon("trash"), t("annotations-supprimer"), { look: "icon", className: … })` de `ui/src/components/base/button.ts` ; l'icône existe déjà (`trash`, `ui/src/components/base/icon.ts`, utilisée par `ui/src/screens/notes-list.ts` et le canvas), taille 16 pt (variable `--annotation-icon-size`), cible 32 × 32 pt (`--target-size`, mesurée sur le gabarit : bouton de 32 pt), couleur `--muted` (contraste 5,11 clair, 5,89 sombre sur le fond de la carte), `--text` au survol (comme le « × » des onglets et `.icon:hover`). **Recommandation : variante `icon`, pas `danger`.** La variante `danger` (`--danger` / `--on-danger`, `ui/src/style.css`) est un bouton plein rouge pour une action qui détruit ; ici l'annotation seule disparaît, le texte du passage reste, l'historique des versions permet le retour, et il y aurait un bouton rouge sur chaque carte d'annotation. Aucune couleur de la palette. Le bouton est toujours visible (jamais caché jusqu'au survol : atteint au clavier, visible au toucher).

### 2.2 Dimensions et espacements (mesurés sur le gabarit, échelle de `--space-*`)

- Panneau : fond `--side-panel`, marge intérieure `--space-s` (8 pt), écart entre deux cartes d'annotation `--space-s`, défilement vertical (`overflow-y: auto`).
- Titre : « Annotations », `--ui-label-size` (13 pt), `--weight-strong`, `--muted` (même allure que `.backlinks-title`), marge `--space-xs` autour. Hauteur : 19,5 pt de ligne + 4 pt de marge haute.
- Carte d'annotation : fond `--bg`, bordure 1 pt `--border`, coins `--radius-medium` (8 pt), marges intérieures haut et droite `--space-xs` (4 pt, le bouton de 32 pt y tient), gauche et bas `--space-m` (12 pt).
- Citation : `--ui-small-size` (12 pt), `--ui-line-height` (1,5), `--muted` (4,75 clair, 4,42 sombre sur un fond de passage ; 5,11 et 5,89 sur le fond de la carte), police de l'interface (`--sans`), une ligne, `text-overflow: ellipsis`, guillemets du catalogue.
- Texte de l'annotation : `--ui-label-size` (13 pt), interligne 19,5 pt, `--text` (15,79 clair, 13,64 sombre sur `--bg`), retrait droit `--space-s`, `overflow-wrap: anywhere`, `white-space: pre-wrap` (un texte collé arrive déjà sans retour à la ligne, mais le texte relu d'un fichier écrit à la main peut en avoir des traces).
- Hauteurs mesurées (panneau de 220, 306 ou 340 pt ; carte d'annotation de 203, 289 ou 323 pt) :
  - citation d'une lettre, texte d'une ligne : **69,5 pt** (à 220 pt, le texte « Vérifier si c'est le prix ou le délai. » passe sur deux lignes : 89 pt) ;
  - texte de deux lignes 89 pt, de trois lignes 108,5 pt ;
  - en modification, une ligne de zone de texte + aide : 100 pt ; deux lignes + aide : 119,5 pt.

### 2.3 Citation

- La citation est le texte du passage entre guillemets (clé `annotations-citation`, paramètre `{ $texte }`) ; la coupure se fait en deux temps. **(1)** Un nombre maximal de caractères perçus (graphèmes, `Intl.Segmenter`, pour ne jamais couper un emoji composé) écrit en dur dans `ui/src/state/annotations.ts` avec son test : **100**, suivi de « … ». **(2)** Le reste est coupé à la largeur par `text-overflow: ellipsis`, qui s'adapte au panneau. Raison : le texte visible varie avec la largeur et la langue ; mesuré avec une citation française, la place est de 150 pt (24 caractères) dans un panneau de 220 pt, 236 pt (38 caractères) à 306 pt, 270 pt (45 caractères) à 340 pt, 344 pt (57 caractères) dans une bande de 414 pt, 496 pt (86 caractères) dans la plus large bande possible (colonne de 575 pt). Une coupure fixe à 100 reste donc toujours au-delà de ce qui tient : elle ne borne que la taille de ce qui est mis dans la page (un passage de 800 caractères n'est pas écrit en entier à l'écran).
- Mesure d'un cas pire : une citation de 300 ou de 800 caractères, de 1 caractère, n'ajoute aucune hauteur (carte d'annotation de 69,5 pt dans les trois cas, aux trois largeurs).
- Un emoji composé coupé par la coupure à la largeur est montré entier ou retiré, jamais cassé (mesuré avec 12 emoji « femme informaticienne » en suite, panneau de 220 pt). Un caractère de droite à gauche : la citation et le texte portent `dir="auto"` ; mesuré avec de l'arabe, la citation se lit de droite à gauche, l'ellipse tombe à gauche, le texte est aligné à droite ; le bouton reste à droite de la carte (la disposition de l'interface ne se retourne pas).
- La citation n'a pas de bulle d'aide : le passage complet se voit en cliquant sur la carte d'annotation (le texte défile jusqu'à lui). La carte d'annotation entière porte le passage complet dans le texte de son `aria-describedby` pour un lecteur d'écran (section 6).

### 2.4 États

Tous les états s'obtiennent avec des variables du thème ; aucun n'utilise la palette des 10 couleurs ; les contrastes sont calculés.

- **Repos** : comme en 2.2.
- **Survol** : fond `color-mix(in srgb, var(--selected) 45%, var(--bg))` (variable `--annotation-card-hover-background`, même mélange que `--format-pill-background` du thème), texte 14,34 (clair) et 11,93 (sombre), citation 4,64 et 5,15. Curseur normal (c'est une zone qu'on peut cliquer pour aller au passage, pas un lien).
- **Focus clavier** : l'anneau commun de `ui/src/style.css` (`:focus-visible`, `--focus-ring-*`), **dessiné en dedans** (`outline-offset: var(--focus-ring-inset)`) parce que le panneau défile et coupe ce qui dépasse. Contraste de l'accent sur le fond du panneau : 4,13 clair, 6,01 sombre. Un focus sur la carte d'annotation met aussi son passage en évidence dans le texte, sans faire défiler le texte (voir 3.2).
- **Mise en évidence** (carte d'annotation « courante ») : bordure `--accent`, fond `color-mix(in srgb, var(--accent) 8%, var(--bg))` (`--annotation-card-active-background`) ; texte 14,28 (clair) / 11,99 (sombre), citation 4,62 / 5,18, bordure sur le fond du panneau 4,08 / 5,80. Elle dure tant que le curseur est dans son passage ou que son texte est en modification, puis s'efface : recommandation, parce que « mise en évidence brève » n'est dite par la spécification que pour le passage (point de la section 9).
- **En modification** : même mise en évidence ; le texte laisse la place à une zone de texte (`<textarea>`, `resize: none`, une ligne au départ, hauteur qui suit le contenu), bordure `--border` 1 pt, coins `--radius-small`, fond `--bg`, texte `--ui-label-size`, anneau de focus commun en dedans ; dessous, la ligne d'aide `annotations-aide-edition` (`--ui-detail-size`, `--muted`). Le curseur est à la fin du texte. Entrée enregistre, Échap annule, Maj+Entrée enregistre aussi (aucun retour à la ligne ne se tape). Un clic ailleurs enregistre si le texte est non vide ; vide, il abandonne (recommandation du plan technique).
- **Vide** (carte d'annotation neuve, juste après « Annoter ») : en modification, zone de texte vide avec l'indication `annotations-texte-vide` (« Écrire l'annotation… ») ; la citation est déjà celle du passage ; le passage est en surlignage provisoire (3.3). Hauteur mesurée : 100 pt. « Vide » désigne aussi le panneau d'une note sans annotation (section 4.5).
- **Texte long** : aucune coupure du texte. Hauteurs mesurées pour 500 caractères (panneau de 220 / 306 / 340 pt) : français 401 / 284 / 264,5 pt ; allemand (mots longs) 518 / 323 / 284 pt ; emoji 401 / 303,5 / 264,5 pt ; arabe 381,5 / 264,5 / 245 pt ; japonais 752 / 518 / 479 pt ; 500 caractères sans espace 459,5 / 323 / 303,5 pt. Pour 5 000 caractères en français : 3 599 / 2 409,5 / 2 117 pt. Le panneau défile, la carte d'annotation reste atteignable ; une seule carte d'annotation dépasse alors la hauteur du panneau (451 pt à 600 de haut) dès 460 pt environ : c'est accepté, parce que couper le texte contredirait la règle « aucun texte tronqué » ; le bouton de suppression, en haut de la carte d'annotation, défile avec elle (il n'est pas collé).
- **Erreur** : une carte d'annotation n'a pas d'état d'erreur propre pour l'écriture de la note (l'enregistrement automatique suit le comportement des autres écritures de note, section 9 du plan de test). Pour une modification que Rust refuse (annotation disparue, passage devenu invalide) : le message d'erreur ordinaire s'affiche (`ui/src/app/messages.ts`, texte venu de l'erreur de Rust), la carte d'annotation reste en modification avec le texte tapé (rien n'est perdu), bordure `--danger` (contraste 5,21 clair, 3,13 sombre sur `--bg`, au-dessus du minimum de 3 pour un contour) et `aria-invalid="true"`. La couleur n'est pas le seul signal : le message dit la cause. Le texte de l'erreur n'est pas écrit dans la carte d'annotation.
- **Grisé** : aucun. Une carte d'annotation n'est jamais inactive (pas de note en lecture seule annotable). Le seul élément grisé de la fonction est l'entrée « Annoter » du menu (section 4.2).

## 3. Le passage annoté dans le texte

### 3.1 Aspect au repos

Trois variables ajoutées au thème, **toutes dérivées de variables existantes avec `color-mix`** (donc suivant le thème sans redéfinition sombre, règle du design system, § 2.1) ; aucune valeur de la palette des 10 couleurs n'est ajoutée ni changée ; aucun jeton ne manque.

- `--annotation-passage-background` : `color-mix(in srgb, var(--highlight) 35%, transparent)`. Fond jaune clair (251, 242, 209 sur `--bg` en clair ; 56, 50, 30 en sombre). Seul, ce fond est peu visible (rapport au fond de la note : 1,07 clair, 1,33 sombre) : il ne porte pas à lui seul la marque.
- `--annotation-passage-mark` : `var(--warning)`, trait de 2 pt sous le passage (`--annotation-mark-thickness`), dessiné par une ombre intérieure en bas (`box-shadow: inset 0 -2px 0`) et `box-decoration-break: clone` : le trait suit chaque ligne d'écran du passage, sans retour à la ligne forcé. Contraste du trait sur le fond de la note : **4,52 clair, 9,32 sombre** (au-dessus de 3 pour un élément graphique) ; sur le fond du passage : 4,21 et 7,00.
- Raison du choix : `--highlight` et `--highlight-current` servent déjà aux résultats de la recherche dans la note (`.cm-searchMatch` de `ui/src/style.css`) et à ceux de la fenêtre de recherche ; un passage annoté n'a donc pas le même rendu qu'un résultat de recherche : fond plus pâle (35 % au lieu de 100 %) **et** trait en bas. Un résultat de recherche posé sur un passage annoté garde son fond plein ; le trait reste visible dessous.

Forme : les coins ne sont pas arrondis (le fond suit les lignes), aucun décalage de ligne (le surlignage ne change pas l'interligne, mesuré : un paragraphe avec un passage de 300 caractères a la même hauteur qu'un paragraphe sans, 29,7 pt par ligne).

### 3.2 États

- **Survol** : fond à 45 % de `--highlight` (`--annotation-passage-hover-background`). Différence perceptible mais discrète en clair ; le curseur reste celui du texte. Contraste du texte 14,43 clair, 9,34 sombre ; texte gris d'une citation 4,66 / 4,03.
- **Mise en évidence** (clic sur une carte d'annotation, ou focus clavier sur elle) : fond `color-mix(in srgb, var(--highlight-current) 40%, transparent)` (`--annotation-passage-current-background`), avec le trait. Au clic sur une carte d'annotation, le texte défile jusqu'au passage et la mise en évidence s'efface en **2,4 s** (durée lue : `--entry-flash-duration`, celle de l'entrée de cahier mise en évidence ; l'animation `entry-flash` de `ui/src/style.css` sert de modèle, avec une variable alias `--annotation-flash-duration`). Avec « réduire les animations » : pas de fondu, le fond reste 2,4 s puis disparaît. Au focus clavier sur la carte d'annotation : mise en évidence tant que le focus y est, sans défilement du texte (parcourir cent cartes d'annotation ne fait pas sauter le texte) ; Entrée (modification) fait défiler le passage dans la vue. Contrastes de cet état : texte 12,79 clair / 7,86 sombre ; texte gris de citation ou de puce discrète 4,13 / 3,39 ; lien 3,65 / 3,80 : seuls ces gris et liens passent sous 4,5, dans un état de moins de 2,4 s.
- **Focus** : le passage n'a pas de focus propre (c'est du texte) ; la sélection de l'éditeur (`--accent` à 25 %) se pose par-dessus : texte 10,48 sur le fond clair du passage.
- **En attente** (juste après « Annoter », carte d'annotation vide ouverte) : fond de la mise en évidence, **sans** le trait. Le trait apparaît à la validation : c'est le signe visible que l'annotation est écrite. Si la carte d'annotation est abandonnée, le fond disparaît et le texte est celui d'avant.
- **Passage de la carte d'annotation en modification** : fond de la mise en évidence avec le trait.

### 3.3 Lisibilité sur les contenus (contrastes calculés, fond de repos à 35 %)

Contraste du texte du passage sur son fond, clair puis sombre :

- texte courant (`--text`) : 14,70 / 10,25 ;
- gras : même couleur, mêmes rapports ; titre : même couleur sur un fond plus haut (le fond suit la taille de la police) ; puce : la puce reste hors du passage (le passage commence au texte) ;
- citation (`--muted`) : 4,75 / 4,42 ; le sombre est à 0,08 sous 4,5 : à signaler à l'utilisateur, la valeur de `--muted` n'est pas à changer ici ;
- lien `[[…]]` (`--accent`) : 4,20 / 4,96 ; le clair est sous 4,5, mais le même lien sur le fond de la note seul est à 4,51 : tout fond coloré, même très léger, descend sous ce seuil. Pas de correction possible sans palette ou changement de `--accent` ;
- code en ligne (`--code`) : 6,18 / 5,60.

Vérifié visuellement dans WebKit (page d'essai, deux thèmes) : repos, survol, mise en évidence, en attente, sélection par-dessus, lien, gras, code, titre de niveau 1, citation, puce sur deux lignes, passage de 300 caractères sur quatre lignes : le fond et le trait suivent chaque ligne ; aucun texte n'est masqué.

### 3.4 Marques masquées

Les `==` et le renvoi `[^a-xxxx]` ne sont jamais montrés (même curseur dans le passage ; recommandation du plan technique, 3.2) ; la définition en fin de note est masquée de même. À l'œil, rien ne dit qu'un passage a des marques ; le curseur les saute. Aucune pastille ni icône d'annotation dans la marge ou à la fin du passage dans cette version (le trait et le fond suffisent, et le panneau montre la correspondance).

## 4. Le geste « Annoter »

### 4.1 Trois façons

- **Clic droit sur une sélection** : le menu de la sélection devient **unique** (module `ui/src/app/selection-menu.ts` proposé par le plan technique, qui remplace `createWritingAssistant` de `ui/src/app/writing-assistant.ts`) : Corriger, Reformuler, Résumer, un séparateur, puis **Annoter**. Il s'ouvre toujours seulement quand il y a une sélection (le comportement actuel : sans sélection, ou avec Alt, le menu du Mac s'ouvre : il porte copier, coller, orthographe). Conséquence : le critère « sans sélection, Annoter grisé » ne peut pas se voir dans ce menu ; il se voit dans la palette et au raccourci (4.4).
- **Palette de commandes** : « Annoter la sélection » (`commandes-annoter-la-selection`, `ui/src/state/commands.ts`), avec son raccourci montré.
- **Raccourci Cmd+Maj+M** : libre aujourd'hui (aucune occurrence dans `ui/src` ni dans `doc/specs`).

### 4.2 Entrée de menu

- **Texte** : « Annoter » (`annotations-annoter`). Icône : il n'y a aucune icône qui dise « annoter » dans `ui/src/components/base/icon.ts` (le design system, § 4, demande « une icône, un geste » ; `edit` dit déjà « Modifier », `note` dit une note) : **ajouter une icône `annotate`** à la famille des menus : une bulle de dialogue (contour carré avec une petite queue en bas à gauche) et une ligne de texte courte dedans, trait fin de `currentColor`, grille 24 sur 24, comme les autres. Raccourci écrit après le nom : « ⇧⌘M » (champ `shortcut` de `MenuEntry`).
- **Grisé** : l'entrée est grisée (`disabled`) quand la sélection n'est pas annotable. Raisons montrées dans le menu : plusieurs blocs, code, chevauchement, balisage coupé, emplacement non annotable. « Aucune sélection » et « contenu non annotable » ne se voient pas dans le menu (il n'est pas ouvert dans ces deux cas) ; leur texte sert à la palette et au raccourci.
- **Raison** : **deux endroits, le même texte.** (1) La bulle d'aide de l'entrée (le champ facultatif `help` de `MenuEntry` prévu par le plan technique, posé par `setHelp` de `ui/src/components/base/tooltip.ts`). Vérifié dans WebKit : un bouton grisé reçoit bien les événements `pointerover` dont la bulle se sert, la bulle vient donc au survol d'une entrée grisée. (2) Le pied du menu (`.context-menu-note`, déjà employé pour dire pourquoi l'aide à l'écriture est grisée, 16 rem de large au plus) : une entrée grisée n'est jamais atteinte au clavier (les flèches la sautent) et un lecteur d'écran ne lit pas sa bulle ; le pied du menu est donc la seule façon pour eux d'apprendre la raison. Le pied devient : raison de l'aide à l'écriture (si besoin), raison d'« Annoter » (si besoin), puis l'indication du menu du Mac. **À confirmer par l'humain** : la spécification dit « bulle d'aide » ; le pied est un ajout (section 9).
- **Dimensions du menu** (mesurées, 4 entrées, icône et raccourci) : largeur 202 pt (fr), 203 (en), 251 (de), 202 (es), 191 (it), 202 (pt-BR) sans pied ; **290 pt avec le pied** dans toutes les langues (le pied fait 16 rem au plus). Hauteur : 146 pt sans pied ; avec le pied de l'indication du Mac seule 184 pt ; avec une raison de plus : 199 pt (fr, en) ou 214 pt (de, es, it, pt-BR, raison sur deux lignes). Chaque entrée fait environ 34 pt de haut (au moins 32). Le menu reste dans la fenêtre de 900 × 600 (la fonction `place` de `ui/src/components/assembled/context-menu.ts` le recale).

### 4.3 Ouverture de la carte d'annotation vide

1. La sélection est ajustée (espaces de bord exclus du passage, recommandation du plan technique) ; le passage est surligné en attente (3.2).
2. Le panneau fait défiler la place de la nouvelle carte d'annotation dans la vue (la plus proche, sans recentrer) ; elle apparaît à sa place dans l'ordre des passages.
3. Le **focus va dans la zone de texte de la carte d'annotation**, curseur dedans ; l'éditeur perd le focus mais garde sa sélection.
4. **Entrée** : annotation non vide enregistrée, la carte d'annotation passe au repos, le focus retourne au texte, curseur juste après le passage. Texte vide ou fait d'espaces : abandon, comme Échap. **Échap** : abandon, passage non touché, focus retourné au texte, sélection de départ rendue ; aucune écriture ni version (plan de test, « Annotation abandonnée »).
5. Aucun message ne s'affiche à l'écran : l'annonce vocale (section 6) dit « Annotation ajoutée » à l'enregistrement.

### 4.4 Palette et raccourci quand « Annoter » n'est pas possible

La palette liste la commande dans tous les contenus (elle n'a pas de notion de grisé, `matchingCommands` de `ui/src/state/commands.ts`). Quand l'annotation est impossible, la commande et le raccourci **montrent la raison par un message d'information** (le même mécanisme que « Sélectionnez d'abord le texte à corriger », `noSelection` de `ui/src/state/writing-assist.ts` et `deps.show(…, "info")` dans `ui/src/app/writing-assistant.ts`) et ne touchent pas à la note. Dans un cahier de recherche, une carte mentale, un canvas ou un CRM : la commande est dans la liste, et le raccourci ne fait rien (la spécification : « Cmd+Maj+M ne fait rien », point de la section 9 : un message pour la palette seulement, silence pour le raccourci, ou un message pour les deux). Cmd+Maj+M dans un passage annoté ouvre sa carte d'annotation en modification (spécification 2.2).

Le menu natif « Édition » : recommandé de lui ajouter « Annoter la sélection » à côté de « Corriger la sélection » (`menus-annoter-la-selection`, `ui/src/state/app-menu.ts`), par cohérence avec les trois commandes d'écriture ; décision de l'humain (section 9).

### 4.5 Panneau vide

Une note annotable sans annotation (après la première lecture) : le panneau montre son titre (côte à côte) et, dessous, l'invite « Aucune annotation. Sélectionnez un passage, puis Annoter. » (`annotations-vide`), `--ui-label-size`, `--muted` (5,11 clair, 5,89 sombre sur le fond de la carte, 4,68 et 5,36 sur le fond du panneau), sans bouton ni icône, non cliquable. Hauteur mesurée du panneau vide avec son titre (panneau de 220 pt) : 86,5 pt (deux lignes en fr, en, es, it, pt-BR), **106 pt en allemand** (trois lignes) ; à 340 pt : 86,5 pt, sauf l'espagnol à 67 pt ; à 447 pt (colonne en bande, avec titre) : 67 pt, sauf l'allemand à 86,5 pt. En bande : sans titre (1.2).

## 5. Les textes (six langues : de, en, es, fr, it, pt-BR)

Aucun texte en dur. Un nouveau catalogue `locales/<langue>/annotations.ftl` dans les six langues (clés préfixées `annotations-`), plus une clé de palette dans `commandes.ftl` et, si l'humain le décide, une clé de menu natif. Paramètres Fluent : noms français. `useIsolating` est à faux dans `ui/src/i18n/translator.ts` : un passage de droite à gauche inséré dans une phrase n'est pas isolé ; le palliatif est `dir="auto"` sur la citation (mesuré, 2.3). Vocabulaire : un seul mot par notion, par langue : de « Anmerkung » / « Textstelle », en « annotation » / « passage », es « anotación » / « pasaje », it « annotazione » / « passaggio », pt-BR « anotação » / « trecho ». Les traductions ci-dessous sont des **propositions** à relire (je n'ai pas de relecteur natif) ; les mots d'interface repris (Corriger…, Return/Intro/Invio, Alt) suivent les catalogues existants (`locales/*/ecriture.ftl`, `claude.ftl`).

Le texte le plus long, mesuré en allemand, est la raison « chevauchement » (76 caractères) : deux lignes dans la bulle d'aide (352 pt, `--tooltip-max-width`). Mesures de place : voir 5.3.

### 5.1 Clés et texte français

- `annotations-annoter` : « Annoter » (entrée de menu).
- `commandes-annoter-la-selection` (dans `commandes.ftl`) : « Annoter la sélection » (palette).
- `annotations-titre` : « Annotations » (titre et nom du panneau).
- `annotations-vide` : « Aucune annotation. Sélectionnez un passage, puis Annoter. » (invite).
- `annotations-supprimer` : « Supprimer l'annotation » (nom et bulle du bouton).
- `annotations-carte` : « Annotation sur « { $passage } » » (nom accessible de la carte d'annotation).
- `annotations-texte` : « Texte de l'annotation sur « { $passage } » » (nom accessible de la zone de texte).
- `annotations-citation` : « « { $texte } » » (citation, avec espaces insécables à l'intérieur des guillemets).
- `annotations-texte-vide` : « Écrire l'annotation… » (indication de la zone de texte vide).
- `annotations-aide-edition` : « Entrée enregistre, Échap annule » (ligne d'aide de la modification, aussi description accessible de la zone de texte).
- `annotations-aide-carte` : « Entrée pour modifier » (description accessible de la carte d'annotation au repos, non montrée).
- Annonces pour lecteur d'écran (région `role="status"`) : `annotations-annonce-ajoutee` « Annotation ajoutée » ; `annotations-annonce-enregistree` « Annotation enregistrée » ; `annotations-annonce-supprimee` « Annotation supprimée » ; `annotations-annonce-retiree` « Annotation retirée avec son passage ».
- `annotations-dans-une-annotation` : « Dans une annotation » (résultat de recherche).
- Raisons de l'entrée grisée ou du message :
  - `annotations-refus-aucune-selection` : « Sélectionnez d'abord un passage à annoter » ;
  - `annotations-refus-plusieurs-blocs` : « Sélectionnez un passage dans un seul paragraphe » (texte de la spécification) ;
  - `annotations-refus-code` : « Le code ne s'annote pas » ;
  - `annotations-refus-chevauchement` : « Ce passage recoupe un passage déjà annoté » ;
  - `annotations-refus-contenu` : « Seule une note ordinaire s'annote » ;
  - `annotations-refus-balisage` : « La sélection coupe une mise en forme ou contient « == » » (si l'humain suit la recommandation du plan technique) ;
  - `annotations-refus-emplacement` : « Ce passage est dans un tableau, un lien ou l'en-tête » (clé de plus, que le plan technique n'a pas listée : il recommande de griser dans l'en-tête, un tableau, un commentaire et un lien).
- `menus-annoter-la-selection` (si l'humain l'accepte) : « Annoter la sélection ».

### 5.2 Les cinq autres langues

- **en** : « Annotate » ; « Annotate the Selection » ; « Annotations » ; « No annotations. Select a passage, then choose Annotate. » ; « Delete annotation » ; « Annotation on “{ $passage }” » ; « Text of the annotation on “{ $passage }” » ; « “{ $texte }” » ; « Write the annotation… » ; « Return saves, Esc cancels » ; « Press Return to edit » ; « Annotation added » ; « Annotation saved » ; « Annotation deleted » ; « Annotation removed with its passage » ; « In an annotation » ; « Select a passage to annotate first » ; « Select a passage within a single paragraph » ; « Code cannot be annotated » ; « This passage overlaps an annotated passage » ; « Only an ordinary note can be annotated » ; « The selection cuts through formatting or contains “==” » ; « This passage is in a table, a link or the header ».
- **de** : « Anmerken » ; « Auswahl anmerken » ; « Anmerkungen » ; « Keine Anmerkungen. Wähle eine Textstelle aus und wähle dann Anmerken. » ; « Anmerkung löschen » ; « Anmerkung zu „{ $passage }“ » ; « Text der Anmerkung zu „{ $passage }“ » ; « „{ $texte }“ » ; « Anmerkung schreiben… » ; « Return speichert, Esc bricht ab » ; « Zum Bearbeiten Return drücken » ; « Anmerkung hinzugefügt » ; « Anmerkung gespeichert » ; « Anmerkung gelöscht » ; « Anmerkung mit ihrer Textstelle entfernt » ; « In einer Anmerkung » ; « Wähle zuerst die Textstelle aus, die du anmerken möchtest » ; « Wähle eine Textstelle innerhalb eines einzigen Absatzes aus » ; « Code lässt sich nicht anmerken » ; « Diese Textstelle überschneidet sich mit einer bereits angemerkten Textstelle » ; « Nur eine gewöhnliche Notiz lässt sich anmerken » ; « Die Auswahl schneidet eine Formatierung durch oder enthält „==“ » ; « Diese Textstelle liegt in einer Tabelle, einem Link oder dem Kopfbereich ».
- **es** : « Anotar » ; « Anotar la selección » ; « Anotaciones » ; « Sin anotaciones. Selecciona un pasaje y elige Anotar. » ; « Eliminar anotación » ; « Anotación sobre «{ $passage }» » ; « Texto de la anotación sobre «{ $passage }» » ; « «{ $texte }» » ; « Escribe la anotación… » ; « Intro guarda, Esc cancela » ; « Pulsa Intro para editar » ; « Anotación añadida » ; « Anotación guardada » ; « Anotación eliminada » ; « Anotación quitada con su pasaje » ; « En una anotación » ; « Selecciona primero un pasaje que anotar » ; « Selecciona un pasaje dentro de un solo párrafo » ; « El código no se puede anotar » ; « Este pasaje se solapa con un pasaje ya anotado » ; « Solo una nota ordinaria se puede anotar » ; « La selección corta un formato o contiene «==» » ; « Este pasaje está en una tabla, un enlace o el encabezado ».
- **it** : « Annota » ; « Annota la selezione » ; « Annotazioni » ; « Nessuna annotazione. Seleziona un passaggio, poi scegli Annota. » ; « Elimina annotazione » ; « Annotazione su «{ $passage }» » ; « Testo dell'annotazione su «{ $passage }» » ; « «{ $texte }» » ; « Scrivi l'annotazione… » ; « Invio salva, Esc annulla » ; « Premi Invio per modificare » ; « Annotazione aggiunta » ; « Annotazione salvata » ; « Annotazione eliminata » ; « Annotazione rimossa con il suo passaggio » ; « In un'annotazione » ; « Seleziona prima un passaggio da annotare » ; « Seleziona un passaggio all'interno di un solo paragrafo » ; « Il codice non si può annotare » ; « Questo passaggio si sovrappone a un passaggio già annotato » ; « Si può annotare solo una nota ordinaria » ; « La selezione taglia una formattazione o contiene «==» » ; « Questo passaggio si trova in una tabella, in un link o nell'intestazione ».
- **pt-BR** : « Anotar » ; « Anotar a seleção » ; « Anotações » ; « Nenhuma anotação. Selecione um trecho e escolha Anotar. » ; « Excluir anotação » ; « Anotação sobre “{ $passage }” » ; « Texto da anotação sobre “{ $passage }” » ; « “{ $texte }” » ; « Escreva a anotação… » ; « Return salva, Esc cancela » ; « Pressione Return para editar » ; « Anotação adicionada » ; « Anotação salva » ; « Anotação excluída » ; « Anotação removida com o trecho » ; « Em uma anotação » ; « Selecione primeiro um trecho para anotar » ; « Selecione um trecho dentro de um único parágrafo » ; « Código não pode ser anotado » ; « Este trecho se sobrepõe a um trecho já anotado » ; « Somente uma nota comum pode ser anotada » ; « A seleção corta uma formatação ou contém “==” » ; « Este trecho está em uma tabela, um link ou no cabeçalho ».

Les paramètres sont nommés `{ $passage }` et `{ $texte }` dans les six langues (contrôle de `scripts/controle-textes.mjs`). Le plan technique cite `annotations-modifier` ; je le remplace par `annotations-carte` et `annotations-aide-carte` (nom et description séparés).

### 5.3 Place du texte le plus long (mesurée, WebKit, 13 pt sauf mention)

- **Allemand, invite du panneau vide** : trois lignes dans un panneau de 220 pt (le plus étroit), deux lignes à 340 et 447 pt. Aucune autre langue ne dépasse deux lignes.
- **Allemand, raisons dans la bulle** (352 pt de large) : 76 caractères (chevauchement), 72 (emplacement), 63 (balisage) : deux lignes ; les autres langues : une ou deux lignes (italien « Seleziona un passaggio all'interno… » 55 caractères et « Questo passaggio si trova… » 72 caractères : deux lignes ; français « La sélection coupe… » 55 caractères : deux lignes). Aucune raison ne dépasse deux lignes. Hauteur d'une bulle de deux lignes : 8 pt de marge + 2 × 19,5 pt.
- **Allemand, menu** : 251 pt de large sans pied (le plus large), 290 pt avec (le pied fixe la largeur) ; hauteur du pied avec deux raisons et l'indication du Mac : 214 pt de menu.
- **Allemand, zone de texte** : l'indication « Anmerkung schreiben… » fait 143 pt ; la place intérieure est de 167 pt dans un panneau de 220 pt (le plus étroit) : tient. La ligne d'aide d'édition (11 pt) tient sur une ligne dans toutes les langues, à 220 et 340 pt (mesuré).
- **Titre du panneau** : « Anmerkungen » et les autres : aucun débordement (mesuré à 220, 340 et 447 pt).
- **« Dans une annotation »** : le plus long est le français, 108 pt en texte de 11 pt (124 pt en pastille, mesuré avec le style de `.search-also`) ; allemand 102 pt. Voir 7 pour son emplacement.
- **Palette** : « Auswahl anmerken » (16 caractères) : le plus court de la famille des commandes de sélection ; aucun risque.

Reste à contrôler dans l'application réelle, dans les six langues, sans mesure possible aujourd'hui : les contrôles de `ui/e2e/languages-layout.spec.ts` et `ui/e2e/layout-overflow.ts`, dès que les textes existent.

## 6. Clavier et accessibilité

### 6.1 Ordre de Tab

Constat important (lu dans `ui/src/editor/editor.ts`, ligne 369, `indentWithTab`) : **dans le texte, Tab indente**, il ne sort pas de l'éditeur. La spécification dit « les cartes sont atteintes par Tab » ; c'est vrai de l'ordre du document, mais depuis le texte il faut d'abord sortir de l'éditeur par **Échap, puis Tab dans les 2 secondes** (mode « Tab pour sortir » natif de CodeMirror, vérifié dans `@codemirror/view` : Échap arme le mode pendant 2 s). Ordre :

1. Barre de mise en forme, étiquettes, **texte** (Tab indente).
2. Échap puis Tab : le **panneau** (région nommée) puis la **première carte d'annotation**, puis son **bouton « Supprimer l'annotation »**, puis la carte d'annotation suivante, et ainsi de suite (deux arrêts par carte d'annotation : pour 100 annotations, la centième est à 199 Tab de la première, calculé).
3. Liens entrants, notes proches, puis le plan (s'il est montré), puis la colonne Claude Code (ordre du document, inchangé).

Maj+Tab depuis la première carte d'annotation revient dans le texte. **Recommandations ajoutées** (la spécification et le plan de test ne les disent pas) : flèches haut et bas passent d'une carte d'annotation à l'autre (Début et Fin : première et dernière) en plus de Tab, parce que 199 Tab est inutilisable ; Échap sur une carte d'annotation au repos rend le focus au texte. Cmd+Maj+M dans un passage annoté reste le raccourci le plus court depuis le texte.

### 6.2 Rôles et noms

- **Panneau** : `<aside>` (rôle `complementary`) nommé par son titre (`aria-labelledby`, `annotations-titre`) ; le titre existe toujours dans le document, caché visuellement en bande.
- **Liste** : `<ul>` / `<li>` ; chaque carte d'annotation est un `div` `role="group"`, `tabindex="0"` posé par `reachable(…)` (`ui/src/components/base/reachable.ts`), nommé `annotations-carte` (« Annotation sur « le devis de mars » »), décrit par son texte et par `annotations-aide-carte` (`aria-describedby`). Un `group` focalisable plutôt qu'un `button` : la carte d'annotation contient un bouton (un bouton dans un bouton est invalide).
- **Zone de texte** : `<textarea>` nommée `annotations-texte`, décrite par la ligne d'aide d'édition.
- **Bouton de suppression** : `iconButton` (nom `annotations-supprimer`, bulle d'aide, `tabindex="0"` posé par le composant) ; dans le groupe de sa carte d'annotation, le lecteur d'écran dit le passage visé.
- **Annonce** : une région `role="status"` cachée visuellement (même technique que `.context-menu-state` de `ui/src/style.css` ; à factoriser en une classe utilitaire commune, voir 8) dit : annotation ajoutée, enregistrée, supprimée, retirée avec son passage (un passage effacé en tapant retire l'annotation : sans annonce, le lecteur d'écran ne saurait pas que la carte d'annotation a disparu).
- **Focus visible** : l'anneau commun de `ui/src/style.css`, en dedans (2.4), contraste 4,13 clair / 6,01 sombre sur `--side-panel`.

### 6.3 Retour du focus

Règle du projet (« le focus revient à l'élément d'origine », contrats du design system § 4.2) : après Entrée ou Échap dans une zone de texte, le focus retourne là où il était avant l'ouverture : le texte (curseur juste après le passage) si la modification a commencé par « Annoter » ou Cmd+Maj+M ; la carte d'annotation si elle a commencé par Entrée sur une carte d'annotation ou un clic dans la carte d'annotation. Après une suppression au clavier : le focus passe à la carte d'annotation suivante, ou à la précédente si c'était la dernière, ou au texte s'il n'en reste aucune. Après une suppression à la souris : le focus ne bouge pas. Un clic dans le texte d'une carte d'annotation au repos : voir le point de la section 9 (défilement vers le passage **et** modification).

### 6.4 Cibles et contrôle de tabulation

- Cible de clic minimale du projet : 32 pt (`--target-size`) : le bouton fait 32 × 32 pt (mesuré) ; la carte d'annotation entière est cliquable (au moins 69,5 pt de haut, mesuré) ; une entrée de menu fait environ 34 pt (mesuré, 146 pt pour quatre entrées avec ses marges).
- `scripts/controle-tabulation.sh` : le bouton vient de `iconButton` (déjà atteint par Tab) ; la carte d'annotation est un `div` créé avec `reachable(…)` sur sa ligne de création ; la zone de texte est un champ (atteint de lui-même) ; aucune ligne de plus dans `scripts/tabulation-exceptions.txt`. Test de contrat : les cartes d'annotation et les boutons sont dans `tabbable(…)` et rien dans `outOfTabOrder(…)` (`ui/test-support/contract.ts`).
- Le bouton de suppression d'une carte d'annotation ne doit pas modifier la carte d'annotation : Entrée sur le bouton supprime et ne passe jamais à la modification (l'événement ne remonte pas).

## 7. « Dans une annotation » dans la recherche

Un résultat trouvé par une annotation le dit : **une ligne de texte discrète au-dessus de l'extrait**, avec le style de `.search-type` de `ui/src/screens/search-window.css` (`--content-type-text-size`, `--muted`, 13 pt de haut avec l'écart de 2 pt, mesuré : +15 pt par résultat concerné) et `annotations-dans-une-annotation`. L'extrait est celui de l'annotation. Pourquoi pas une pastille comme « aussi proche par le sens » (`.search-also`) : cette pastille est déjà dans la rangée du titre, avec le dossier (jusqu'à 10 rem) et la date ; une seconde pastille de 100 à 124 pt (mesuré) étranglerait le titre dans la liste d'une fenêtre de 900 pt. Un résultat à la fois « aussi proche par le sens » et « Dans une annotation » garde la pastille d'en-tête et la ligne.

Fichier : `ui/src/screens/search-results.ts` (158 lignes, `resultElement` : une ligne de plus à côté de la ligne de type). Le volet d'aperçu à droite de la liste (`search-preview`) : voir le point de la section 9.

## 8. Composants du design system : réutilisés et à ajouter

### 8.1 Réutilisés (noms de `doc/developpement/design-system.md`)

- Variables du thème : `--bg`, `--side-panel`, `--selected`, `--border`, `--text`, `--muted`, `--accent`, `--warning`, `--danger` (erreur seulement), `--highlight`, `--highlight-current`, `--space-2xs` à `--space-2xl`, `--radius-small`, `--radius-medium`, `--ui-detail-size`, `--ui-small-size`, `--ui-label-size`, `--ui-line-height`, `--weight-strong`, `--target-size`, `--focus-ring-*`, `--entry-flash-duration`, `--tooltip-max-width`, `--context-menu-note-text-size`.
- Composants de base : **Bouton-icône** (`iconButton`, § 4.1), **Atteint par Tab** (`reachable`), **Icône** (`appIcon("trash")`), **Bulle d'aide** (`setHelp`), **Élément** (`h`). Le composant bouton fournit déjà `tabindex="0"`, nom, bulle et anneau.
- Composant assemblé : **Menu contextuel** (`components/assembled/context-menu.ts`) : l'entrée « Annoter » est un choix avec icône, séparateur et raccourci, comme les autres.
- Disposition : colonne d'édition (§ 5.1, « Colonnes d'édition ») : le panneau y est une zone de plus.
- Modèle d'allure : liens entrants (`.backlinks`, bande limitée en hauteur), plan de la note (`.outline`, trait de séparation et fond), colonne Claude Code (`.claude-column`, fond `--side-panel`, texte de 13 pt).

### 8.2 À ajouter (à documenter dans `doc/developpement/design-system.md` avant le code, avec leur contrat)

- **§ 2.1 et § 2.5, variables du thème** (aucune valeur de palette) : `--annotation-passage-background`, `--annotation-passage-hover-background`, `--annotation-passage-current-background`, `--annotation-passage-mark`, `--annotation-mark-thickness` (2px), `--annotation-card-hover-background`, `--annotation-card-active-background`, `--annotation-flash-duration` (= `--entry-flash-duration`), `--annotation-icon-size` (16px), `--annotations-panel-min-width` (220px), `--annotations-panel-share` (30 %), `--annotations-panel-max-width` (340px), `--annotations-band-max-height` (40 %). Les sept premières sont des `color-mix` ou des alias de variables existantes : elles suivent le thème sans redéfinition sombre. À faire valider par l'humain (voir 3.1).
- **§ 4.1, icône `annotate`** dans la famille des menus de `components/base/icon.ts` (bulle de dialogue avec une ligne de texte), avec son test de rendu et de dessin différent de tous les autres (`icon.browser.test.ts`).
- **§ 4.1, classe utilitaire « lu seulement par les lecteurs d'écran »** : la technique existe en copie dans `.context-menu-state` ; en faire une classe commune (cité dans le § 4.1 ou § 3 du design system) ; hors composant, parce que ce n'est pas une pièce réutilisable à elle seule. À décider (peut rester une copie locale de 7 lignes, au prix d'une seconde copie à faire converger ; le design system refuse les copies locales : recommandation, la factoriser).
- **§ 4.2, composant assemblé « Panneau des annotations »** (`components/assembled/annotations-panel.ts`, `.css`) : titre, liste de cartes d'annotation, invite, région d'annonce. Il reçoit des données déjà lues (liste ordonnée, état « pas encore lu », carte en modification éventuelle) et des rappels (aller au passage, enregistrer, abandonner, supprimer) ; il n'appelle ni Rust ni l'éditeur. Contrat à écrire (`annotations-panel.contract.browser.test.ts`, aides de `ui/test-support/contract.ts`) :
  - le panneau est nommé ; chaque carte d'annotation est nommée, décrite, atteinte par Tab ; chaque bouton est nommé avec sa bulle d'aide (`expectNamedButtons`) ;
  - Entrée sur une carte d'annotation la modifie ; Échap annule et rend le focus à l'origine ; Entrée enregistre ; Entrée sur le bouton de suppression supprime sans modifier ;
  - flèches haut et bas, Début, Fin (si retenus) ;
  - invite seulement après la première lecture (état « pas encore lu » sans invite) ;
  - relecture : une carte d'annotation en modification n'est pas recréée tant qu'elle est identique (le curseur et la position de défilement du panneau restent) ;
  - pas d'état grisé ; la règle « réponse tardive ignorée » ne s'applique pas au composant (il n'attend rien) : elle se teste sur la liaison de colonne (`ui/src/screens/note-annotations.ts`).
- **§ 4.2, menu contextuel : champ facultatif `help` de `MenuEntry`** (bulle d'aide d'un choix grisé) : changement d'un composant partagé, donc test du composant et ligne dans son contrat (« un choix grisé montre sa raison en bulle »), employé par 15 modules sans changement pour eux.
- **§ 5, disposition « colonne à deux zones »** : texte et panneau côte à côte à partir de 36 rem, panneau sous le texte (en bande, 40 % au plus) en dessous ; règle `@container` ; trois zones dans la fenêtre : listes latérales, colonnes (texte et panneau), plan, colonne Claude Code.
- **§ 6, catalogue vivant** : une section « Panneau des annotations » qui montre les états de 2.4 (repos, survol, focus clavier, mise en évidence, en modification, vide, citation longue, texte de 500 caractères, erreur) dans les deux thèmes, côte à côte et en bande ; et le passage annoté dans ses états (repos, survol, mise en évidence, en attente) sur texte, lien, gras, titre, citation, puce.

## 9. Maquettes

Notation : `▒` surlignage de passage annoté, `▓` mise en évidence, `⌫` bouton « Supprimer l'annotation », la hauteur du panneau en bande est la hauteur de son contenu au plus 40 % de l'enveloppe. Les maquettes ne sont pas à l'échelle exacte.

### 9.1 Les trois tailles de fenêtre (disposition par défaut : listes latérales montrées, une colonne)

900 × 600 : colonne de 430 pt, **en bande** (panneau 470 pt à gauche non dessiné) :

```text
┌ Courses × ─────────────────────── ☆ ◫ ┐
│ B I 🔗 H1 H2 H3 • 1.  🎤  ▣  ⧉  Enregistré│
│ [+ étiquette]                          │
│ # Compte rendu client                  │
│                                        │
│ Le client a refusé ▒le devis de mars▒  │   texte : 271 pt de haut
│ pour des raisons de budget.            │
│                                        │
│ ▒Premier point▒ du plan…               │
│ 57 mots · 335 caractères · 1 page      │
├────────────────────────────────────────┤   trait --border
│ ┌ « le devis de mars » ─────────── ⌫ ┐ │
│ │ Vérifier si c'est le prix ou le délai│ │   bande : 180 pt au plus
│ └──────────────────────────────────────┘ │   (défile)
│ ┌ « Premier point » ────────────── ⌫ ┐ │
│ │ À détailler.                        │ │
│ └──────────────────────────────────────┘ │
│ Liens entrants   Plan de lancement      │
└────────────────────────────────────────┘
```

900 × 600, listes cachées (Cmd+0) : colonne de 900 pt, **côte à côte**, panneau de 270 pt :

```text
┌ Courses × ──────────────────────────────────────────────────────────────┐
│ B I 🔗 H1 H2 H3 • 1.  🎤  ▣  ⧉                              Enregistré │
│                                                    │ Annotations        │
│          # Compte rendu client                     │ ┌─────────────────┐│
│                                                    │ │« le devis de m… ⌫││
│    Le client a refusé ▒le devis de mars▒ pour des  │ │Vérifier si c'est││
│    raisons de budget.                              │ │le prix ou le dél││
│                                                    │ └─────────────────┘│
│    ▒Premier point▒ du plan…                        │ ┌─────────────────┐│
│                                                    │ │« Premier point » ⌫││
│                                                    │ │À détailler.     ││
│ 57 mots · 335 caractères · 1 page                  │ └─────────────────┘│
└─────────────────────────────────────────────────────────────────────────┘
          texte 566 pt (zone 630 pt)                      panneau 270 pt
```

1100 × 700, listes montrées : colonne de 620 pt, **côte à côte**, panneau de 220 pt, zone de texte 400 pt (texte 336 pt) :

```text
┌ Courses × ───────────────────────────── ☆ ◫ ┐
│ B I 🔗 H1 H2 H3 • 1. 🎤 ▣ ⧉       Enregistré │
│ [+ étiquette]                                │
│                                │ Annotations │
│  # Compte rendu client         │┌───────────┐│
│  Le client a refusé ▒le devis  ││« le devis… ⌫│
│  de mars▒ pour des raisons     ││Vérifier si ││
│  de budget.                    ││c'est le prix│
│  ▒Premier point▒ du plan…      │└───────────┘│
│                                │┌───────────┐│
│                                ││« Premier… ⌫│
│                                ││À détailler.││
│                                │└───────────┘│
│ 57 mots · 335 caractères       │             │
│ Liens entrants   Plan de lancement           │
└──────────────────────────────────────────────┘
        zone 400 pt                  220 pt
```

1500 × 900, listes montrées : colonne de 1 020 pt, **côte à côte**, panneau de 306 pt, zone de texte 714 pt, texte centré de 608 pt de large :

```text
┌ Courses × ────────────────────────────────────────────────── ☆ ◫ ┐
│ B I 🔗 H1 H2 H3 • 1.  🎤  ▣  ⧉                       Enregistré    │
│ [+ étiquette]                                                      │
│                                                  │ Annotations     │
│         # Compte rendu client                    │ ┌─────────────┐ │
│                                                  │ │« le devis de │ │
│   Le client a refusé ▒le devis de mars▒ pour     │ │ mars »     ⌫│ │
│   des raisons de budget.                         │ │Vérifier si   │ │
│                                                  │ │c'est le prix │ │
│   ▒Premier point▒ du plan…                       │ └─────────────┘ │
│                                                  │ ┌─────────────┐ │
│                                                  │ │« Premier po…⌫│ │
│                                                  │ │À détailler.  │ │
│                                                  │ └─────────────┘ │
│ 57 mots · 335 caractères · 1 page                │                 │
│ Liens entrants   Plan de lancement                                 │
└────────────────────────────────────────────────────────────────────┘
```

Deux colonnes (900 × 600 listes cachées, 448 pt chacune) : chacune a sa bande de 180 pt au plus ; avec le plan (220 pt à droite) : le plan est à droite de la zone des colonnes, le panneau reste dans sa colonne, à gauche du plan.

### 9.2 La carte d'annotation, chaque état (panneau de 220 pt, carte d'annotation de 203 pt)

```text
Repos                         Survol (fond --selected 45 %)
┌───────────────────────┐     ┌───────────────────────┐
│ « le devis de mars » ⌫│     │ « Premier point »    ⌫│
│ Vérifier si c'est le  │     │ À détailler.          │
│ prix ou le délai.     │     └───────────────────────┘
└───────────────────────┘     

Focus clavier (anneau accent en dedans)   Mise en évidence (bordure accent, fond teinté)
┏━━━━━━━━━━━━━━━━━━━━━━━┓     ┌═══════════════════════┐
┃ « des raisons de b… ⌫┃     │ « le délai de livrai… ⌫│
┃ Source ?              ┃     │ Demander au client    │
┗━━━━━━━━━━━━━━━━━━━━━━━┛     │ quel délai…           │
                              └═══════════════════════┘

En modification                Neuve (vide)
┌═══════════════════════┐     ┌═══════════════════════┐
│ « une phrase très l… ⌫│     │ « le budget »        ⌫│
│ ┌───────────────────┐ │     │ ┌───────────────────┐ │
│ │Texte en cours de  │ │     │ │Écrire l'annotation│ │
│ │modification▏      │ │     │ └───────────────────┘ │
│ └───────────────────┘ │     │ Entrée enregistre,    │
│ Entrée enregistre,    │     │ Échap annule          │
│ Échap annule          │     └═══════════════════════┘
└═══════════════════════┘     

Texte long (500 caractères, français : 401 pt)   Erreur (bordure --danger)
┌───────────────────────┐     ┌═══════════════════════┐
│ « le devis de mars » ⌫│     │ « le budget »        ⌫│
│ Vérifier si le prix   │     │ ┌───────────────────┐ │
│ annoncé comprend bien │     │ │Texte non enregistré││
│ … (18 lignes)         │     │ └───────────────────┘ │
│                       │     │ Entrée enregistre…    │
└───────────────────────┘     └═══════════════════════┘
                              + message d'erreur ordinaire en haut à droite

Panneau vide (côte à côte)    Panneau vide (en bande, sans titre)
│ Annotations           │     │ Aucune annotation. Sélectionnez un passage,
│ Aucune annotation.    │     │ puis Annoter.
│ Sélectionnez un       │
│ passage, puis Annoter.│
```

Le bouton `⌫` est le bouton-icône de corbeille de 32 × 32 pt (« Supprimer l'annotation »).

### 9.3 Le menu de la sélection

```text
┌──────────────────────────────┐
│ ✓  Corriger                  │
│ ✎  Reformuler                │
│ ≡  Résumer                   │
│ ──────────────────────────── │
│ 💬 Annoter              ⇧⌘M  │   (grisé : texte --muted, bulle d'aide = raison)
│ Sélectionnez un passage dans │   pied : la raison (si grisé)
│ un seul paragraphe           │
│ Alt+clic droit : menu du Mac │
└──────────────────────────────┘
```

## 10. Points de la section 8 du plan de test qui touchent l'interface, et ce que le plan a oublié

Je ne tranche rien ; chaque ligne donne la recommandation de l'interface. Les points déjà classés « bloque » ou « pèse » dans `doc/changes/annotations/technical-plan.md` (section 7.2) ne sont pas répétés quand la recommandation de l'interface est la même.

### 10.1 Points du plan de test qui touchent l'interface

- **Entrée sur une carte d'annotation vide : enregistrer, abandonner ou refuser ?** Recommandation : abandonner, comme Échap, sans message (la carte d'annotation neuve disparaît, le texte du passage est comme avant). Texte de seulement des espaces : même chose. Une carte d'annotation existante dont on efface le texte puis Entrée : retour à l'ancien texte.
- **Comment taper un retour à la ligne dans une carte d'annotation ?** Recommandation : on ne le tape pas (Entrée enregistre, Maj+Entrée aussi) ; un texte collé avec des retours à la ligne les devient des espaces ; la ligne d'aide dit seulement « Entrée enregistre, Échap annule ».
- **Longueur et affichage du texte d'une annotation.** Recommandation : aucune coupure ; le panneau défile ; 5 000 caractères = 3 599 pt de carte d'annotation à 220 pt de panneau (mesuré, près de huit hauteurs du panneau à 600 de haut). Accepté parce que les alternatives (couper avec « Voir plus ») ajoutent un état, deux clés dans six langues et rompent « aucun texte tronqué ».
- **Entre « Annoter » et la validation, que contient le fichier ?** Recommandation d'interface : le surlignage en attente est un fond sans trait (3.2), pour que l'utilisateur voie que rien n'est encore écrit ; changement de note, fermeture de la colonne et sortie de l'application abandonnent ; un clic ailleurs valide si la carte d'annotation n'est pas vide.
- **Palette : commande grisée ou absente dans les types non annotables.** Recommandation : toujours dans la liste, message d'information qui dit la raison (4.4) ; pas de grisé.
- **« Annoter » dans l'en-tête, un tableau, un lien, une URL, un commentaire.** Recommandation : grisé avec la raison `annotations-refus-emplacement` ; clé de plus à ajouter au catalogue (la liste du plan technique n'en avait pas pour ce cas).
- **Position du curseur, marques visibles ou masquées.** Recommandation : toujours masquées (3.4). C'est ce qui évite un aspect différent selon le curseur et un passage plus large que son surlignage.
- **Annuler (Cmd+Z).** Recommandation d'interface : annuler « Annoter » retire d'un coup le surlignage et la carte d'annotation ; annuler une suppression rend la carte d'annotation à sa place ; l'annonce vocale (6.2) dit « Annotation ajoutée » ou « Annotation supprimée » pour ces deux cas aussi.
- **Texte d'annotation : Markdown rendu ou texte brut.** Recommandation : texte brut (le plan technique), confirmé par l'interface : un texte `**gras**` s'y voit tel quel, sans mise en forme ; la carte d'annotation n'a pas de rendu.
- **Liens et étiquettes dans le texte d'une annotation.** Aucun lien cliquable dans la carte d'annotation (texte brut).
- **Mot dans le contenu et dans une annotation (recherche).** Recommandation : « Dans une annotation » seulement quand le texte propre ne contient pas tous les mots ; l'extrait vient alors de l'annotation (7).
- **Réponse plus ancienne que le texte, deux colonnes.** Recommandation : relecture ; la carte d'annotation en modification n'est jamais recréée sans changement (contrat du panneau, 8.2) ; une carte d'annotation en modification dont l'annotation disparaît dans l'autre colonne se ferme et le texte tapé est perdu (message d'information `annotations-annonce-retiree`).
- **Types annotables (agenda 12, reporting).** Recommandation : exclus (section 1.4).

### 10.2 Ce que le plan de test a oublié (à ajouter à sa section 8)

- **Largeur de la colonne : en bande ou côte à côte.** Aucun critère n'écrit comment se comporte le panneau quand la colonne est étroite. Recommandation : section 1 de ce plan (seuil de 36 rem, panneau en bande de 40 % au plus). Vérifications : la fenêtre de 900 × 600 a la bande par défaut (listes montrées) ; passer de l'une à l'autre en ouvrant la colonne Claude Code ne perd ni la carte d'annotation en modification ni le défilement.
- **Panneau vide avant la première lecture.** À ajouter : « le panneau n'affiche pas "Aucune annotation" avant la première réponse » (test avec réponse retardée) ; la réponse retardée d'une note A reçue après l'ouverture de la note B ne montre ni l'invite ni la liste de A.
- **Sortir du texte au clavier.** Tab indente dans le texte (`indentWithTab`) : la spécification et le plan de test écrivent « Tab depuis le texte ». À corriger : Échap puis Tab. Choix de l'humain : une commande ou un raccourci pour aller au panneau (je ne le recommande pas : Cmd+Maj+M dans un passage et Échap puis Tab suffisent ; les flèches rendent le parcours de 100 annotations possible).
- **Clic dans le texte d'une carte d'annotation.** La spécification dit à la fois « un clic sur une carte : le texte défile jusqu'au passage » et « un clic dans le texte d'une carte le rend modifiable ». Recommandation : un clic sur la citation ou le bord fait défiler ; un clic sur le texte de l'annotation fait **les deux** (défile jusqu'au passage et passe en modification) ; Entrée sur une carte d'annotation fait la modification et le défilement dans la vue. À confirmer par l'humain.
- **Mise en évidence de la carte d'annotation : durée.** La spécification fixe « brièvement » pour le passage, rien pour la carte d'annotation. Recommandation : persistante tant que le curseur est dans le passage ou que la carte d'annotation est en modification ; 2,4 s pour le passage après un clic sur la carte d'annotation.
- **Clic droit sans sélection.** Il garde le menu du Mac ; « Annoter grisé sans sélection » (spécification 2.1) ne se voit donc que dans la palette et au raccourci. À écrire dans le plan.
- **Cmd+Maj+M refusé : message ou silence ?** « Cmd+Maj+M ne fait rien » (spécification) contre un message d'information qui dit pourquoi, seul retour possible pour qui n'a pas de souris. Recommandation : un message d'information.
- **Raison d'« Annoter » grisé : bulle seule ou bulle et pied du menu.** Recommandation : les deux (4.2) ; à confirmer.
- **Retour du focus et annonce vocale.** Aucun critère. Recommandation : sections 6.2 et 6.3.
- **Aperçu de la fenêtre de recherche.** Pour un résultat « Dans une annotation », l'aperçu (volet de droite, `search-preview`) montre le texte propre de la note, pas l'annotation : l'utilisateur ne verrait nulle part où est le mot cherché. Recommandation : l'aperçu affiche, en tête, l'annotation trouvée sous la ligne « Dans une annotation ». À décider (portée de plus : le champ `preview` du plan technique est partagé).
- **Impression, PDF, copie en texte mis en forme.** Le passage s'imprime comme du texte ordinaire (plan technique, section 4) : pas de surlignage à l'impression ; pas de panneau (la feuille d'impression ne montre que la note). À ajouter au plan de test.
- **Menu natif « Édition ».** « Annoter la sélection » y est-il ? Recommandation : oui, par cohérence avec Corriger, Reformuler, Résumer la sélection. À décider.
- **Texte de droite à gauche, emoji, idéogrammes.** Prévus par la section 9 du plan de test ; mesurés ici (section 11) : aucune coupure d'un caractère composé ; le sens d'écriture est celui du contenu (`dir="auto"`).
- **Réduire les animations.** Mise en évidence sans fondu (3.2) ; à ajouter à la section 9 du plan.
- **Note à fins de ligne et en-tête** : sans effet sur l'interface.

## 11. Cas pires chiffrés

Mesurés dans WebKit sur le gabarit (sauf indication), panneau de 220 pt (le plus étroit), 306 pt (1 500 × 900, listes montrées) et 340 pt (maximum). Hauteur utile du panneau côte à côte : 451 pt (600 de haut), 551 (700), 751 (900).

- **Annotation de 500 caractères** (hauteur de la carte d'annotation, 220 / 306 / 340 pt) :
  - français : 401 / 284 / 264,5 pt (18 / 12 / 11 lignes) ;
  - allemand, mots longs : 518 / 323 / 284 pt (24 / 14 / 12 lignes) : à 220 pt, plus haute que le panneau de 600 de haut (451 pt) ;
  - emoji : 401 / 303,5 / 264,5 pt ; arabe : 381,5 / 264,5 / 245 pt (texte à droite) ; japonais : 752 / 518 / 479 pt ;
  - 500 caractères sans aucune espace : 459,5 / 323 / 303,5 pt (coupe par `overflow-wrap: anywhere`, aucun débordement horizontal).
  - Effet : une carte d'annotation de cette taille occupe presque tout le panneau ; le défilement du panneau suffit, la carte d'annotation reste atteinte au clavier (focus sur la carte) et le bouton, en haut, défile avec elle.
- **Annotation de 5 000 caractères** (français) : 3 599 / 2 409,5 / 2 117 pt ; 182 / 121 / 106 lignes.
- **Passage de 300 caractères** : citation sur une ligne dans tous les cas (69,5 pt de carte d'annotation) ; dans le texte, selon la largeur du texte (hauteur d'une ligne 29,7 pt) :
  - 608 pt (texte plein) : 4 lignes, 119 pt ; 336 pt (1 100 × 700, listes montrées) : 8 lignes, 238 pt ; 292 pt (colonne de 576 pt) : 9 lignes, 267 pt ; 246 pt (colonne en bande de 310 pt) : 11 lignes, 327 pt.
- **Passage de 800 caractères** : 608 pt : 11 lignes, 327 pt ; 336 pt : 20 lignes, 594 pt ; 292 pt : 24 lignes, 713 pt ; 246 pt : 29 lignes, 861 pt. À 336 pt (1 100 × 700) le passage fait plus que la hauteur de la zone de texte (451 pt moins le bandeau) : au clic sur la carte d'annotation, le défilement aligne le **début** du passage en haut de la vue (recommandation : début aligné quand le passage est plus haut que la vue ; centré sinon). Le surlignage couvre toutes les lignes sans masquer le texte (vérifié visuellement, 300 caractères sur quatre lignes).
- **Note de 100 annotations** : hauteur de la liste 7 790 pt à 306 et 340 pt de panneau (17,3 hauteurs de panneau à 600 de haut), 9 740 pt à 220 pt (21,6 hauteurs), avec des textes d'une ligne ; 100 cartes d'annotation dans le DOM. Les temps (ouverture, clic sur une carte lointaine, frappe, 101e annotation) ne sont **pas mesurés** : le panneau n'existe pas ; ils se mesurent selon la section 9 du plan de test (`scripts/mesure-performance.sh --attendre-calme`). Point à surveiller : redessiner les 100 cartes d'annotation à chaque réponse de lecture ; le contrat du panneau demande de ne redessiner que ce qui change (plan technique, 7.1).
- **Allemand dans 900 × 600** : les chiffres de 5.3 ; en bande à 430 pt de colonne (listes montrées), l'invite allemande tient sur une ou deux lignes (mesuré à 447 pt : deux lignes, 86,5 pt avec titre ; sans titre : 56 pt) ; dans un panneau de 220 pt : trois lignes, 106 pt avec titre ; le menu de sélection fait 251 pt de large sans pied, 290 avec ; la bulle de la raison la plus longue : deux lignes.
- **Écriture de droite à gauche** : mesurée avec de l'arabe (500 caractères : 381,5 pt à 220 pt de panneau) et un texte arabe cité : la carte d'annotation garde sa disposition (bouton à droite), la citation et le texte s'alignent à droite, l'ellipse est à gauche. Dans le texte de la note, le sens d'écriture est celui de l'éditeur (non mesuré ici).
- **Emoji** : une suite de 12 « femme informaticienne » (émoji composé) dans la citation d'un panneau de 220 pt : coupée proprement au bord d'un emoji entier, suivie de « … » (mesuré). Une annotation de 500 caractères d'emoji : 401 pt à 220 pt.
- **Japonais** : 500 caractères : 752 pt à 220 pt de panneau (36 lignes) ; plus haut que tout le panneau de 900 de haut (751 pt) : le panneau défile.

## 12. Risques majeurs

- **Colonne étroite** : à la taille de fenêtre la plus petite avec les réglages par défaut, le panneau est en bande de 180 pt au plus : une seule carte d'annotation de plus de 3 lignes ne s'y voit qu'en défilant. Mesuré, accepté ; si l'usage montre que c'est trop peu, la limite de 40 % est une variable.
- **Menu unique de la sélection** : changement d'un composant et d'un module partagés (`MenuEntry.help`, remplacement de `createWritingAssistant`) ; le menu de l'aide à l'écriture doit garder ses états (grisé tant que l'assistant ne répond pas, pied « Alt+clic droit »).
- **Tab dans le texte** : sans la recommandation « flèches » (6.1), le panneau de 100 annotations est impraticable au clavier (199 Tab).
- **Contraste des liens sur un passage** (4,20 en clair, mesuré) : inévitable sans changer `--accent` ; à signaler à l'utilisateur.
- **Contraste du gris** (`--muted`) en sombre sur un passage survolé (4,03) et en évidence (3,39) : états brefs, à signaler.
- **Aucun chiffre de performance** : tant que le panneau n'existe pas.

## 13. Points à trancher par l'humain avant l'écriture du code

Ils bloquent des choix d'interface ; je ne les ai pas tranchés :

- **Passage sur plusieurs lignes d'écran d'un même paragraphe** : la maquette et les mesures supposent que le passage reste sur un seul paragraphe, pas forcément sur une seule ligne d'écran (le trait suit chaque ligne). Le plan technique restreint à une seule ligne de texte du fichier : une ligne de fichier peut faire plusieurs lignes d'écran ; ce n'est pas la même chose, et la formule du plan technique laisse un doute (`doc/changes/annotations/technical-plan.md`, 7.2).
- **Raison d'« Annoter » grisé** : bulle seule (spécification) ou bulle et pied du menu (recommandation).
- **Message à Cmd+Maj+M refusé**, **mise en évidence de la carte d'annotation**, **clic dans le texte d'une carte d'annotation**, **flèches dans le panneau**, **aperçu de la recherche**, **menu natif « Édition »** : recommandations en 10.
- **Jetons de surlignage** (3.1) et **icône `annotate`** (4.2) : validés le 08/12/2026 (maquette `maquette.html`, icône A).
- **Largeur** : minimum 220, maximum 340, seuil de 36 rem, bande de 40 % : validés le 08/12/2026 (maquette `maquette.html`).

Rien d'autre ne bloque la conception de l'interface.
