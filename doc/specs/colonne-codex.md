# Colonne Codex

Spécification fonctionnelle du 09/12/2026, d'après la demande de l'utilisateur : « un vrai clone de la colonne que tu as pour Claude Code dans l'application, mais pour Codex : les mêmes fonctions, pouvoir choisir le modèle, avoir la dictée vocale, le pourcentage de contexte utilisé, vraiment un copier-coller mais pour Codex ». Ce document se lit seul. Décision d'architecture : fiche 0176. Vocabulaire : `doc/ontology.md` (« Assistant », « Codex », « Colonne Codex », « Compte Codex », « Modèle de Codex »).

## 1. Idée

À côté de la colonne Claude Code, une **colonne Codex** : on y discute avec Codex, l'agent d'OpenAI, pour qu'il lise, crée et modifie les notes de l'espace de travail ouvert. L'application pilote Codex comme elle pilote Claude Code : elle lance le programme Codex déjà installé sur le Mac (celui de l'application ChatGPT), qui répond avec le compte ChatGPT de l'utilisateur. Aucune clé, aucun compte à créer, aucun réglage de Codex modifié.

Codex reçoit **les mêmes outils sur les notes** que Claude (chercher avec l'index, chercher par le sens, lire une note, créer une note, une carte mentale, un CRM…), par le même serveur de l'application et avec les mêmes règles. Jusqu'ici, Codex ne travaillait dans les notes que de l'extérieur (« Brancher une IA » dans les Réglages) ; cela ne change pas.

## 2. Ce que l'utilisateur voit et fait

La colonne Codex est la colonne Claude Code, à l'identique, avec « Codex » partout où l'autre dit « Claude » :

- **Afficher et masquer** : le bouton « Codex » de la bande du haut (à côté de « Claude »), la commande « Colonne Codex » (Ctrl+Cmd+X), la palette et le menu Présentation. **Une seule colonne d'assistant à la fois** (décidé pendant le développement, le 09/12) : afficher la colonne Codex masque la colonne Claude Code, et inversement ; la réponse en cours de la colonne masquée continue et se retrouve en la rouvrant. Mesuré : les deux colonnes ensemble ne laissent pas la place à la note dans une fenêtre de 900 ou 1100 de large (textes coupés dans les quatre langues longues). Sa largeur se règle en tirant son bord gauche (au clavier aussi), gardée d'un lancement à l'autre, à part de celle de la colonne Claude Code.
- **À l'ouverture**, l'application vérifie que Codex est là et connecté (sans appeler le modèle) et le dit sinon : « Codex n'est pas installé sur ce Mac… », « Codex n'est pas connecté à votre compte ChatGPT… », chaque fois avec quoi faire.
- **Le compte** : le nom de la colonne, « Codex », ouvre le menu du compte : « Compte ChatGPT · adresse » puis l'abonnement (Team, Plus, Pro…), « Changer de compte », « Se déconnecter » ou « Se connecter » (le navigateur s'ouvre sur la page de connexion de ChatGPT ; l'adresse se montre avec « Copier le lien » s'il ne s'ouvre pas), « Annuler la connexion ». Le compte vaut pour tout le Mac : le changer ici le change aussi pour Codex dans le Terminal (et dans l'application ChatGPT), ce que le menu rappelle. L'adresse n'est gardée qu'à l'écran.
- **Les onglets de conversation** : plusieurs conversations ouvertes à la fois, une par onglet, « Nouvelle conversation » en ouvre une ; chaque espace de travail a les siens ; pas gardés au relancement.
- **La conversation** : les messages de Codex mis en forme (Markdown), ses actions avec leur cible (« Recherche dans l’index · pain », « Modification · courses.md », « Recherche sur le web · … »), refusées ou retenues le cas échéant, chaque note qu'il a modifiée (un clic l'ouvre), le bilan de la réponse (durée, jetons).
- **La zone du message** grandit avec son texte, puis défile. La poignée au-dessus d'elle lui donne une hauteur choisie (souris ou clavier), gardée d'un lancement à l'autre, à part de celle de la colonne Claude Code ; un double-clic la rend à son texte. La conversation garde toujours une place, et sa fin reste visible.
- **La barre de saisie**, dans le même cadre que le message :
  - **Modèle et niveau d'effort** dans une pastille : la liste des modèles est celle que Codex propose au compte (aujourd'hui GPT-6.1 Terra, GPT-6.1-Sol, GPT-6-Astra, GPT-6-Sol, GPT-6-Luna, GPT-5.6-Luna), lue à chaque ouverture de la colonne ; « Modèle par défaut » laisse Codex choisir. Niveaux d'effort : ceux que le modèle choisi déclare, parmi Low, Medium, High, Extra high, Max et **Ultra** (« Par défaut » en tête) ; Ultra (raisonnement le plus poussé, avec délégation automatique à des sous-agents) n'est proposé qu'avec un modèle qui le déclare (aujourd'hui GPT-6.1 Terra, GPT-6.1-Sol, GPT-6-Astra et GPT-6-Sol, pas GPT-6-Luna ni GPT-5.6-Luna), ni avec « Modèle par défaut ». Passer à un modèle qui n'a pas le niveau choisi ramène au plus proche niveau en dessous qu'il propose (Ultra devient Max). Après une réponse, la pastille dit le modèle qui a répondu (« GPT-6.1-Sol · Medium »). Le choix est gardé d'un lancement à l'autre ; un modèle qui a disparu de la liste redevient « Modèle par défaut ».
  - **Sous-agents en cours** (« ● 1 agent »), seulement quand Codex en fait travailler un ; un clic déplie la **carte des agents** en tête de colonne.
  - **Durée de la réponse**, chaque seconde, pendant la réponse.
  - **Limite d'utilisation** (« Session 16 % · 59 min », « Semaine 43 % · 5 j 3 h », « Limite atteinte · 30 min ») : celle du compte ChatGPT pour Codex, sur 5 heures et sur 7 jours, annoncée par Codex à chaque réponse.
  - **Remplissage du contexte** (« Contexte 42 % ») : la part du contexte du modèle occupée à la fin de la dernière requête, annoncée par Codex ; bulle d'aide avec les jetons.
  - **Notes jointes** (« Note jointe : Levures », croix pour la retirer) et « + Joindre une note ».
  - **Envoyer**, qui devient un carré d'arrêt pendant la réponse. Entrée envoie, Maj+Entrée va à la ligne.
