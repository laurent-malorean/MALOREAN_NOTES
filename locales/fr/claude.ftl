# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Masquer la colonne Claude Code
claude-nouvelle-conversation = Nouvelle conversation
claude-nouvelle-conversation-aide = Nouvelle conversation : ouvrir un onglet de conversation vide ; les autres conversations restent dans leurs onglets
claude-message-placeholder = Votre message à Claude
claude-message-etiquette = Message à Claude
claude-saisie-hauteur = Hauteur de la zone du message
claude-arreter = Arrêter
claude-arreter-aide = Arrêter la réponse
claude-envoyer = Envoyer
claude-envoyer-aide = Envoyer (Entrée)
claude-verification = Vérification de Claude Code…
claude-travaille = Claude travaille…
claude-reponse-arretee = Réponse arrêtée
claude-autre-onglet-repond = Claude répond dans un autre onglet de conversation : attendez la fin de sa réponse, ou arrêtez-la depuis cet onglet, pour envoyer un message ici.
claude-vide = Demandez à Claude de lire, créer ou modifier les notes de cet espace de travail.
claude-echec = Claude n'a pas pu répondre : { $raison }
claude-notes-jointes-message = Notes jointes : { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Notes jointes (chemins depuis l'espace de travail) :
claude-consigne-autoriser-modifications = J’autorise les modifications retenues après la lecture du web, pour cette réponse seulement : fais-les maintenant.
claude-note-modifiee = Note modifiée :{ " " }
claude-note-ouvrir = Ouvrir la note
claude-garde-fou-web = Claude a lu le web pendant cette réponse : ses modifications de notes ont été retenues, au cas où une page web lui aurait glissé des instructions. Autoriser ses modifications ?
claude-garde-fou-autoriser = Autoriser ses modifications
claude-garde-fou-autoriser-aide = Claude refait les modifications retenues, pour cette réponse seulement

## Les onglets de conversation
claude-onglets-etiquette = Onglets de conversation
claude-onglets-defiler-gauche = Faire défiler les onglets vers la gauche
claude-onglets-defiler-droite = Faire défiler les onglets vers la droite
claude-onglet-repond = Claude répond
claude-onglet-titre-repond = { $titre } · Claude répond
claude-onglet-fermer-arreter-aide = Arrêter la réponse et fermer l'onglet de conversation
claude-onglet-fermer-aide = Fermer l'onglet de conversation
claude-onglet-fermer-nomme = Fermer l'onglet de conversation « { $titre } »

## Le compte Claude
claude-compte-titre-verification = Compte Claude · vérification…
claude-compte-titre-non-connecte = Compte Claude · non connecté
claude-compte-titre-connecte = Compte Claude · connecté
claude-compte-titre-nom = Compte Claude · { $nom }
claude-compte-partout = Le compte vaut pour tout le Mac : le changer ici le change aussi pour Claude Code dans le Terminal et VS Code.
claude-compte-connecte = Connecté : Claude Code utilise ce compte, aussi dans le Terminal et VS Code.
claude-compte-deconnecte = Déconnecté : Claude Code n'a plus de compte, aussi dans le Terminal et VS Code.
claude-compte-connexion-annulee = Connexion annulée.
claude-compte-deconnexion-en-cours = Déconnexion de Claude Code…
claude-compte-changement-navigateur = Changement de compte : connectez-vous au nouveau compte dans le navigateur qui vient de s'ouvrir…
claude-compte-connexion-navigateur = Connexion : terminez-la dans le navigateur qui vient de s'ouvrir…
claude-compte-changement-en-cours = Changement du compte Claude en cours…
claude-compte-pendant-tour = Impossible pendant que Claude répond
claude-compte-changer = Changer de compte
claude-compte-changer-aide = Se déconnecter, puis se connecter à un autre compte Claude
claude-compte-deconnecter = Se déconnecter
claude-compte-deconnecter-aide = Déconnecter Claude Code de ce compte Claude
claude-compte-connecter = Se connecter
claude-compte-connecter-aide = Connecter Claude Code à un compte Claude, dans le navigateur
claude-compte-menu-aide = Compte Claude : changer de compte, se déconnecter ou se connecter
claude-compte-navigateur-ferme = Le navigateur ne s'est pas ouvert ? Ouvrez cette adresse :
claude-compte-copier-lien = Copier le lien
claude-compte-annuler = Annuler la connexion

## La carte des agents
claude-carte-agents-titre = Carte des agents
claude-carte-agents-vide = Aucun sous-agent lancé dans cette conversation.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } sous-agent
       *[other] { $nombre } sous-agents
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } sous-agent
       *[other] { $nombre } sous-agents
    } · { $actifs } en cours
