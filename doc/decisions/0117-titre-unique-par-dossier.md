# 0117 : un titre est unique dans son dossier

Date : 28/11/2026. Fiches voisines : 0090 (renommer un contenu, en partie remplacée : voir plus bas), 0057 et 0091 (le CRM et son dossier de fiches), 0104 (l'agenda 12).

## Contexte

Deux notes pouvaient porter le même titre dans le même dossier (deux « Cahier de recherche », trois « Sans titre » dans la liste) : seul le nom de fichier recevait un suffixe (`-2`, `-3`) ; le titre affiché restait identique. Obsidian ne permet pas deux notes de même nom dans un dossier et numérote. Demande de l'utilisateur : un titre est unique dans son dossier, par les mêmes règles à l'écran et dans les outils des IA.

## Décision

- **Le numéro** : un titre pris reçoit le premier numéro libre, séparé par une espace : « Cahier de recherche 2 », « Cahier de recherche 3 »… C'est la convention déjà employée pour un dossier pris (`Nom 2`, comme le Finder, `Folder::deduplicated`), pas le suffixe `-2` du nom de fichier. Le titre numéroté donne ensuite son nom de fichier comme tout titre (`cahier-de-recherche-2.md`).
- **La comparaison** est celle du nom de fichier : sans tenir compte des majuscules, des accents ni de la ponctuation (« Idée », « IDEE » et « idée ! » sont le même titre). C'était déjà la règle du nom de fichier du titre, qui est d'ailleurs la clé de comparaison. Sont pris : le titre affiché de chaque contenu du dossier, et le nom (sans extension) de chaque fichier, même quand son titre est autre (une note `cahier-2.md` titrée « Cahier » prend « Cahier » et « Cahier 2 »). Le numéro cherché est donc libre à la fois comme titre et comme nom de fichier.
- **Le dossier est le seul périmètre** : le même titre reste permis dans deux dossiers. Un CRM et un agenda 12 prennent aussi, comme noms pris, ceux des sous-dossiers du dossier d'arrivée (leur dossier de fiches ou d'événements s'y confondrait). Les doublons déjà présents ne sont pas renommés d'office.
- **Tous les types** : note, carte mentale, cahier de recherche, canvas (dont le titre est le nom du fichier), CRM, agenda 12. Une note sans titre `#` n'est pas réécrite : seul son nom de fichier change (« Compte rendu 2 »). Une note neuve vide n'a pas de texte : son numéro est celui de son nom (`sans-titre-2.md`) et s'affiche « Sans titre 2 ».
- **Les gestes concernés** : créer (note vide, avec un texte, depuis un modèle, carte mentale, cahier de recherche, canvas, CRM, agenda 12, note des favoris), renommer (« Renommer… » et outil `rename_note`), déplacer (écran, glisser, outil `move_note`), restaurer de la corbeille. Une seule règle, dans le domaine (`unique_title`) ; les cas d'usage `CreateNote`, `CreateCanvas`, `CreateCrm`, `RenameNote`, `MoveNote`, `Trash` l'appellent, donc l'écran et les outils MCP ne diffèrent jamais.
- **Renommer** (remplace en partie la fiche 0090) : un titre déjà pris n'est plus refusé (`TitleTaken` disparaît), il reçoit un numéro, comme à la création. Un titre vide reste refusé. Le titre numéroté est celui que rend le renommage (écran et outil) ; un CRM dont le dossier de fiches serait pris prend aussi un numéro.
- **Une note neuve reste reconnue** : « Sans titre 2 » est le titre affiché de `sans-titre-2.md` ; la reconnaissance reste celle du nom de fichier (`FileName::is_untitled`), l'application renomme la note à partir de sa première ligne. Le chantier multilingue garde sa liste unique des noms « sans titre » : le numéro se lit toujours après le nom par défaut (`FileName::untitled_number`), quelle que soit la langue.

## Ce qui n'est pas couvert

- **La frappe** : un titre tapé dans l'éditeur (ou écrit par un outil d'édition de texte) qui reprend le titre d'une autre note du dossier ne change que le nom de fichier (`-2`), comme avant : réécrire la ligne du titre sous le curseur pendant qu'on tape serait pire que le doublon. Le doublon se règle par « Renommer… ».
- **Les fiches d'un CRM** (personne, entreprise, projet, action) et **les événements d'un agenda 12** ne sont pas des contenus titrés par l'utilisateur dans un dossier : ils gardent leurs règles (noms de fichier uniques dans leur sous-dossier, titres répétables : deux « Salon » dans deux mois, deux homonymes). **La note du jour** est unique par construction (un nom daté, une par jour). Il n'existe pas de « Dupliquer » dans l'application ; une duplication future appellera la même règle.
- **Importer un modèle ou un dossier hors de l'application** (fichiers copiés à la main) : rien n'est renommé d'office.
