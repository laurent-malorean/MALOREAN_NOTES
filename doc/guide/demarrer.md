# Démarrer avec MALOREAN Notes

Cette page vous mène du premier lancement à votre première note : ouvrir l'application, choisir où ranger vos notes, reconnaître les parties de l'écran, écrire.

## Ouvrir l'application la première fois

L'application n'est pas signée par Apple : macOS se méfie de ce qu'il ne connaît pas. Pour la première ouverture :

1. Si vous avez reçu un fichier `.dmg`, ouvrez-le et glissez « MALOREAN Notes » dans le dossier « Applications ».
2. Faites un **clic droit** sur l'application, puis choisissez **« Ouvrir »**.
3. Confirmez l'ouverture dans la fenêtre que macOS affiche.

Les ouvertures suivantes se font comme pour n'importe quelle application.

Si macOS répond que l'application est « endommagée » (cela arrive quand elle a transité par iCloud, un mail ou un téléchargement) : ouvrez l'application « Terminal », tapez la commande ci-dessous, puis recommencez le clic droit et « Ouvrir ».

```sh
xattr -cr "/Applications/MALOREAN Notes.app"
```

L'application demande un Mac sous macOS 13 (Ventura) ou plus récent. Deux parties demandent mieux : l'aide à l'écriture d'Apple Intelligence et la saisie vocale veulent macOS 26 ; sur un Mac plus ancien, elles restent visibles mais grisées, avec leur raison (voir « [Les IA](ia.md) » et « [Les Réglages](reglages.md) »).

## Choisir son espace de travail

Au tout premier lancement, l'écran d'accueil vous dit : « Vos notes sont de simples fichiers Markdown, dans le dossier de votre choix. »

