# Journal technique et avertissements de l'application

Spécification fonctionnelle (02/12/2026). Vocabulaire : « Journal technique », « Identifiant de corrélation », « Opération lente », « Avertissement de l'application », « Index à reconstruire », « Catégorie de réglages », « État d'un composant », « Diagnostic local » (`doc/ontology.md`). Décisions : fiche 0153, fiche 0167 (corrélation et opérations lentes), fiche 0169 (état des composants et diagnostic local).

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
- Sous le dossier, deux parties de plus : **« État des composants »** et **« Diagnostic local »** (voir plus bas).

## L'état des composants

- **Quoi** : six composants, dans cet ordre : l'espace de travail ouvert, l'index des notes, la recherche par le sens, le serveur des outils des IA, le journal technique, les préférences. Chacun a un état en toutes lettres (jamais la couleur seule) et une raison en une phrase.
- **Les quatre états** :
  - **opérationnel** : une vérification réelle a réussi (le dossier de l'espace de travail se lit ; l'index répond ; le modèle de sens est téléchargé et chaque segment a son vecteur ; la prise locale des outils répond ; le dossier du journal existe et peut être écrit ; les préférences se lisent) ;
  - **dégradé** : le composant répond mais une partie ne suit pas (index à reconstruire, vecteurs de sens incomplets, journal muet, préférences illisibles mises de côté) ;
  - **indisponible** : il ne répond pas ou manque (dossier de l'espace illisible, index illisible, aucun modèle de sens téléchargé, prise des outils fermée, dossier du journal disparu ou non inscriptible, préférences illisibles) ;
  - **inconnu** : aucune preuve n'a pu être obtenue (aucun espace de travail ouvert, vérification impossible dans cette application). **Jamais « opérationnel » sans une vérification réussie.**
- **Quand** : à la demande seulement, à l'ouverture de la catégorie « Journal technique » et par le bouton **« Vérifier »** ; rien ne tourne en arrière-plan. Une vérification est rapide, n'écrit rien (ni dans les notes, ni dans le journal, ni dans les préférences) et n'a pas d'effet de bord : la prise des outils est seulement ouverte puis refermée, sans envoyer de ligne ; le dossier du journal est lu (existence, droit d'écriture), jamais écrit.
- **La raison** : un identifiant fixe de Rust (19 raisons, chacune pour un seul état), traduit par l'interface en une phrase du catalogue ; aucun titre de note, chemin ni secret n'y entre, la raison n'a pas de paramètre.
- **États de l'écran** : au repos (aucune ligne), vérification en cours (bouton grisé, « Vérification en cours… »), liste montrée, erreur (phrase, aucune liste). Au clavier : Tab atteint « Vérifier », Entrée ou Espace l'active. Une réponse qui revient après une demande plus récente, ou après la fermeture des Réglages, est ignorée.

## Le diagnostic local

- **À quoi ça sert** : remettre à qui aide un fichier qui dit dans quel état est l'application, sans rien de personnel. Le fichier n'est **jamais envoyé** par l'application : ni automatiquement, ni par le réseau.
- **Le parcours** : le bouton **« Préparer le diagnostic »** montre le texte en entier, en lecture seule, dans la page ; **« Enregistrer sous… »** (grisé tant que rien n'est préparé) ouvre la fenêtre d'enregistrement du Mac (dossier Documents, nom `malorean-diagnostic-AAAA-MM-JJ.txt`) ; annuler n'écrit rien ; l'enregistrement est atomique (fichier temporaire puis renommage) et un message dit où le fichier est écrit.
- **Contenu** (texte anglais à identifiants fixes, lisible sans traduction par celui qui aide, quelle que soit la langue de l'interface) : la version, le commit (« unknown » sans commit connu, « (uncommitted changes) » le cas échéant), l'état de chaque composant (`composant: état (raison)`), les réglages non sensibles (langue de l'interface, langue de la saisie vocale, modèle de sens, **nombre** d'espaces de travail), les 100 dernières lignes du journal technique, le nombre de lignes non reconnues et la phrase sur les rapports de plantage.
- **Rapports de plantage** : le diagnostic dit seulement que macOS garde ses rapports dans `~/Library/Logs/DiagnosticReports`. L'application ne les lit pas et n'en dit rien d'autre.
- **Ce qui n'y entre jamais** : un titre ou un contenu de note, un nom de fichier ou de dossier de l'utilisateur, le nom d'un espace de travail, un chemin (dossier personnel compris), un jeton ou une clé. Chaque ligne du journal est relue puis **reconstruite champ par champ** à partir d'une liste fermée (`ts`, `level`, `component`, `correlation`, `duration_ms`, `operation`, `result`, `code`, `version`, `cause`, `message`) : la forme de chaque valeur est vérifiée (identifiants en minuscules, nombres de chiffres seulement, date de forme fixe) et le texte libre est masqué (texte entre guillemets, adresse, mot qui ressemble à un jeton, nom de fichier, premier mot qui ressemble à un chemin et tout ce qui le suit), puis coupé à 300 caractères ; une ligne qui ne passe pas ces contrôles est comptée dans « lignes non reconnues », jamais reprise telle quelle.
- **Limite connue** : un mot isolé, en minuscules et sans espace, glissé dans un champ de texte d'un journal falsifié à la main ne peut pas être reconnu par sa forme. La garantie réelle est la construction du journal (champs d'une liste fermée, messages fixes), tenue par le contrôle de la barrière `scripts/controle-journal-technique.sh` ; le masquage du diagnostic est une seconde défense.
- **Preuve** : le test `crates/app/tests/diagnostic_privacy.rs` (`nothing_personal_reaches_the_diagnostic`) joue de vraies opérations avec un jeu piégé (titres, contenus, chemins, noms de dossiers avec espaces, jetons connus, adresse, lignes de journal falsifiées) et vérifie qu'aucun piège n'est dans le diagnostic ; la barrière refuse un diagnostic sans ce test.
- **États de l'écran** : au repos, préparation en cours (bouton grisé), texte montré (« Enregistrer sous… » actif), erreur (phrase, pas d'aperçu, rien à enregistrer). Une préparation qui revient après la fermeture des Réglages ou après une autre est ignorée. Au clavier : Tab atteint les deux boutons et l'aperçu ; thèmes clair et sombre, six langues, 900×600, 1100×700 et 1500×900.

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
6. Réglages, « Journal technique » : les six composants sont vérifiés à l'ouverture ; sans modèle de sens téléchargé, la recherche par le sens est « indisponible » ; après une panne d'index, l'index est « dégradé » avec sa raison ; « Vérifier » refait la vérification.
7. « Préparer le diagnostic » : le texte s'affiche en entier ; « Enregistrer sous… » l'écrit où l'utilisateur le choisit ; le fichier ne contient ni titre de note, ni chemin, ni jeton.

## Textes (six langues)

Le nom de la catégorie, la phrase d'objet, « Dossier du journal technique », « Lecture du dossier du journal technique… », « Afficher dans le Finder », son aide, l'erreur « journal technique indisponible », les deux avertissements : `locales/<langue>/reglages.ftl`, `notifications.ftl`, `erreurs.ftl` (clés `reglages-journal-technique-*` dont `-version`, `-commit`, `-commit-inconnu`, `-commit-modifie`, `-version-lecture`, `reglages-categorie-journal-technique`, `notifications-avertissement-*`, `erreurs-journal-technique-indisponible`). L'état des composants et le diagnostic local : clés `reglages-composants-*`, `reglages-composant-*`, `reglages-etat-*`, `reglages-raison-*` et `reglages-diagnostic-*` (fiche 0169).
