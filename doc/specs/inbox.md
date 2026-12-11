# Inbox

Spécification fonctionnelle rédigée le 10/12/2026 avec l'utilisateur ; **le fonctionnement est validé par l'utilisateur le 10/12** (questions et réponses du jour). **Les écrans sont validés le 10/12** sur leur maquette (§ 9). Le format des fichiers sera décrit dans `doc/format/inbox.md`, seule référence sur ce point. Ce document se lit seul.

## 1. Idée

Jeter vite, sans réfléchir à leur place, ce qu'on veut garder : un petit texte, une adresse web, une image, un PDF. Puis **dépiler l'Inbox** : chaque élément est coupé de l'Inbox et collé dans la note où il doit aller ; collé, il quitte l'Inbox. Le but est une Inbox vide.

## 2. Vocabulaire

- **Inbox** : la fonction et son contenu, une seule par espace de travail. Écrit « Inbox » dans les six langues de l'application.
- **Élément** (de l'Inbox) : une chose jetée dans l'Inbox. Il est d'une de ces quatre sortes : **texte**, **adresse web**, **image**, **PDF**.
- **Aperçu** (d'un élément) : la petite carte qui montre un élément dans la liste de l'Inbox (§ 7).
- **Couper** un élément : le préparer pour le coller dans une note ; il reste dans l'Inbox tant qu'il n'est pas collé (§ 8.2).

Ces mots entrent dans `doc/ontology.md` avant le code.

## 3. Principes

- **Une seule Inbox par espace de travail.** Elle n'existe pas d'office : on l'active dans les réglages de l'espace de travail.
- **Chaque élément est un fichier de l'espace de travail**, lisible hors de l'application : un texte est une note Markdown, une image et un PDF sont leur fichier.
- **Un élément ne sort de l'Inbox que par un geste de l'utilisateur** : collé dans une note, ou supprimé.
- **Les IA ajoutent, elles ne dépilent pas** : choisir où va un élément est le travail d'un humain (§ 10).

## 4. Activation et réglages (par espace de travail)

- Dans les réglages, une catégorie « Inbox », propre à l'espace de travail ouvert, avec **Activer l'Inbox**. **Désactivée par défaut.**
- Le dossier de l'Inbox est **`inbox/`**, à la racine de l'espace de travail. Son nom **n'est pas modifiable**.
- Désactiver l'Inbox ne supprime aucun élément ; la réactiver les retrouve.

## 5. Place dans l'interface

- L'Inbox a son entrée dans la barre latérale, **juste sous Favoris**.
- À côté de l'entrée, **un compteur** donne le nombre d'éléments dans l'Inbox ; pas de compteur quand elle est vide.
- Si l'Inbox n'est pas activée, l'entrée ouvre les réglages sur la catégorie « Inbox ».
- Le dossier `inbox/` **ne se montre pas dans l'arbre des dossiers** (comme celui de l'IN/OUT) : on passe par l'entrée « Inbox ».

## 6. Ajouter un élément

### 6.1 Les gestes

- **Écrire** : un champ en haut de l'écran de l'Inbox, où l'on tape ou colle un texte ; un bouton « Ajouter » et ⌘ Entrée l'ajoutent comme élément texte. Le texte est du Markdown (titres, listes, graphes… comme dans une note).
- **Coller** dans l'écran de l'Inbox :
  - un texte qui n'est qu'une adresse web devient un élément **adresse web** ;
  - un autre texte devient un élément **texte** ;
  - une image (capture d'écran, image copiée) devient un élément **image** ;
  - un fichier image ou PDF copié dans le Finder devient un élément **image** ou **PDF**.
- **Glisser** un ou plusieurs fichiers depuis le Finder sur l'écran de l'Inbox.

### 6.2 Fichiers acceptés

- **Images** (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) et **PDF** : l'élément est une copie du fichier.
- **Fichiers `.txt` et `.md`** : leur contenu devient un élément **texte** (Markdown), qu'on ouvre et modifie comme les autres.
- Tout autre fichier est **refusé**, avec un message qui le nomme ; les autres fichiers du même geste sont ajoutés.
- Il n'y a **aucun ajout depuis l'extérieur de l'application** (ni raccourci global, ni menu « Partager » du Mac) ; seules les IA ajoutent sans passer par l'écran (§ 10).

### 6.3 Moment d'arrivée

Chaque élément garde **le moment de son ajout**, qui le range dans sa semaine (§ 9.1).

## 7. Aperçu d'un élément

- **Texte** : les trois premières lignes.
- **Adresse web** : l'image, le titre et les trois premières lignes de la page (son résumé, à défaut le début de l'article), et le nom du site.
  - L'application lit la page sur Internet **une seule fois, à l'ajout**, et garde sur le disque le titre, le résumé, le nom du site et **une copie de l'image** : l'aperçu ne dépend plus du site ensuite.
  - Si la page ne se lit pas (site qui bloque, réseau absent), l'aperçu montre **seulement l'adresse**, sans message d'erreur.
- **Image** : l'image en vignette.
- **PDF** : la première page en vignette et le nom du fichier.

## 8. Les gestes sur un élément

### 8.1 Ouvrir

Un clic ou Entrée ouvre l'élément en grand, pour voir exactement ce qu'il est avant de décider où le mettre :

- **texte** : ouvert en grand, mis en forme, **modifiable** ;
- **adresse web** : ouverte dans le navigateur ;
- **image** : affichée en grand ;
- **PDF** : ouvert dans le lecteur de PDF de l'application.

### 8.2 Couper puis coller

- On **coupe** un seul élément à la fois (bouton « Couper » de l'élément, ou ⌘X sur l'élément choisi). Il est marqué « coupé » dans la liste, **mais il reste dans l'Inbox**.
- On va dans une note et on **colle** (⌘V) : ce qui arrive dans la note dépend de la sorte de l'élément :
  - **texte** : le texte lui-même ;
  - **adresse web** : un lien, avec le titre de la page comme texte (l'adresse si la page n'a pas été lue) ;
  - **image** ou **PDF** : le fichier devient une pièce jointe de la note, et son lien est inséré (l'image s'affiche comme une image collée).
- **Collé, l'élément quitte l'Inbox** : il n'y est plus, et le compteur baisse.
- **Où coller** : dans une note, toutes les sortes ; dans la zone de saisie d'une entrée de cahier de recherche, un texte ou une adresse web seulement (une image ou un PDF y est refusé avec un message, l'élément reste dans l'Inbox). Ailleurs, coller ne prend rien dans l'Inbox.
- **Coupé sans être collé** : il reste dans l'Inbox. Couper un autre élément ou copier autre chose lui retire sa marque « coupé ».
- **Pas d'annulation du collage** : ⌘Z dans la note retire ce qui a été collé, mais l'élément ne revient pas dans l'Inbox.

### 8.3 Supprimer

L'élément va à la corbeille, sans confirmation ; un bandeau « Annuler » le remet (comme le retrait d'un favori).

