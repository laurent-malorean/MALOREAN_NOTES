# Journal technique et avertissements de l'application

Spécification fonctionnelle (02/12/2026). Vocabulaire : « Journal technique », « Identifiant de corrélation », « Opération lente », « Avertissement de l'application », « Index à reconstruire », « Catégorie de réglages » (`doc/ontology.md`). Décisions : fiche 0153, fiche 0167 (corrélation et opérations lentes).

## À quoi ça sert

- Après un incident (une note qui ne s'enregistre pas, un index qui ne suit plus, des préférences illisibles, une IA qui n'arrive pas à se brancher), l'utilisateur ou celui qui l'aide retrouve ce qui s'est passé : **le journal technique**, des fichiers sur le Mac, jamais envoyés ailleurs.
- L'application dit elle-même, par un message qui reste à l'écran, les deux situations où elle a décidé seule quelque chose que l'utilisateur doit savoir : l'index de recherche est à reconstruire, des préférences illisibles ont été mises de côté.

## Le journal technique

- **Où** : dans le dossier de données de l'application sur le Mac (`~/Library/Application Support/<app>/logs/`), jamais dans l'espace de travail. Un dossier lisible par l'utilisateur seul.
- **Quoi** : un fichier par jour ; chaque événement tient sur une ligne. Une ligne dit : la date et l'heure (UTC), le niveau (information, avertissement, erreur), le module, puis, quand ils existent, le numéro de corrélation de l'action (`correlation`), l'opération, son résultat, le code d'erreur, la cause technique du système et la durée en millisecondes (`duration_ms`, seulement pour une opération lente).
- **Quand** : une ligne au démarrage (avec la version de l'application) et à l'arrêt ; une ligne pour chaque échec ou refus que l'utilisateur pourrait rencontrer ; une ligne pour une opération lente (voir plus bas) ; **rien pour un cas normal** (ouvrir une note, chercher, enregistrer qui réussit dans le temps habituel).
- **Retrouver une action** : chaque commande de l'interface et chaque appel d'un outil par une IA reçoit, à son entrée, un numéro (1, 2, 3… depuis le lancement) ; toutes les lignes que cette action écrit, quelle que soit la couche qui les écrit (commande, cas d'usage, stockage, index), portent le même `correlation`. Exemple : un enregistrement dont l'index ne suit pas écrit la ligne de l'index et, s'il est lent, la ligne de sa durée, avec le même numéro. Deux actions successives ont deux numéros ; une ligne écrite hors d'une action (démarrage, arrêt, surveillance du dossier, calcul de sens en arrière-plan) n'en porte pas. Le numéro est un nombre : aucun titre, chemin ni contenu ne peut s'y glisser. Il repart de 1 à chaque lancement ; la ligne de démarrage sépare les lancements.
- **Opérations lentes** : pour quatre opérations seulement, une ligne d'avertissement (`operation`, `result` à `slow`, `duration_ms`, message « opération lente ») n'est écrite que si leur durée dépasse un seuil ; en dessous, ou pile au seuil, rien. Les seuils sont fixés au-dessus des durées normales mesurées (`doc/developpement/performance.md`, espace de 10 000 notes) :
  - ouverture d'un espace de travail (`open-workspace`) : plus de 10 secondes (61 ms quand l'index est à jour, 6,2 s la première fois, qui le construit) ;
  - reconstruction de l'index (`rebuild-index`) : plus de 30 secondes (6,1 s mesurées) ;
  - recherche par les mots (`search-notes`) : plus d'1 seconde (94 ms au plus mesurées) ;
  - enregistrement d'une note (`save-note`) : plus de 500 millisecondes (22,4 ms au plus mesurées).
  Ces seuils sont ceux de Rust, sans réglage. La ligne ne dit jamais quelle note, quel dossier ni quel terme.
- **Jamais** : le contenu ou le titre d'une note, le nom d'un fichier ou d'un dossier de l'utilisateur, un chemin, une conversation avec une IA, un secret (jeton, clé), ce qu'on a cherché. Cette règle est tenue par la construction du journal (seuls des champs d'une liste fermée sont gardés, tout mot qui ressemble à un chemin est masqué) et prouvée par des tests qui y passent des contenus et des secrets.
- **Rotation et garde** : un nouveau fichier chaque jour (jour UTC) et quand un fichier dépasse 2 Mio ; les fichiers de plus de 14 jours sont supprimés ; si le dossier dépasse 20 Mio, les plus anciens fichiers sont supprimés (le fichier du jour reste toujours). Ces trois valeurs sont celles de Rust, sans réglage.
- **Niveau** : informations, avertissements et erreurs par défaut ; la variable d'environnement `MALOREAN_LOG` (`error`, `warn`, `info`, `debug`) le change pour un lancement.
- **Si le dossier du journal ne peut pas être créé**, l'application démarre quand même ; le journal est muet.

