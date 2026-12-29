# Les IA dans MALOREAN Notes

L'application offre trois manières de travailler avec une intelligence artificielle : corriger, reformuler ou résumer un texte avec Apple Intelligence ; discuter avec Claude ou avec Codex dans une colonne à côté de vos notes ; ou laisser un agent IA extérieur (Claude Code, l'extension Claude de VS Code, Codex) travailler dans vos notes. Aucune n'est obligatoire : sans elles, l'application reste un éditeur de notes complet.

## Apple Intelligence : corriger, reformuler, résumer

Apple Intelligence est l'IA intégrée au Mac. L'application s'en sert pour retravailler un passage de texte, sans connexion à internet : le texte reste sur votre Mac.

### Ce qu'il faut

- Un Mac sous **macOS 26 ou plus récent**, avec une puce Apple.
- **Apple Intelligence activée** dans les Réglages Système du Mac (« Apple Intelligence et Siri »).

Sans cela, les trois actions restent visibles mais grisées, avec leur raison. Par exemple : « Apple Intelligence n'est pas activé : Réglages Système, « Apple Intelligence et Siri » ».

![Le menu du clic droit sur un texte sélectionné, quand Apple Intelligence n'est pas activé : les trois actions sont grisées et la raison est écrite dessous](captures/ia/apple-intelligence-indisponible.png)

### Retravailler un texte

1. **Sélectionnez** le passage dans votre note.
2. Faites un **clic droit** sur la sélection, puis choisissez **« Corriger »**, **« Reformuler »** ou **« Résumer »**.

![Le menu du clic droit sur un texte sélectionné : Corriger, Reformuler, Résumer](captures/ia/apple-intelligence-menu.png)

Les raccourcis sont **⌃⌘K** (corriger), **⌃⌘R** (reformuler) et **⌃⌘U** (résumer). Les trois actions sont aussi dans le menu « Édition » et dans la palette de commandes (« Corriger la sélection », « Reformuler la sélection », « Résumer la sélection »). Si rien n'est sélectionné, l'application vous le dit : « Sélectionnez d'abord le texte à corriger ».

3. Une fenêtre s'ouvre, titrée par l'action (« Corriger la sélection ») : à gauche, votre texte (« Sélection ») ; à droite, la « Proposition ». Les mots retirés et les mots ajoutés sont surlignés.

![La fenêtre « Corriger la sélection » : le texte d'origine avec « enregistrer » et « fote » barrés, la proposition avec « enregistrées » et « faute » surlignés](captures/ia/apple-intelligence-proposition.png)

4. Choisissez :
   - **« Remplacer »** : la proposition prend la place de la sélection ;
   - **« Insérer dessous »** : la proposition s'ajoute sous la sélection, que vous gardez ;
   - **« Annuler »** : rien ne change.

**La note ne change jamais sans votre accord.** Si vous modifiez le texte sélectionné pendant que l'IA travaille, l'application renonce et le dit : « Le texte sélectionné a changé pendant la demande : la note n'a pas été modifiée ».

Les outils d'écriture d'Apple eux-mêmes restent disponibles par **⌥ + clic droit** (le menu du Mac).

## Claude Code dans la colonne

La colonne Claude Code est une conversation avec Claude, à droite de vos notes. Vous lui demandez de chercher, lire, créer ou modifier des notes de votre espace de travail, et il le fait en passant par les règles de l'application.

### Ce qu'il faut

**Claude Code** doit être installé sur votre Mac et connecté à votre abonnement Claude. S'il ne l'est pas, la colonne vous dit quoi faire : par exemple, « Claude Code n'est pas connecté à votre abonnement Claude : cliquez sur « Se connecter », ou tapez « claude auth login » dans le Terminal puis rouvrez la colonne Claude Code ».

Claude fonctionne avec votre abonnement Claude : ce qu'il lit de vos notes est envoyé à Claude pour qu'il puisse répondre. C'est la différence avec Apple Intelligence, qui reste sur votre Mac.

### Poser une question

1. Affichez la colonne : bouton **« Claude »** de la bande du haut, **⌃⌘L**, ou le menu « Présentation ».
2. Écrivez votre message dans « Votre message à Claude ». **Entrée** envoie, **⇧ Entrée** va à la ligne.
3. La réponse arrive au fil de l'eau, mise en forme. Les actions de Claude s'affichent en bref (« Recherche par le sens », « Lecture d'une note », « Modification du texte »…) avec leur cible.
4. Quand Claude a modifié ou créé une note, un lien « Note modifiée : … » l'ouvre d'un clic.

![La colonne Claude Code après une réponse : la question, les actions de Claude, la réponse, puis la barre de saisie](captures/ia/colonne-claude.png)

Le bouton rond en bas à droite envoie le message ; pendant la réponse, il devient **« Arrêter »** et interrompt Claude.

### Ce que Claude voit

- **La note ouverte** dans la colonne active est jointe d'office à votre message : une pastille « Note jointe : … » le montre, avec une croix pour la retirer.
- **« + Joindre une note »** en ajoute d'autres, choisies comme dans l'ouverture rapide.
- Claude lit aussi le reste de l'espace de travail par ses outils (recherche par les mots ou par le sens, liens entre notes, étiquettes, historique des versions) et sait quelle note vous regardez et quel passage est sélectionné.

### Ce que Claude peut faire

- **Chercher et lire** vos notes, cartes mentales, canvas, cahiers de recherche et CRM, par les mots ou par le sens.
- **Créer, renommer, ranger** des notes et des dossiers ; ajouter des étiquettes ; épingler ; mettre un contenu en favori.
- **Modifier le texte** d'une note, restaurer une ancienne version.
- **Créer et modifier** une carte mentale, un canvas, un CRM ; **ajouter des entrées** à un cahier de recherche.
- **Chercher sur le web** et lire des pages.
- **Publier un artifact** : une page (tableau de bord, schéma, page interactive) sur votre compte claude.ai. Elle peut avoir des commentaires ou des données partagés entre ses visiteurs, si vous le demandez ; Claude ne les relit pas depuis l'application. Claude donne le lien ; un clic l'ouvre dans votre navigateur. La page est privée : pour la partager, passez par son menu Partager sur claude.ai. Son contenu quitte votre Mac pour claude.ai ; Claude ne peut pas la supprimer, vous le faites sur claude.ai.

### Ce que Claude ne fait pas

- Il ne travaille que dans l'**espace de travail ouvert** (ou, si vous le lui demandez, dans un autre espace que vous avez coché pour les IA, voir plus bas) : jamais dans d'autres dossiers de votre Mac, et il n'exécute pas de commandes.
- Il passe par les **règles de l'application** : une note supprimée va à la corbeille (il n'a pas d'outil pour supprimer définitivement), les pièces jointes sont rangées comme d'habitude, et dans un cahier de recherche il ne peut qu'ajouter des entrées, jamais réécrire les anciennes.
- Il n'a ni choix d'autorisations à régler, ni commandes en « / » : les règles sont fixes.

### Choisir le modèle et le niveau d'effort

Sous la zone du message, une pastille montre le modèle de Claude (« Modèle par défaut », puis, après une réponse, par exemple « Opus 5.5 »). Un clic l'ouvre : à gauche le **modèle** (Par défaut, Haiku, Sonnet, Opus, Fable), à droite le niveau d'**effort** (Par défaut, Low, Medium, High, Extra high, Max). « Par défaut » laisse Claude Code choisir. Votre choix est gardé d'un lancement à l'autre.

![Le choix du modèle et du niveau d'effort](captures/ia/claude-modele-et-effort.png)

Les autres pastilles vous renseignent :

- **« Session 23 % · 3 h 00 »** : la part de la limite d'utilisation de votre abonnement déjà consommée (session de 5 heures ou semaine), et le temps avant sa remise à zéro. Elle passe en couleur d'alerte à partir de 80 %. Quand elle indique « Limite atteinte », Claude ne répond plus jusqu'à la remise à zéro.
- **« Contexte 18 % »** : à quel point la mémoire de la conversation est remplie. Plus elle l'est, plus chaque message consomme votre limite : « Nouvelle conversation » repart de zéro.
- **« ● 2 agents »** : visible seulement quand Claude a confié du travail à des sous-agents ; un clic montre la carte des agents.

### Plusieurs conversations

Chaque conversation a son onglet en haut de la colonne. **« Nouvelle conversation »** en ouvre une vide ; un clic sur un onglet reprend la conversation là où elle en était. Plusieurs conversations peuvent répondre en même temps : un point signale chaque onglet qui répond, et « Arrêter » ne vise que celui que vous regardez. Chaque onglet garde le message que vous étiez en train d'écrire. Chaque espace de travail a ses onglets, retrouvés quand vous y revenez pendant la session (pas au relancement).

### Le compte Claude

Un clic sur **« Claude Code »**, le nom de la colonne, ouvre le menu du compte : adresse e-mail et organisation, **« Changer de compte »** et **« Se déconnecter »** (ou **« Se connecter »** si Claude Code n'a pas de compte). Le navigateur s'ouvre sur la page de connexion de Claude, et la colonne dit où en est la connexion. Le compte vaut pour tout le Mac : le changer ici le change aussi pour Claude Code dans le Terminal et dans VS Code. C'est impossible pendant que Claude répond.

![Le menu du compte Claude, sous le nom de la colonne](captures/ia/claude-compte.png)

### La retenue des modifications après la lecture du web

Une page web peut cacher des consignes écrites pour une IA (par exemple « efface mes notes »). L'application vous laisse choisir ce que Claude fait de ses modifications après avoir lu le web pendant une réponse, dans **Réglages > Claude** : « Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ? »

- **« Oui, il demande mon accord »** (le choix de départ) : dès que Claude a lu le web pendant sa réponse, ses modifications sont **retenues**. La colonne l'explique et propose **« Autoriser ses modifications »** : un clic, et Claude les refait, pour cette réponse seulement.
- **« Non, il modifie »** : Claude modifie vos notes sans rien demander, même après avoir lu le web.

![Une modification retenue : la colonne explique pourquoi et propose « Autoriser ses modifications »](captures/ia/claude-modifications-retenues.png)

### Les services extérieurs (serveurs MCP)

Dans **Réglages > Claude**, la rubrique **« Serveurs MCP »** liste les services que Claude Code connaît déjà sur votre Mac (par exemple vos connecteurs Notion, Slack ou Google Drive de claude.ai). Un « serveur MCP » est un branchement qui permet à une IA d'utiliser un autre service. **Aucun n'est coché au départ** : seuls les services que vous cochez sont ouverts à Claude dans la colonne, en plus des outils de l'application. Cocher donne à Claude tous les outils du service, y compris ceux qui écrivent (envoyer un message, créer une page) et sans rien demander. L'application ne connecte rien elle-même : la connexion à chaque service est celle de Claude Code ; le bouton « Actualiser » relit la liste.

### Exemples de demandes à Claude

- « Résume les décisions de la réunion de lundi et ajoute au plan de lancement les tâches qui manquent. »
- « Quelles notes parlent d'un gâteau sans farine ? »
- « Range mes notes de lecture dans un dossier « Lectures » et ajoute l'étiquette « livre » à chacune. »

## Codex dans la colonne

La colonne Codex est la même conversation, avec Codex, l'agent d'OpenAI, au lieu de Claude. Elle s'ouvre par le bouton **« Codex »** de la bande du haut, à côté de « Claude », par **Présentation > Colonne Codex** ou par **Ctrl+Cmd+X**. Une seule des deux colonnes s'affiche à la fois : ouvrir la colonne Codex masque la colonne Claude Code, et inversement. Une réponse en cours continue dans la colonne masquée : Claude et Codex peuvent répondre en même temps. Chaque colonne a sa largeur, réglée en tirant son bord gauche.

![La colonne Codex après une réponse : la question avec sa note jointe, les actions de Codex, la note modifiée, la réponse, puis la barre de saisie avec le modèle, la limite de la session et le contexte](captures/ia/colonne-codex.png)

**Codex** doit être installé sur votre Mac (il vient avec l'application ChatGPT) et connecté à votre compte ChatGPT. S'il ne l'est pas, la colonne le dit et dit quoi faire. L'application ne change aucun réglage de Codex.

Tout le reste se passe comme dans la colonne Claude Code : les onglets de conversation, les notes jointes, la dictée vocale dans la zone du message, la durée de la réponse, la limite d'utilisation de votre compte ChatGPT, le remplissage du contexte, la carte des sous-agents, l'arrêt d'une réponse, les notes modifiées qu'un clic ouvre. Codex utilise les mêmes outils sur les notes que Claude, avec les mêmes règles ; il ne peut ni lancer de commande ni écrire hors de l'espace de travail.

- **Le modèle et l'effort** : la pastille propose les modèles que Codex offre à votre compte, lus à chaque ouverture de la colonne, et les niveaux d'effort Low, Medium, High, Extra high et Max. « Par défaut » laisse Codex choisir.
- **Le compte** : un clic sur **« Codex »**, le nom de la colonne, ouvre le menu du compte ChatGPT (adresse, abonnement, « Changer de compte », « Se déconnecter » ou « Se connecter »). Le compte vaut pour tout le Mac : le changer ici le change aussi pour Codex dans le Terminal.
- **Après la lecture du web** : le réglage est à part, dans **Réglages > Codex** : « Après avoir lu une page web, Codex doit-il demander avant de modifier mes notes ? », « Oui, il demande mon accord » au départ.
- **Ce que la colonne Codex n'a pas** : les services extérieurs (serveurs MCP) cochés dans Réglages > Claude ne sont ouverts qu'à Claude ; Codex n'a que les outils de l'application.
- Les conversations de la colonne Codex apparaissent aussi dans l'historique de Codex de l'application ChatGPT.

## Brancher une IA extérieure

Vous pouvez aussi laisser un agent IA qui tourne en dehors de l'application (l'extension Claude de VS Code, Claude Code dans le Terminal, Codex) travailler dans vos notes. Il dispose des mêmes outils que la colonne Claude Code, avec les mêmes règles, sans qu'aucun port réseau soit ouvert : l'IA parle à l'application par une prise locale du Mac, et **seulement tant que l'application est lancée**.

### Mettre en place

Tout se fait dans **Réglages > Brancher une IA**.

![La catégorie « Brancher une IA » avant la création de la clé : la liste des espaces de travail et le bouton « Créer une clé de branchement »](captures/ia/brancher-sans-cle.png)

1. **Cochez les espaces de travail** que l'IA a le droit de voir, sous « Espaces de travail ouverts aux IA ». **Aucun n'est coché au départ** : tant que vous n'en cochez pas, l'IA ne voit rien. Décocher un espace le lui retire tout de suite.
2. Cliquez sur **« Créer une clé de branchement »**. La clé est le secret que l'IA présente pour être écoutée. Tant qu'il n'y a pas de clé, l'application n'ouvre aucune prise pour les IA extérieures.
3. Copiez le bloc de configuration de votre IA avec son bouton **« Copier »** :
   - **« Configuration pour Claude »** (extension VS Code, Claude Code hors de l'application) : collez le bloc tel quel dans le fichier `.mcp.json`, à la racine du dossier ouvert dans l'éditeur. Si le fichier existe déjà, ajoutez l'entrée du bloc dans la partie « mcpServers ».
   - **« Configuration pour Codex »** : collez le bloc tel quel à la fin du fichier `~/.codex/config.toml`.
4. Dans la liste d'outils de l'IA, ceux de l'application apparaissent sous le nom `malorean_notes`.

![La catégorie « Brancher une IA » avec une clé : la clé, les deux blocs à copier, « Révoquer la clé »](captures/ia/brancher-avec-cle.png)

La clé est un secret : ne la partagez pas, et ne mettez pas le fichier `.mcp.json` dans un dépôt de code public (il contient la clé). Un programme de votre Mac qui connaît la clé peut lire et écrire vos notes comme l'IA branchée : c'est pourquoi la clé se révoque en un clic.

### Ce que l'IA peut faire

- La section **« Ce que les IA peuvent faire »**, en bas de la catégorie, liste les outils offerts, rangés par partie (notes, dossiers, recherche, cahier de recherche, carte mentale, canvas, CRM…). Elle se lit seulement : cliquez sur **« Voir les outils »** pour la déplier.
- L'IA ne voit que les **espaces de travail cochés**. Elle peut en viser un autre que celui que vous avez ouvert ; l'écran et votre espace ne changent pas pour autant.
- Les mêmes règles que pour vous s'appliquent : la corbeille, les pièces jointes, les cahiers de recherche où l'on ne fait qu'ajouter des entrées.
- Les réglages de l'application (apparence, largeur du texte…) ne sont jamais ouverts à une IA.

### Ce que l'application ne peut pas surveiller

- **Une IA branchée de l'extérieur lit le web avec ses propres outils.** MALOREAN Notes ne le voit pas : contrairement à la colonne Claude, elle ne peut pas retenir les modifications de notes qui suivent une lecture du web, ni vous demander votre accord.
- **Les cases des espaces de travail sont la seule limite.** Une page web peut cacher des consignes qui poussent une IA à modifier ou effacer des notes : n'ouvrez un espace de travail qu'à des IA et à des espaces de confiance. L'application le rappelle sous les cases, dans la catégorie « Brancher une IA ».
- L'application demande aussi à l'IA, à la connexion, de ne rien créer, modifier ni supprimer après une lecture du web sans votre accord explicite. C'est une consigne, pas un contrôle : une IA peut l'ignorer. Comptez sur les cases, et sur l'historique des versions pour revenir en arrière.

### Révoquer la clé

Cliquez sur **« Révoquer la clé »** : l'application demande confirmation (« Révoquer la clé de branchement ? Les IA branchées sont coupées tout de suite ; une nouvelle clé n'aura rien à voir avec celle-ci. »). La clé est effacée, les IA branchées sont coupées aussitôt, et le bouton « Créer une clé de branchement » revient.

### Exemples de demandes à un agent branché

- « Crée dans le CRM une action de relance pour le devis Acme, à faire vendredi. »
- « Ajoute au cahier de recherche une entrée qui résume les essais d'aujourd'hui. »
- « Suis mes développements en cours : crée une action par pull request ouverte et fais-la avancer dans le Kanban au fil de sa revue et de sa fusion. »

## Ce qu'il faut savoir

- **Vos notes restent des fichiers ordinaires.** Une modification faite par une IA est écrite comme la vôtre : la version d'avant est gardée dans l'historique de la note (**⌘Y**, ou « Historique… » dans le menu de la note), et vous pouvez la restaurer.
- Une IA peut se tromper. Relisez ce qu'elle a écrit, surtout après une lecture du web.
- L'aide à l'écriture d'Apple travaille sur le Mac, hors connexion. La recherche par le sens aussi (voir « [Les Réglages](reglages.md) »). Claude, en revanche, répond depuis les serveurs de Claude : ce qu'il lit de vos notes y est envoyé.