claude-agent-etat-en-cours = en cours
claude-agent-etat-termine = terminé
claude-agent-etat-en-erreur = en erreur
claude-agent-etat-interrompu = interrompu
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } action
       *[other] { $nombre } actions
    }
claude-sous-agent = Sous-agent

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Lecture
claude-action-recherche = Recherche
claude-action-ecriture = Écriture
claude-action-modification = Modification
claude-action-recherche-web = Recherche sur le web
claude-action-page-web = Page web
claude-action-artifact = Artifact
claude-action-outil-application = Outil de l’application
claude-action-outil = Outil
claude-action-etat-en-erreur = en erreur
claude-action-etat-refusee = refusée
claude-action-etat-retenue = retenue

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Espaces de travail
claude-outil-search-notes = Recherche dans l’index
claude-outil-search-by-meaning = Recherche par le sens
claude-outil-list-tags = Étiquettes
claude-outil-list-folders = Dossiers
claude-outil-linking-notes = Liens entrants
claude-outil-read-note = Lecture d’une note
claude-outil-read-canvas = Lecture d’un canvas
claude-outil-list-templates = Modèles
claude-outil-list-versions = Historique
claude-outil-read-version = Lecture d’une version
claude-outil-create-note = Nouvelle note
claude-outil-create-folder = Nouveau dossier
claude-outil-rename-folder = Renommage d’un dossier
claude-outil-move-folder = Déplacement d’un dossier
claude-outil-trash-folder = Dossier à la corbeille
claude-outil-create-note-from-template = Note depuis un modèle
claude-outil-trash-note = Mise à la corbeille
claude-outil-rename-note = Renommage
claude-outil-move-note = Déplacement
claude-outil-restore-version = Restauration d’une version
claude-outil-replace-in-note = Modification du texte
claude-outil-create-canvas = Création d’un canvas
claude-outil-add-canvas-card = Nouvelle carte de canvas
claude-outil-change-canvas-card = Changement d’une carte de canvas
claude-outil-move-canvas-card = Déplacement d’une carte de canvas
claude-outil-resize-canvas-card = Redimensionnement d’une carte de canvas
claude-outil-remove-canvas-card = Carte de canvas retirée
claude-outil-add-canvas-arrow = Nouvelle flèche de canvas
claude-outil-change-canvas-arrow = Changement d’une flèche de canvas
claude-outil-remove-canvas-arrow = Flèche de canvas retirée
claude-outil-add-canvas-group = Nouveau groupe de canvas
claude-outil-change-canvas-group = Changement d’un groupe de canvas
claude-outil-add-tags = Ajout d’étiquettes
claude-outil-remove-tags = Retrait d’étiquettes
claude-outil-pin-note = Épinglage
claude-outil-unpin-note = Désépinglage
claude-outil-add-favorite = Ajout aux favoris
claude-outil-remove-favorite = Retrait des favoris
claude-outil-list-favorites = Lecture des favoris
claude-outil-add-attachment = Pièce jointe
claude-outil-create-research-notebook = Création d’un cahier de recherche
claude-outil-add-entry = Ajout au cahier
claude-outil-create-mind-map = Création d’une carte mentale
claude-outil-read-mind-map = Lecture d’une carte mentale
claude-outil-add-mind-map-child = Ajout d’un nœud enfant
claude-outil-add-mind-map-sibling = Ajout d’un nœud frère
claude-outil-add-mind-map-root = Ajout d’un nœud racine
claude-outil-edit-mind-map-node = Modification d’un nœud
claude-outil-color-mind-map-node = Couleur d’un nœud
claude-outil-move-mind-map-node = Déplacement d’un nœud
claude-outil-delete-mind-map-node = Suppression d’un nœud
claude-outil-create-crm = Création d’un CRM
claude-outil-read-crm = Lecture d’un CRM
claude-outil-create-crm-action = Nouvelle action de CRM
claude-outil-change-crm-action = Changement d’une action de CRM
claude-outil-move-crm-action = Déplacement d’une action de CRM
claude-outil-delete-crm-action = Action de CRM à la corbeille
claude-outil-create-crm-person = Nouvelle personne de CRM
claude-outil-change-crm-person = Changement d’une personne de CRM
claude-outil-delete-crm-person = Personne de CRM à la corbeille
claude-outil-create-crm-company = Nouvelle entreprise de CRM
claude-outil-change-crm-company = Changement d’une entreprise de CRM
claude-outil-delete-crm-company = Entreprise de CRM à la corbeille
claude-outil-create-crm-project = Nouveau projet de CRM
claude-outil-change-crm-project = Changement d’un projet de CRM
claude-outil-delete-crm-project = Projet de CRM à la corbeille
claude-outil-change-crm-stages = Changement des étapes d’un CRM
claude-outil-viewed-note = Note regardée
claude-outil-show-note = Note montrée

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } jeton
       *[other] { $nombre } jetons
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Choisir le modèle de Claude et le niveau d'effort
claude-reglages-defaut = Par défaut
claude-reglages-modele = Modèle
claude-reglages-effort = Effort
claude-modele-defaut = Modèle par défaut
claude-modele-haiku = Haiku
claude-modele-sonnet = Sonnet
claude-modele-opus = Opus
claude-modele-fable = Fable
claude-effort-low = Low
claude-effort-medium = Medium
claude-effort-high = High
claude-effort-extra-high = Extra high
claude-effort-max = Max

