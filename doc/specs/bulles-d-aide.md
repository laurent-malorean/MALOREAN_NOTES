# Bulles d'aide

Spécification fonctionnelle (30/11/2026), tirée de la section « 5. Cohérence d'ensemble » du rapport d'audit de l'interface (« Icônes sans libellé : à doter d'une bulle d'aide avec le raccourci clavier »), demandée par l'utilisateur. Ce document se lit seul. Décision : fiche 0136.

## 1. Besoin

Beaucoup de boutons n'ont qu'une icône (Gras, Italique, Focus, micro, panneaux latéraux…). Leur nom n'était donné que par l'infobulle native de macOS, qui arrive tard, sans mise en forme, et pas du tout au clavier ; le raccourci y était collé au nom (« Gras (Cmd+B) »). On veut, sur chaque bouton-icône, une vraie bulle qui dit le nom de l'action à gauche et son raccourci à droite (« Gras ⌘B »).

## 2. Comportement

- **Au survol** d'un bouton qui a un nom d'aide, la bulle apparaît après un court délai (0,4 s). **Au focus clavier** (Tab, flèches d'une barre d'outils), elle apparaît tout de suite. Une seule bulle à la fois.
- **Contenu** : le nom de l'action, à gauche ; son raccourci à droite, écrit avec les symboles du Mac (⌘ Commande, ⇧ Majuscule, ⌥ Option, ⌃ Contrôle : « ⌘B », « ⌃⌘F »), dans la même liste de raccourcis que la barre des menus et la palette de commandes. Un bouton sans raccourci n'a que son nom. Si l'utilisateur change le raccourci de la saisie vocale, la bulle montre le nouveau.
- **Forme** : une petite bulle à fond contrasté (claire sur le thème sombre, foncée sur le thème clair, couleurs du thème), avec une flèche vers le bouton. Elle se place **sous** le bouton, ou **au-dessus** s'il n'y a pas la place dessous ; elle est décalée pour ne jamais sortir de la fenêtre, la flèche restant en face du bouton.
- **Disparition** : à la sortie de la souris, au clic, à la frappe d'une touche, à Échap, quand le bouton perd le focus ou disparaît ou est grisé par un changement d'état. Échap ne ferme que la bulle quand elle est montrée (rien d'autre ne réagit à cette touche).
- **Rien ne change pour le reste** : la bulle ne reçoit aucun clic (le clic passe au bouton), survoler ou focaliser un bouton ne déplace pas le focus ni la sélection de l'éditeur, les actions et les raccourcis sont ceux d'avant.
- **Lecteur d'écran** : la bulle est un élément `role="tooltip"` relié au bouton (`aria-describedby`) pendant qu'elle est montrée ; le nom accessible du bouton ne se perd jamais (un bouton qui n'a ni texte ni `aria-label` reçoit son nom d'aide comme `aria-label`).
- **L'infobulle native de macOS ne double pas la bulle** : pendant que la bulle est montrée (et dès que le pointeur entre), le `title` du bouton est retiré, puis rendu à la sortie.

## 3. Quels contrôles

Tout contrôle de l'interface qui porte un nom d'aide (attribut `title`) a la bulle : c'est un mécanisme unique, branché une fois pour toute la fenêtre. Un nom d'aide peut être seul (« Nouvelle conversation ») ou accompagné d'un raccourci (attribut `data-shortcut`, écrit par l'aide `setHelp`). Le raccourci vient de la liste des commandes, jamais recopié dans un texte.

Reçoivent leur raccourci : la barre de mise en forme (Gras, Italique, Lien, Titres, Listes, Micro, Insérer la date, copies), le bloc d'outils d'affichage (Focus, Plan, Machine à écrire, Plein écran, Claude), le bouton des panneaux latéraux (⌘0), le micro, le bouton qui masque la colonne Claude.

Garde : un test parcourt l'interface montée (note, cahier, canvas, carte mentale, CRM, agenda, réglages, recherche, colonne Claude) et refuse tout bouton sans texte visible qui n'aurait pas de nom d'aide.

## 4. Vérifié

Tests de l'écran (survol, focus, délai, placement, disparition, `title` retiré puis rendu, nom accessible, thèmes clair et sombre), parcours `bulles-d-aide` (Gras : « Gras » et « ⌘B » ; focus clavier ; Échap), parcours d'inventaire des boutons-icônes, scénario de l'essai de l'application réelle.
