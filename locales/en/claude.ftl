# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Hide the Claude Code Column
claude-nouvelle-conversation = New Conversation
claude-nouvelle-conversation-aide = New conversation: open an empty conversation tab; your other conversations stay in their tabs
claude-message-placeholder = Your message to Claude
claude-message-etiquette = Message to Claude
claude-saisie-hauteur = Message field height
claude-arreter = Stop
claude-arreter-aide = Stop the response
claude-envoyer = Send
claude-envoyer-aide = Send (Return)
claude-verification = Checking Claude Code…
claude-travaille = Claude is working…
claude-reponse-arretee = Response stopped
claude-autre-onglet-repond = Claude is responding in another conversation tab: wait for the response to finish, or stop it from that tab, to send a message here.
claude-vide = Ask Claude to read, create or edit the notes in this workspace.
claude-echec = Claude couldn’t respond: { $raison }
claude-notes-jointes-message = Attached notes: { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Attached notes (paths from the workspace):
claude-consigne-autoriser-modifications = I allow the edits that were held back after reading the web, for this response only: make them now.
claude-note-modifiee = Note edited:{ " " }
claude-note-ouvrir = Open the Note
claude-garde-fou-web = Claude read the web during this response: its note edits were held back, in case a web page slipped instructions to it. Allow its edits?
claude-garde-fou-autoriser = Allow Its Edits
claude-garde-fou-autoriser-aide = Claude redoes the held-back edits, for this response only

## Les onglets de conversation
claude-onglets-etiquette = Conversation tabs
claude-onglets-defiler-gauche = Scroll the tabs left
claude-onglets-defiler-droite = Scroll the tabs right
claude-onglet-repond = Claude is responding
claude-onglet-titre-repond = { $titre } · Claude is responding
claude-onglet-fermer-arreter-aide = Stop the response and close the conversation tab
claude-onglet-fermer-aide = Close the conversation tab
claude-onglet-fermer-nomme = Close the conversation tab “{ $titre }”

## Le compte Claude
claude-compte-titre-verification = Claude account · checking…
claude-compte-titre-non-connecte = Claude account · not signed in
claude-compte-titre-connecte = Claude account · signed in
claude-compte-titre-nom = Claude account · { $nom }
claude-compte-partout = The account applies to the whole Mac: changing it here also changes it for Claude Code in Terminal and VS Code.
claude-compte-connecte = Signed in: Claude Code uses this account, in Terminal and VS Code too.
claude-compte-deconnecte = Signed out: Claude Code no longer has an account, in Terminal and VS Code too.
claude-compte-connexion-annulee = Sign-in canceled.
claude-compte-deconnexion-en-cours = Signing Claude Code out…
claude-compte-changement-navigateur = Switching accounts: sign in to the new account in the browser that just opened…
claude-compte-connexion-navigateur = Signing in: finish in the browser that just opened…
claude-compte-changement-en-cours = Switching the Claude account…
claude-compte-pendant-tour = Not possible while Claude is responding
claude-compte-changer = Switch Account
claude-compte-changer-aide = Sign out, then sign in to another Claude account
claude-compte-deconnecter = Sign Out
claude-compte-deconnecter-aide = Sign Claude Code out of this Claude account
claude-compte-connecter = Sign In
claude-compte-connecter-aide = Connect Claude Code to a Claude account, in the browser
claude-compte-menu-aide = Claude account: switch account, sign out or sign in
claude-compte-navigateur-ferme = Browser didn’t open? Open this address:
claude-compte-copier-lien = Copy Link
claude-compte-annuler = Cancel Sign-In

## La carte des agents
claude-carte-agents-titre = Agent map
claude-carte-agents-vide = No subagent has been launched in this conversation.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } subagent
       *[other] { $nombre } subagents
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } subagent
       *[other] { $nombre } subagents
    } · { $actifs } running
claude-agent-etat-en-cours = running
claude-agent-etat-termine = done
claude-agent-etat-en-erreur = failed
claude-agent-etat-interrompu = interrupted
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } action
       *[other] { $nombre } actions
    }