![L'écran d'accueil : le nom de l'application, une phrase et le bouton « Choisir un dossier de notes »](captures/demarrer/accueil.png)

Un **espace de travail**, c'est un dossier de votre Mac où l'application range vos notes, avec le nom que vous lui donnez.

1. Cliquez sur **« Choisir un dossier de notes »**.
2. Dans la fenêtre du Mac, choisissez le dossier. Vous pouvez prendre un dossier vide pour repartir de zéro, ou un dossier qui contient déjà des notes au format Markdown (les fichiers `.md`) : l'application les reprend telles quelles.
3. L'application vous propose un nom, celui du dossier. Gardez-le ou changez-le, puis cliquez sur **« Ajouter »**.

L'espace s'ouvre. Aux lancements suivants, l'application rouvre le dernier espace utilisé, avec ses colonnes et ses onglets. Pour en ajouter d'autres ou passer de l'un à l'autre, voir « [Ranger et retrouver](ranger-et-retrouver.md) ».

## Visite de l'écran

![L'écran principal : la barre latérale à gauche, la liste des notes, une colonne d'édition avec sa barre de mise en forme](captures/demarrer/ecran-principal.png)

De gauche à droite :

- **La barre latérale.** En haut, le nom de votre espace de travail (un clic ouvre le menu des espaces). Dessous : « Favoris » et « Récentes », puis vos **dossiers** (avec le nombre de notes de chacun), puis vos **étiquettes**. En bas : « Corbeille » et « Réglages ».
- **La liste des notes.** Elle montre les notes du dossier choisi. Chaque ligne porte l'icône de son type (note, cahier de recherche, carte mentale, canvas, CRM…), son titre et ses étiquettes. Le bouton bleu **« + Nouveau »** crée une note ou un autre contenu. Le menu « Trier par » classe la liste par « Date de modification » ou par titre.
- **Les colonnes d'édition.** C'est là que vous lisez et écrivez. Une colonne a ses **onglets** en haut, une barre de mise en forme sous les onglets (pour une note), puis ses étiquettes. Vous pouvez avoir jusqu'à trois colonnes côte à côte.
- **La colonne Claude Code**, tout à droite, quand elle est affichée : une conversation avec Claude, qui peut lire et écrire vos notes (voir « [Les IA](ia.md) »).

### La bande du haut

![La bande du haut, la barre des onglets, la barre de mise en forme et les étiquettes](captures/demarrer/haut-de-l-ecran.png)

La bande tout en haut de la fenêtre ne porte que peu de boutons :

- **Le bouton des panneaux** (⌘0) : il cache ou montre ensemble la barre latérale et la liste des notes, pour écrire sur toute la largeur.
- **Les flèches ← et →** : elles ramènent à la note vue juste avant (ou juste après) dans l'onglet actif. Elles sont grisées quand il n'y a nulle part où aller.
- **Le champ « Rechercher dans toutes les notes »** : voir « [Ranger et retrouver](ranger-et-retrouver.md) ».
- **« Focus »** (⇧⌘F) : met en valeur la phrase ou le paragraphe où vous écrivez et estompe le reste.
- **« Plein écran »** (⌃⌘F).
- **« Claude »** (⌃⌘L) : affiche ou masque la colonne Claude Code.

Chaque bouton qui n'a qu'une icône a une **bulle d'aide** : laissez la souris dessus un instant, elle dit le nom de l'action et son raccourci (par exemple « Gras ⌘B »).

![La bulle d'aide du bouton Gras : le nom de l'action et son raccourci](captures/demarrer/bulle-d-aide.png)

Sous les onglets d'une colonne qui montre une note, la **barre de mise en forme** propose : gras, italique, lien, titres 1 à 3, liste à puces, liste numérotée, saisie vocale, date du jour, puis la copie de la note en Markdown ou en texte mis en forme. À droite, la mention **« Enregistré »** vous confirme que tout est écrit sur le disque. Le plan de la note et le mode machine à écrire n'ont pas de bouton : ils se lancent par la palette de commandes ou le menu « Présentation ».

## Créer votre première note

![Le menu du bouton « + Nouveau » : Note, Note depuis un modèle, Cahier de recherche, Carte mentale, Canvas, CRM, Agenda 12](captures/demarrer/menu-nouveau.png)

1. Cliquez sur **« + Nouveau »**, puis sur **« Note »**. Le raccourci est **⌘N**.
2. Écrivez le titre sur la première ligne. L'onglet et la liste reprennent ce titre au fil de la frappe.
3. Appuyez sur **Entrée** et écrivez votre texte.

![Une note qui vient d'être écrite : le titre dans l'onglet et dans la liste, le texte, la mention « Enregistré »](captures/demarrer/premiere-note.png)

C'est tout : il n'y a rien à enregistrer. L'application écrit la note toute seule, après une courte pause dans la frappe. La note est créée dans le dossier affiché dans la liste.

Le même bouton crée aussi un cahier de recherche, une carte mentale, un canvas, un CRM ou un agenda 12. Chacun a sa page dans ce guide, listée dans le [sommaire](README.md).

## Où sont vos fichiers

- **Un espace de travail est un dossier ordinaire.** Vous pouvez l'ouvrir dans le Finder, le sauvegarder, le copier, le ranger dans iCloud Drive ou un autre dossier synchronisé : l'application n'a pas de base de données cachée.
- **Chaque note est un fichier `.md`**, un simple fichier texte que n'importe quel autre éditeur sait lire. Son nom suit son titre, en minuscules et sans accents : la note « Idées pour le week-end » est le fichier `idees-pour-le-week-end.md`. Si vous changez le titre, le nom du fichier change aussi.
- **Les dossiers de l'application sont de vrais dossiers.** Créer un dossier dans le Finder le fait apparaître dans l'application, et inversement.
- **Si un fichier change en dehors de l'application** (un autre éditeur, une synchronisation), l'application le recharge. Si vous aviez aussi modifié la note dans l'application, elle garde l'autre version dans une copie et vous prévient : rien n'est perdu.
- **La corbeille et l'historique des versions** sont rangés dans des dossiers cachés de l'espace de travail ; l'application les gère pour vous.
- **L'index de recherche est un cache** que l'application garde hors de votre espace de travail. Elle peut le refaire à tout moment à partir de vos fichiers (voir « [Les Réglages](reglages.md) »).

## Pour continuer

- Ranger, ouvrir plusieurs notes à la fois, retrouver une note : « [Ranger et retrouver](ranger-et-retrouver.md) ».
- Écrire en détail : « [Les notes](notes.md) ».
- Régler l'apparence, la langue, la recherche par le sens : « [Les Réglages](reglages.md) ».
- Demander à une IA de lire et d'écrire vos notes : « [Les IA](ia.md) ».