- **La dictée vocale** : comme dans la colonne Claude Code et dans tout champ de texte, le raccourci de la saisie vocale écrit dans la zone du message.
- **Plusieurs conversations répondent en même temps**, une réponse à la fois par onglet (fiche 0195) ; chaque onglet garde son message en cours d'écriture. Claude et Codex peuvent répondre en même temps, chacun dans sa colonne (l'une des deux masquée).
- **Le garde-fou du web**, comme pour Claude : après une recherche sur le web dans une réponse, Codex ne crée ni ne modifie de note sans l'accord de l'utilisateur ; l'encadré « Codex a lu le web pendant cette réponse… » et le bouton « Autoriser ses modifications » continuent la conversation pour ce seul tour. Réglage dans les Réglages, catégorie « Codex » : « Après avoir lu une page web, Codex doit-il demander avant de modifier mes notes ? », « Oui, il demande mon accord » au départ.
- **Serveurs MCP extérieurs**, comme dans la colonne Claude Code (spécification « serveurs-mcp ») : la catégorie « Codex » des Réglages a, sous le réglage du web, la rubrique « Serveurs MCP » : « Les services que Codex peut utiliser dans la colonne Codex, en plus des outils de l'application. Seuls les serveurs cochés lui sont ouverts. » La liste est celle des serveurs que Codex connaît sur ce Mac : les serveurs MCP ajoutés à Codex (`codex mcp add`, ou dans l'application ChatGPT) et les applications du compte ChatGPT branchées à Codex (Google Drive, Notion…), chacun avec son état (« Connecté », « À connecter », « En échec », « Introuvable »), triée, repliée au-delà de cinq « À connecter », avec « Actualiser ». Phrases d'aide : « Connectez-les dans les réglages des applications de ChatGPT, puis cliquez sur « Actualiser ». » et « Connectez-les dans le Terminal : tapez codex mcp login suivi du nom du serveur, puis cliquez sur « Actualiser ». » Sans Codex, sans connexion ou si Codex ne répond pas, la rubrique le dit en une phrase qui renvoie à la colonne Codex. Ne sont pas listés : les serveurs que l'utilisateur a désactivés dans Codex et ceux des extensions de Codex (comme ceux des plugins pour Claude). **Le choix est à part de celui de Claude Code** : cocher un serveur pour Codex ne l'ouvre pas à Claude, et inversement. Seuls les serveurs cochés sont ouverts à Codex, dès le message suivant, chacun de leurs outils sans rien demander ; l'action se montre « Google Drive · search » ou « node_repl · js ». Une lecture par un serveur extérieur compte pour le garde-fou comme une lecture du web.
- **Tout au clavier** : chaque bouton, pastille, onglet et lien est atteint par Tab, dans le même ordre que la colonne Claude Code ; tout bouton-icône a son nom et sa bulle d'aide. Thèmes clair et sombre, six langues, fenêtres de 900×600 à 1500×900.