## Dans les Réglages : « Journal technique »

- Une catégorie de la colonne, après « Saisie vocale » (icône « lignes »), dans le groupe sans titre.
- Sa page : une phrase (ce que le journal raconte, ce qu'il ne contient jamais, rien ne quitte le Mac, les plus anciens fichiers sont supprimés tout seuls), le **dossier du journal** (chemin lisible, sélectionnable) et un bouton **« Afficher dans le Finder »** qui ouvre ce dossier.
- Au-dessus du dossier : la **version de l'application** (`1.2.3`) et le **commit de la version** (les 12 premiers caractères du commit Git dont elle est construite, fixés à la compilation ; fiche 0165), sélectionnables et copiables. « inconnu » quand la compilation ne l'a pas su (archive des sources sans Git) ; « (modifications non commitées) » après le commit quand l'arbre de travail avait des changements suivis non commités. Aucune information personnelle (ni nom de machine, ni chemin).
- États : lecture du dossier en cours (le bouton est grisé), dossier montré (bouton actif, bulle d'aide « Ouvre le dossier du journal technique dans le Finder »), journal muet (une phrase d'erreur, aucun dossier, bouton grisé). Au clavier : Tab atteint le bouton, Entrée ou Espace l'active.
- Une lecture du dossier qui revient après la fermeture des Réglages est ignorée.

## Les avertissements

- **L'index à reconstruire** : l'application a bien enregistré la note (la note est la source de vérité), mais l'index de recherche n'a pas pu suivre. Message de type avertissement : « L'index de recherche n'est pas à jour. Vos notes sont bien enregistrées ; la recherche peut manquer les dernières modifications tant que l'index n'est pas reconstruit. » avec le bouton **« Reconstruire l'index »** (comme dans les Réglages et la palette). Il disparaît dès que l'index est reconstruit ou qu'il suit de nouveau un changement.
- **Les préférences mises de côté** : au lancement, le fichier des préférences était illisible ; il est gardé à côté (« preferences.json.abime ») et les réglages repartent de leurs valeurs par défaut. Message : « Les réglages n'ont pas pu être lus : ils sont revenus à leurs valeurs par défaut. L'ancien fichier est conservé à côté, avec « .abime » à la fin de son nom. » Sans bouton.
- **Jamais confondus avec un échec d'enregistrement** : un enregistrement qui réussit ne montre jamais de message d'échec parce que l'index a été en panne ; un enregistrement qui échoue garde son message d'erreur habituel.
- **États** : montré (au coin de l'écran, sous les messages passagers, il reste), fermé (par sa croix, au clic ou au clavier ; il ne revient pas tant que sa cause dure, il peut revenir si elle a disparu puis recommencé ; celui de l'index est propre à l'espace de travail ouvert), retiré par sa cause. Une réponse tardive de Rust après un changement d'espace de travail est ignorée.
- Le message de l'index est un avertissement (couleur d'avertissement du thème), lisible en thème clair et sombre, à 900×600, 1100×700 et 1500×900, dans les six langues.

## Parcours

1. Une panne d'index pendant un enregistrement : la note est enregistrée, le message « L'index de recherche n'est pas à jour… » apparaît ; « Reconstruire l'index » le retire.
2. Un fichier de préférences abîmé au lancement : le message sur les réglages apparaît ; la croix le ferme, il ne revient pas.
3. Réglages, « Journal technique » : le dossier est montré ; « Afficher dans le Finder » l'ouvre ; ce dossier contient `malorean-AAAA-MM-JJ.jsonl`.
4. Une note enregistrée avec un mot de passe dans son texte : le journal n'en contient rien.
5. Une panne d'index pendant un enregistrement lent (plus de 500 ms) : le journal contient la ligne de l'index et la ligne « opération lente » `save-note` avec sa durée, avec le même `correlation` ; l'action suivante a un autre numéro.

## Textes (six langues)

Le nom de la catégorie, la phrase d'objet, « Dossier du journal technique », « Lecture du dossier du journal technique… », « Afficher dans le Finder », son aide, l'erreur « journal technique indisponible », les deux avertissements : `locales/<langue>/reglages.ftl`, `notifications.ftl`, `erreurs.ftl` (clés `reglages-journal-technique-*` dont `-version`, `-commit`, `-commit-inconnu`, `-commit-modifie`, `-version-lecture`, `reglages-categorie-journal-technique`, `notifications-avertissement-*`, `erreurs-journal-technique-indisponible`).