## 9. Écrans

Validés par l'utilisateur le 10/12/2026 sur la maquette `doc/changes/inbox/maquette.html` (thèmes clair et sombre, fenêtres de 900×600, 1100×700 et 1500×900, élément coupé, fichiers glissés, fichier refusé, après suppression, état vide ; ouverture d'un texte et d'une image ; collage de chaque sorte ; réglages ; dossier caché). La liste est centrée, large de 860 points au plus. Les boutons « Couper » et « Supprimer » d'une carte apparaissent au survol et au focus clavier. Le compteur de la barre latérale est une pastille grise. Un texte s'ouvre dans la fenêtre d'action du design system, modifiable sur place et enregistré au fil de la frappe, avec « Supprimer » et « Couper » en pied ; une image s'ouvre en grand sur fond noir. Un collage réussi est confirmé par une notification verte qui donne le nombre d'éléments restants.

### 9.1 Écran de l'Inbox

Il s'ouvre dans la zone de contenu par l'entrée « Inbox » de la barre latérale. De haut en bas :

- le titre « Inbox » et le nombre d'éléments ;
- le champ « Écrire » (§ 6.1) ;
- la liste des éléments, **groupée par année puis par semaine** (semaine du lundi au dimanche), **la semaine en cours en premier**, puis la précédente, et ainsi de suite ; dans une semaine, le plus récent en haut ; une semaine sans élément n'apparaît pas ;
- un élément : son aperçu (§ 7), son moment d'ajout, et ses boutons « Couper » et « Supprimer » ;
- **état vide** : un texte qui dit que l'Inbox est vide et comment y jeter quelque chose.