claude-sous-agent = Subagent

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Read
claude-action-recherche = Search
claude-action-ecriture = Write
claude-action-modification = Edit
claude-action-recherche-web = Web search
claude-action-page-web = Web page
claude-action-artifact = Artifact
claude-action-outil-application = App tool
claude-action-outil = Tool
claude-action-etat-en-erreur = failed
claude-action-etat-refusee = refused
claude-action-etat-retenue = held back

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Workspaces
claude-outil-search-notes = Index search
claude-outil-search-by-meaning = Search by meaning
claude-outil-list-tags = Tags
claude-outil-list-folders = Folders
claude-outil-linking-notes = Backlinks
claude-outil-read-note = Reading a note
claude-outil-read-canvas = Reading a canvas
claude-outil-list-templates = Templates
claude-outil-list-versions = History
claude-outil-read-version = Reading a version
claude-outil-create-note = New note
claude-outil-create-folder = New folder
claude-outil-rename-folder = Renaming a folder
claude-outil-move-folder = Moving a folder
claude-outil-trash-folder = Folder moved to Trash
claude-outil-create-note-from-template = Note from a template
claude-outil-trash-note = Moving to Trash
claude-outil-rename-note = Renaming
claude-outil-move-note = Moving
claude-outil-restore-version = Restoring a version
claude-outil-replace-in-note = Editing the text
claude-outil-create-canvas = Creating a canvas
claude-outil-add-canvas-card = New canvas card
claude-outil-change-canvas-card = Changing a canvas card
claude-outil-move-canvas-card = Moving a canvas card
claude-outil-resize-canvas-card = Resizing a canvas card
claude-outil-remove-canvas-card = Canvas card removed
claude-outil-add-canvas-arrow = New canvas arrow
claude-outil-change-canvas-arrow = Changing a canvas arrow
claude-outil-remove-canvas-arrow = Canvas arrow removed
claude-outil-add-canvas-group = New canvas group
claude-outil-change-canvas-group = Changing a canvas group
claude-outil-add-tags = Adding tags
claude-outil-remove-tags = Removing tags
claude-outil-pin-note = Pinning
claude-outil-unpin-note = Unpinning
claude-outil-add-favorite = Adding to favorites
claude-outil-remove-favorite = Removing from favorites
claude-outil-list-favorites = Reading favorites
claude-outil-add-attachment = Attachment
claude-outil-create-research-notebook = Creating a research notebook
claude-outil-add-entry = Adding to the notebook
claude-outil-create-mind-map = Creating a mind map
claude-outil-read-mind-map = Reading a mind map
claude-outil-add-mind-map-child = Adding a child node
claude-outil-add-mind-map-sibling = Adding a sibling node
claude-outil-add-mind-map-root = Adding a root node
claude-outil-edit-mind-map-node = Editing a node
claude-outil-color-mind-map-node = Node color
claude-outil-move-mind-map-node = Moving a node
claude-outil-delete-mind-map-node = Deleting a node
claude-outil-create-crm = Creating a CRM
claude-outil-read-crm = Reading a CRM
claude-outil-create-crm-action = New CRM action
claude-outil-change-crm-action = Changing a CRM action
claude-outil-move-crm-action = Moving a CRM action
claude-outil-delete-crm-action = CRM action moved to Trash
claude-outil-create-crm-person = New CRM person
claude-outil-change-crm-person = Changing a CRM person
claude-outil-delete-crm-person = CRM person moved to Trash
claude-outil-create-crm-company = New CRM company
claude-outil-change-crm-company = Changing a CRM company
claude-outil-delete-crm-company = CRM company moved to Trash
claude-outil-create-crm-project = New CRM project
claude-outil-change-crm-project = Changing a CRM project
claude-outil-delete-crm-project = CRM project moved to Trash
claude-outil-change-crm-stages = Changing the stages of a CRM
claude-outil-viewed-note = Note viewed
claude-outil-show-note = Note shown

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } token
       *[other] { $nombre } tokens
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Choose Claude’s model and effort level
claude-reglages-defaut = Default
claude-reglages-modele = Model
claude-reglages-effort = Effort
claude-modele-defaut = Default model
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
claude-agents-carte-montrer = Show the Agent Map
claude-duree-reponse = Response time
claude-joindre-note = Attach a Note
claude-note-jointe-etiquette = Attached note:{ " " }
claude-note-retirer = Remove “{ $titre }” from the message

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Context { $pourcent }%
claude-contexte-bulle =
    Conversation context { $pourcent }% full: { $utilise } of { $taille } tokens at the end of the last response.
    The fuller it is, the more each message uses your usage limit; “New Conversation” starts over with an empty context.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } d { $heures } h
claude-limite-expliquee = Usage limit of your Claude subscription, reported by Claude Code with each response.
claude-limite-proche = Close to the limit: beyond it, Claude stops responding until the reset.
claude-limite-atteinte-aide = Limit reached: Claude stops responding until the reset.
claude-limite-atteinte = Limit reached
claude-limite-atteinte-delai = Limit reached · { $delai }
claude-limite-session = Session { $pourcent }%
claude-limite-session-delai = Session { $pourcent }% · { $delai }
claude-limite-semaine = Week { $pourcent }%
claude-limite-semaine-delai = Week { $pourcent }% · { $delai }
claude-limite-session-remise = Session (5 hours): reset since the last response.
claude-limite-session-utilisee = Session (5 hours): { $pourcent }% used, resets in { $delai }.
claude-limite-semaine-remise = Week (7 days): reset since the last response.
claude-limite-semaine-utilisee = Week (7 days): { $pourcent }% used, resets in { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = The services Claude can use in the Claude Code column, in addition to the app’s tools. Only the checked servers are open to it.
claude-serveurs-lecture = Reading Claude Code’s servers…
claude-serveurs-actualiser = Refresh
claude-serveurs-vide = Claude Code knows no external MCP server.
claude-serveurs-case-aide = Claude will be able to use all of this server’s tools, including those that write to the service (send a Slack message, create a Notion page…), without asking.
claude-serveurs-etat-connecte = Connected
claude-serveurs-etat-a-connecter = Not connected
claude-serveurs-etat-en-echec = Failed
claude-serveurs-etat-introuvable = Not found
claude-serveurs-groupe-connectes = Connected
claude-serveurs-groupe-a-connecter = Not connected
claude-serveurs-groupe-en-echec = Failed
claude-serveurs-groupe-introuvables = Not found
claude-serveurs-aide-connecteurs = Connect them in the connector settings of claude.ai, then click “Refresh”.
claude-serveurs-aide-terminal = Connect them in Terminal: type { $claude }, then { $mcp }, then click “Refresh”.
claude-serveurs-nombre =
    { $nombre ->
        [one] { $nombre } server
       *[other] { $nombre } servers
    }
claude-serveurs-deplier =
    { $nombre ->
        [one] Show the unchecked server
       *[other] Show the { $nombre } unchecked servers
    }
claude-serveurs-replier = Hide the unchecked servers

## Réglages : clé de branchement
claude-revocation-question = Revoke the connection key? Connected AIs are cut off right away; a new key will have nothing to do with this one.
