# Les Réglages

Les Réglages permettent d'adapter l'apparence de l'application, la façon dont elle range vos notes, la saisie vocale, la recherche par le sens et les IA. Cette page passe en revue chaque catégorie.

## Ouvrir et fermer les Réglages

- Cliquez sur **« Réglages »**, en bas de la barre latérale, ou utilisez **⌘,** (le même raccourci que dans les autres applications du Mac, et aussi « Réglages… » dans le menu de l'application).
- À gauche, la colonne des **catégories**, chacune avec son icône. Dans l'ordre : « Affichage », « Écriture », « Favoris », « Saisie vocale », « Journal technique » ; puis, sous le titre « INTELLIGENCE » : « Claude », « Index », « Brancher une IA ». À droite, les réglages de la catégorie choisie.
- **Il n'y a rien à valider** : chaque réglage s'applique dès que vous le changez. Il n'y a donc pas de bouton « Fermer » : fermez avec **Échap** ou avec la croix en haut à droite de la fenêtre.
- L'application se souvient de la dernière catégorie ouverte. Au clavier, **↑** et **↓** (ou Début et Fin) changent de catégorie.
- Quelques réglages sont propres à l'espace de travail ouvert (le dossier des modèles, les reportings, la note des favoris) ; les autres valent pour toute l'application.

## Affichage

![La catégorie « Affichage » : apparence, police, taille et largeur du texte, langue, aperçu](captures/reglages/affichage.png)

- **Apparence** : trois boutons, « Clair », « Sombre » et « Système ». « Système » suit l'apparence du Mac et change en direct quand le Mac passe du clair au sombre. **Sombre est le choix de départ** pour une installation neuve. L'impression et l'export en PDF restent toujours clairs.
- **Police** : « Avec empattements » (celle de départ), « Sans empattements » ou « Chasse fixe ». Elle s'applique au texte des notes.
- **Taille du texte** : un curseur à quatre crans, « Petite », « Moyenne », « Grande », « Très grande » ; le nom du cran est écrit à droite.
- **Largeur du texte** : « Étroite », « Moyenne », « Large » ou « Très large » : la largeur de la colonne de texte dans la fenêtre.
- **Langue de l'interface** : voir ci-dessous.
- **Aperçu** : en bas de la catégorie, un court extrait de note écrit avec la police, la taille et la largeur choisies ; il change dès que vous touchez à l'un de ces réglages.

![Le même écran avec l'apparence « Clair »](captures/reglages/affichage-clair.png)

### La langue de l'interface

La liste « Langue de l'interface » propose « Automatique » (l'application suit la langue du Mac) et les langues disponibles, chacune écrite dans sa propre langue pour qu'on la reconnaisse : « Français », « English », « Português (Brasil) », « Italiano », « Español » et « Deutsch ».

Changer de langue **enregistre d'abord ce que vous écrivez, puis recharge la fenêtre** : votre espace de travail, vos onglets et vos colonnes sont retrouvés. Vos notes ne changent pas : seuls les textes de l'application sont traduits (boutons, menus, messages, bulles d'aide, dates et nombres). Le changement est refusé, avec un message, pendant une saisie vocale ou le téléchargement d'un modèle.

## Écriture

![La catégorie « Écriture » : caractères par page, modèles, journal](captures/reglages/ecriture.png)

- **Caractères par page** : sert à calculer le nombre de pages affiché en bas d'une note (« 1 page »), espaces comprises. La valeur de départ, 1 500, est celle d'un feuillet.
- **Dossier des modèles** : choisissez un dossier de votre espace de travail ; chaque note qu'il contient devient un modèle, proposé par « Nouvelle note depuis un modèle » (⇧⌘N). « Aucun » désactive les modèles.
- **Dossier du journal** : le dossier où est rangée la **note du jour**, sous sa date (commande « Note du jour », ⇧⌘J). Il est créé au besoin. La case **« Créer la note du jour au lancement »** ouvre automatiquement la note du jour quand vous lancez l'application.
- **Reporting** : pour le compte rendu de la semaine, un fichier par semaine, rangé par année. Vous réglez le **dossier des reportings** (créé au besoin, avec un sous-dossier par année), le **premier jour de la semaine** et les **jours actifs** (les jours cochés). Changer un de ces réglages ne touche à aucun reporting existant : seuls les suivants en tiennent compte. Au moins un jour reste coché.

## Favoris

La catégorie « Favoris » règle la **note des favoris** de l'espace de travail ouvert (voir « [Ranger et retrouver](ranger-et-retrouver.md) »).

- **« Choisir une note »** : la liste des notes de l'espace ; tapez quelques lettres pour filtrer.
- **« Créer la note des favoris »** : vous donnez un nom (proposé : « Favoris ») et un dossier, et l'application crée la note, la choisit et l'ouvre.
- **« Ne plus utiliser de note des favoris »** : le choix est retiré ; la note, elle, n'est pas supprimée.

![La catégorie « Favoris » : la note choisie (« Aucune ») et les trois boutons](captures/reglages/favoris.png)

## Saisie vocale

La saisie vocale écrit ce que vous dites dans la note, à l'endroit du curseur. Pour la lancer, cliquez sur le **micro** de la barre de mise en forme, ou utilisez le raccourci (**⌃⇧D** au départ) ; un second clic l'arrête. Le texte provisoire apparaît en grisé et se fixe phrase par phrase.

Elle demande **macOS 26 ou plus récent**. Sur un Mac plus ancien, le micro est grisé et sa bulle d'aide dit « Saisie vocale : macOS 26 minimum ». Si l'accès au micro est refusé, l'application affiche un message avec le bouton « Ouvrir les réglages de macOS ».

![La catégorie « Saisie vocale » : la langue, le raccourci, le bip](captures/reglages/saisie-vocale.png)

- **Langue** : la langue dans laquelle vous parlez ; par défaut, celle du Mac. Un message dit si le modèle de cette langue est « prêt » ou « à télécharger » ; un bouton « Télécharger le modèle de langue » le télécharge.
- **Raccourci** : cliquez sur le raccourci, puis pressez la touche ou la combinaison voulue. Une touche de modificateur (⌘, ⌥, ⌃ ou ⇧, à gauche ou à droite) se choisit en la pressant puis en la relâchant. Échap annule. Si le raccourci est déjà pris, l'application le dit (« Ce raccourci est déjà pris par « … » »). « Rétablir le raccourci par défaut » revient à ⌃⇧D. La touche Fn ne peut pas être lue par l'application.
- **« Bip au début et à la fin de la dictée »** : un court son quand le micro écoute, un autre quand il s'arrête. Décoché au départ.

Le son reste sur le Mac : il est traité par macOS, jamais envoyé ni enregistré.

## Journal technique

L'application note, dans des fichiers sur votre Mac, ce qui s'est mal passé (une note qui ne s'enregistre pas, un index qui ne suit plus, des réglages illisibles, une IA qui n'arrive pas à se brancher), pour comprendre un incident après coup. **Jamais le contenu de vos notes, de vos échanges avec Claude, ni vos secrets**, et rien n'est envoyé hors de ce Mac. Les plus anciens fichiers sont supprimés tout seuls (14 jours au plus, 20 Mo au plus).

- **Dossier du journal technique** : l'endroit où sont ces fichiers.
- **« Afficher dans le Finder »** : ouvre ce dossier.

Deux situations sont aussi dites par un message qui reste à l'écran jusqu'à sa fermeture : **« L'index de recherche n'est pas à jour »** (vos notes sont bien enregistrées ; le bouton « Reconstruire l'index » règle le problème) et **« Les réglages n'ont pas pu être lus »** (ils sont revenus à leurs valeurs par défaut ; l'ancien fichier est gardé à côté).

## Claude

![La catégorie « Claude » : la retenue des modifications après la lecture du web, puis la liste des serveurs MCP](captures/reglages/claude.png)

Deux réglages pour la colonne Claude Code (voir « [Les IA](ia.md) ») :

- **« Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ? »** : « Oui, il demande mon accord » (le choix de départ : ses modifications sont retenues jusqu'à votre accord) ou « Non, il modifie ».
- **Serveurs MCP** : les services extérieurs que Claude peut utiliser en plus des outils de l'application. Une case par service, aucune cochée au départ ; « Actualiser » relit la liste.

## Index

L'**index** est le carnet que l'application tient pour retrouver vos notes instantanément : listes, étiquettes, recherche. Il n'est pas la source de vos notes : c'est un **cache**, que l'application refait à tout moment à partir de vos fichiers.

![La catégorie « Index » : l'index des notes, les modèles de la recherche par le sens, l'index de sens](captures/reglages/index.png)

- **Index des notes** : une barre de progression, le nombre de « notes indexées » et la date de « Dernière reconstruction ».
- **« Reconstruire l'index »** : à utiliser si une liste, une étiquette ou une recherche ne vous semble pas à jour, par exemple après avoir changé beaucoup de fichiers depuis un autre outil. Le message « Index reconstruit » confirme. La commande est aussi dans la palette de commandes et la barre des menus.

### La recherche par le sens

Cette partie règle la recherche qui retrouve les notes par ce qu'elles disent, même sans les mots exacts (voir « [Ranger et retrouver](ranger-et-retrouver.md) »). Elle tourne **entièrement sur votre Mac, hors connexion** : un petit modèle de langue calcule le « sens » de chaque passage de vos notes, et ces calculs ne quittent jamais votre Mac.

- **Les modèles** : « E5 petit » (choisi au départ) et « E5 grand ». Chaque ligne indique sa taille, s'il est « téléchargé » ou « non téléchargé », et lequel est « utilisé ». Choisissez avec le bouton rond ; « Télécharger » le récupère (une seule fois) ; « Supprimer » le retire de votre Mac, après confirmation (« Pour l'utiliser de nouveau, il faudra le télécharger »).
- **Index de sens** : l'avancement du calcul (« Notes », « Segments », « Segments calculés »). Chaque note est découpée en passages, section par section. Le calcul se fait seul, en arrière-plan, après le téléchargement du modèle.
- **« Reconstruire l'index de sens »** : refait tous les calculs de sens, à partir de vos notes actuelles.

Tant que le modèle n'est pas téléchargé et calculé, la recherche et les notes proches se contentent des mots et le disent.

## Brancher une IA

Cette catégorie sert à laisser un agent IA extérieur (Claude Code, l'extension Claude de VS Code, Codex) travailler dans vos notes : les espaces de travail ouverts aux IA, la clé de branchement, les blocs de configuration à copier, la liste des outils. Elle est expliquée pas à pas dans « [Les IA](ia.md) ».

![La catégorie « Brancher une IA » avec une clé créée](captures/reglages/brancher-une-ia.png)

## Ce qu'il faut savoir

- Les réglages sont gardés par l'application, pas dans vos notes : changer d'apparence ou de police ne modifie aucun fichier.
- Les réglages propres à un espace de travail (dossier des modèles, reportings, note des favoris) sont retrouvés quand vous revenez dans cet espace.
- Les couleurs de l'application (les dix couleurs des étiquettes, des cartes mentales, des canvas et du CRM) ne se règlent pas.