### 9.2 Détails tranchés à la réalisation des écrans (11/12/2026)

- **En-tête d'une semaine** : « Semaine 50 », ses jours écrits par la langue de l'interface (« 7–13 décembre », « 30 novembre – 6 décembre » ; la maquette écrivait « 7 au 13 décembre »), la marque « cette semaine » pour la semaine en cours, puis son nombre d'éléments. Les semaines sont celles de la norme ISO 8601 (l'année d'une semaine est celle de son jeudi). Rust donne pour chaque semaine son numéro, son lundi, son dimanche et si c'est la semaine en cours (lue à son horloge, comme « aujourd'hui » du CRM) ; l'écran ne recalcule aucune semaine, il écrit seulement les jours dans la langue de l'interface.
- **Moment d'ajout** d'une carte : « aujourd'hui, 08:15 », « hier, 18:30 », sinon le jour et l'heure (« mardi 8 déc., 18:30 ») ; l'année s'y ajoute pour une autre année.
- **Une adresse web** dont la page n'a pas été lue (titre absent) : l'adresse seule et « Aperçu indisponible ».
- **La lecture de la page** (11/12/2026, fiche `doc/decisions/0186-apercu-d-une-adresse-web-lu-a-l-ajout.md`) : seule une adresse collée (ou donnée par une IA) est lue, jamais un texte écrit dans le champ « Écrire » ; l'ajout attend la lecture (5 secondes au plus pour la page, autant pour son image) sans figer l'écran, puis l'élément paraît complet ; le titre, le résumé (environ trois lignes) et le nom du site viennent des balises de la page, à défaut de son titre, du début de l'article et du nom du site ; l'image est copiée si c'est un PNG, un JPEG, un GIF ou un WebP. Aucun cookie, et jamais une adresse du Mac ou du réseau local.
- **Un PDF** s'ouvre en grand sur fond noir, dans le lecteur de PDF de l'application (comme une image), avec « Supprimer » ; sa vignette est sa première page.
- **Couper** (11/12/2026, fiche `doc/decisions/0187-couper-coller-un-element-de-l-inbox.md`) : le bouton-icône « Couper » d'une carte (au survol et au focus clavier), ⌘X sur la carte choisie, ou « Couper » au pied de la fenêtre d'un texte et en haut de la vue en grand, qui se ferment. Couper met aussi dans le presse-papiers du Mac le texte, l'adresse ou le nom du fichier de l'élément. La carte coupée a une bordure en tirets de la couleur d'accent, est pâlie, et dit « Coupé : collez-le dans une note (⌘V) ». La marque tombe dès qu'on copie autre chose : tout de suite pour une copie faite dans l'application, au retour dans l'application pour une copie faite ailleurs. ⌘V sur l'écran de l'Inbox n'ajoute pas l'élément coupé une seconde fois.
- **Coller** : ce qui arrive dans la note est surligné un court instant, puis une notification verte dit combien d'éléments restent dans l'Inbox ; un refus (une image ou un PDF dans la zone de saisie d'un cahier) est dit dans une notification orange, et l'élément reste coupé. Le texte d'un cahier, en lecture, ne reçoit rien : seule sa zone de saisie colle.
- **Ce qui ferme l'écran** : une note qui s'ouvre, ou un clic sur Favoris, l'IN/OUT, Récentes, un dossier, une étiquette ou la corbeille ; l'IN/OUT et l'Inbox se ferment l'un l'autre.

## 10. Les IA

Les IA (outils MCP, Claude) peuvent **seulement ajouter** un élément à l'Inbox, avec les mêmes règles que l'écran (Inbox non activée refusée, fichiers refusés de même). Elles ne lisent, ne coupent, ni ne suppriment les éléments. La page de cet outil s'ajoute à `doc/mcp/`.