## 3. Ce que Codex peut faire, et rien d'autre

- **Lire et chercher les notes** : seulement par les outils de l'application (Codex n'a aucun outil pour lire un fichier ni lancer une commande).
- **Créer et modifier des fichiers** : par son outil de modification de fichiers, chaque modification étant soumise à l'application avant d'être écrite : elle n'est acceptée que si tous ses fichiers sont dans l'espace de travail (liens symboliques suivis, `..` compris) ; sinon refusée, rien n'est écrit. Et par les outils de l'application qui changent les notes.
- **Chercher sur le web et lire des pages** : oui, sous le garde-fou du web.
- **Sous-agents** : oui, avec les mêmes limites.
- **Serveurs MCP extérieurs** : seulement ceux que l'utilisateur a cochés pour Codex (§ 2) ; les autres serveurs de l'utilisateur, les autres applications de ChatGPT et les extensions restent fermés.
- **Rien d'autre** : aucune commande, aucun contrôle de l'ordinateur ni du navigateur, aucune génération d'image, aucune mémoire, aucun crochet, aucune consigne `AGENTS.md` posée parmi les notes. Ces réglages passent par les options de lancement : la configuration de Codex de l'utilisateur n'est jamais modifiée.

## 4. Ce que la colonne Codex n'a pas, faute d'équivalent chez Codex ou par choix

Comparaison point par point avec la colonne Claude Code, refaite le 10/12 : tout le reste est identique (même colonne, mêmes onglets, même barre de saisie, même carte des agents, mêmes outils de l'application, même garde-fou, mêmes serveurs MCP extérieurs).

- **Lire un fichier directement** : Claude a ses outils de lecture (lire un fichier, chercher par nom ou par contenu), bornés à l'espace de travail ; Codex n'en a pas. Preuve : `codex features list` (Codex 0.162) ne donne aucune fonction de lecture de fichier ; Codex lit par des commandes (`shell_tool`, `unified_exec`), qui pourraient tout faire sur le Mac et restent fermées. Codex lit donc les notes par les outils de l'application, qui en donnent autant.
- **Lire une image ou un PDF de l'espace de travail** : l'outil de lecture de Claude les lit ; celui de Codex, `view_image`, lit n'importe quel fichier du Mac sans que l'application puisse le borner aux notes (aucune demande d'accord ne passe par elle) : fermé.
- **« Claude Code est trop ancien »** : la colonne Claude Code dit quelle option manque à un Claude Code trop ancien ; Codex ne donne pas de liste d'options, seulement sa réponse au protocole. Un Codex trop ancien est dit « Codex n'a pas pu dire s'il est connecté : mettez-le à jour… ».
- **Le modèle choisi par défaut** : la pastille dit « Modèle par défaut » tant que Codex n'a pas répondu, comme pour Claude.

## 5. Parcours

1. Ouvrir la colonne Codex par le bouton « Codex » : elle vérifie Codex, met le curseur dans la zone du message.
2. Écrire « Ajoute du lait à ma liste de courses », Entrée : la conversation montre les actions (« Recherche dans l’index », « Modification · courses.md »), puis « Note modifiée : courses.md », le bilan ; la pastille du contexte et celle de la limite apparaissent.
3. Choisir « GPT-6-Luna · Low » dans la pastille du modèle, renvoyer un message : la conversation continue avec ce modèle.
4. Pendant une réponse, cliquer le carré d'arrêt : « Réponse arrêtée ».
5. Ouvrir un second onglet, écrire et envoyer pendant que le premier répond : les deux répondent, chacun dans son onglet ; « Arrêter » ne vise que l'onglet montré.
6. Fermer la colonne pendant une réponse, ou passer à un autre espace de travail : la réponse continue dans son onglet ; rien n'arrive dans un autre.
7. Codex absent ou non connecté : la colonne le dit et la zone du message est grisée.