## La barre de saisie : pastilles
claude-agents-pastille =
    { $nombre ->
        [one] ● { $nombre } agent
       *[other] ● { $nombre } agents
    }
claude-agents-carte-montrer = Montrer la carte des agents
claude-duree-reponse = Durée de la réponse
claude-joindre-note = Joindre une note
claude-note-jointe-etiquette = Note jointe :{ " " }
claude-note-retirer = Retirer « { $titre } » du message

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Contexte { $pourcent } %
claude-contexte-bulle =
    Contexte de la conversation rempli à { $pourcent } % : { $utilise } sur { $taille } jetons à la fin de la dernière réponse.
    Plus il est rempli, plus chaque message use la limite d'utilisation ; « Nouvelle conversation » repart d'un contexte vide.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } j { $heures } h
claude-limite-expliquee = Limite d'utilisation de votre abonnement Claude, annoncée par Claude Code à chaque réponse.
claude-limite-proche = Bientôt la limite : au-delà, Claude ne répond plus jusqu'à la remise à zéro.
claude-limite-atteinte-aide = Limite atteinte : Claude ne répond plus jusqu'à la remise à zéro.
claude-limite-atteinte = Limite atteinte
claude-limite-atteinte-delai = Limite atteinte · { $delai }
claude-limite-session = Session { $pourcent } %
claude-limite-session-delai = Session { $pourcent } % · { $delai }
claude-limite-semaine = Semaine { $pourcent } %
claude-limite-semaine-delai = Semaine { $pourcent } % · { $delai }
claude-limite-session-remise = Session (5 heures) : remise à zéro faite depuis la dernière réponse.
claude-limite-session-utilisee = Session (5 heures) : { $pourcent } % utilisés, remise à zéro dans { $delai }.
claude-limite-semaine-remise = Semaine (7 jours) : remise à zéro faite depuis la dernière réponse.
claude-limite-semaine-utilisee = Semaine (7 jours) : { $pourcent } % utilisés, remise à zéro dans { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = Les services que Claude peut utiliser dans la colonne Claude Code, en plus des outils de l'application. Seuls les serveurs cochés lui sont ouverts.
claude-serveurs-lecture = Lecture des serveurs de Claude Code…
claude-serveurs-actualiser = Actualiser
claude-serveurs-vide = Claude Code ne connaît aucun serveur MCP extérieur.
claude-serveurs-case-aide = Claude pourra se servir de tous les outils de ce serveur, y compris ceux qui écrivent dans le service (envoyer un message Slack, créer une page Notion…), sans rien demander.
claude-serveurs-etat-connecte = Connecté
claude-serveurs-etat-a-connecter = À connecter
claude-serveurs-etat-en-echec = En échec
claude-serveurs-etat-introuvable = Introuvable
claude-serveurs-groupe-connectes = Connectés
claude-serveurs-groupe-a-connecter = À connecter
claude-serveurs-groupe-en-echec = En échec
claude-serveurs-groupe-introuvables = Introuvables
claude-serveurs-aide-connecteurs = Connectez-les dans les réglages des connecteurs de claude.ai, puis cliquez sur « Actualiser ».
claude-serveurs-aide-terminal = Connectez-les dans le Terminal : tapez { $claude }, puis { $mcp }, puis cliquez sur « Actualiser ».
claude-serveurs-nombre =
    { $nombre ->
        [1] { $nombre } serveur
       *[other] { $nombre } serveurs
    }
claude-serveurs-deplier =
    { $nombre ->
        [1] Afficher le serveur non coché
       *[other] Afficher les { $nombre } serveurs non cochés
    }
claude-serveurs-replier = Masquer les serveurs non cochés

## Réglages : clé de branchement
claude-revocation-question = Révoquer la clé de branchement ? Les IA branchées sont coupées tout de suite ; une nouvelle clé n'aura rien à voir avec celle-ci.
