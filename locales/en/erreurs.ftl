# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = Invalid folder name: “{ $nom }”
erreurs-nom-de-dossier-illisible = The name of the folder “{ $chemin }” is unreadable
erreurs-emplacement-d-export-invalide = Invalid export location: “{ $emplacement }”
erreurs-empreinte-invalide = Invalid note fingerprint: “{ $empreinte }”
erreurs-nom-de-note-invalide = Invalid note name: “{ $nom }”
erreurs-aucun-numero-libre = No free number for “{ $nom }”: numbers 2 to { $dernier } are all taken
erreurs-version-invalide = Invalid version: “{ $version }”
erreurs-jour-invalide = Invalid day: “{ $jour }” (expected: YYYY-MM-DD)
erreurs-emplacement-vide = The workspace location is empty

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = No workspace is open
erreurs-note-introuvable = The note “{ $chemin }” doesn’t exist
erreurs-nom-pris = The name “{ $chemin }” is already taken
erreurs-renommage-titre-vide = The title is empty
erreurs-fiche-renommee-dans-son-ecran = The name of a CRM record is changed on its own screen
erreurs-note-illisible = The note “{ $chemin }” isn’t readable text (UTF-8): it isn’t opened, to avoid damaging it
erreurs-dossier-introuvable = The folder “{ $chemin }” doesn’t exist
erreurs-dossier-existe = A folder “{ $chemin }” already exists
erreurs-dossier-dans-lui-meme = The folder “{ $chemin }” can’t be moved into itself or into one of its subfolders
erreurs-dossier-fiches-protege = The folder “{ $chemin }” holds the records of a CRM (or the events of an agenda 12): it follows its CRM, which takes it along when the CRM is renamed, moved or put in the trash
erreurs-dossier-fiches-reserve = The folder “{ $chemin }” is reserved for the records of its CRM (or the events of its agenda 12): no other note and no folder goes into it
erreurs-dossier-deja-rempli-crm = A folder “{ $nom }” already contains notes: choose another name for the CRM
erreurs-dossier-deja-rempli-agenda = A folder “{ $nom }” already contains notes: choose another name for the agenda 12
erreurs-fiche-reste-avec-son-crm = “{ $chemin }” is a record of a CRM (or an event of an agenda 12): it stays in the folder of its CRM
erreurs-racine-fixe = The workspace itself can be neither renamed nor moved
erreurs-racine-pas-a-la-corbeille = The workspace itself can’t be moved to Trash
erreurs-piece-jointe-refusee = “{ $type }” can’t be attached to a note: only images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) and PDFs
erreurs-piece-jointe-trop-grande = The file is larger than { $limite } MB: it can’t be attached to a note
erreurs-piece-jointe-existe = An attachment “{ $nom }” already exists
erreurs-piece-jointe-introuvable = The attachment “{ $nom }” can’t be found
erreurs-pas-une-piece-jointe = “{ $lien }” isn’t an attachment of the note
erreurs-piece-jointe-incomplete = The file to attach wasn’t received in full
erreurs-image-incomplete = The image to save wasn’t received in full
erreurs-version-disparue = The version from { $version } no longer exists
erreurs-stockage-indisponible = Storage unavailable: { $raison }
erreurs-index-non-ouvert = The search index of this workspace could not be opened (database busy, permission denied or disk error). Nothing was deleted and your notes are untouched; the workspace is not open. Try again in a moment by opening it again.

## Espaces de travail
erreurs-espace-nom-vide = The workspace name is empty
erreurs-espace-introuvable = No workspace is named “{ $nom }”
erreurs-espace-nom-pris = A workspace is already named “{ $nom }”
erreurs-espace-dossier-pris = This folder is already the workspace “{ $nom }”
erreurs-espace-ouvert-a-garder = The workspace “{ $nom }” is open: switch to another one before removing it

## Types de contenu
erreurs-pas-une-carte-mentale = This note isn’t a mind map
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = This file isn’t a canvas
erreurs-canvas-invalide = This file isn’t a valid canvas: { $detail }
erreurs-pas-un-crm = This note isn’t a CRM
erreurs-entree-pas-un-cahier = This note isn’t a research notebook
erreurs-entree-vide = The entry is empty

## CRM
erreurs-fiche-disparue = This record no longer exists.
erreurs-reference-invalide = “{ $reference }” isn’t a valid reference
erreurs-couleur-inconnue = “{ $couleur }” isn’t a color in the palette
erreurs-canal-inconnu = “{ $canal }” isn’t a channel
erreurs-colonne-inconnue = “{ $colonne }” isn’t a column of this CRM
erreurs-nom-vide = The name is empty.
erreurs-nom-sur-une-ligne = The name must fit on a single line.
erreurs-nom-de-fiche-pris = Another record already has this name.
erreurs-texte-vide = The text is empty.
erreurs-texte-sur-une-ligne = The text must fit on a single line.
erreurs-liste-a-cocher-disparue = This checklist no longer exists.
erreurs-element-disparu = This item no longer exists.
erreurs-commentaire-disparu = This comment no longer exists.
erreurs-etape-vide = The stage name is empty.
erreurs-etape-sur-une-ligne = The stage name must fit on a single line.
erreurs-etape-trop-longue = The stage name can have at most { $maximum } characters.
erreurs-etape-nom-fixe = “{ $todo }”, “{ $done }” and “{ $cancel }” are already columns.
erreurs-etape-prise = Another stage already has this name.
erreurs-etape-inconnue = This stage doesn’t exist.

## Favoris
erreurs-favoris-aucune-note = No Favorites note is chosen.
erreurs-favoris-pas-une-note-simple = Only a plain note can be the Favorites note.
erreurs-favoris-note-pas-favorite = The Favorites note can’t be a favorite itself.
erreurs-favoris-fiche-sans-etoile = A CRM record has no star: only the whole CRM can be a favorite.
erreurs-favoris-evenement-sans-etoile = An event of an Agenda 12 has no star: only the whole Agenda 12 can be a favorite.

## Agenda 12
erreurs-pas-un-agenda-12 = This note isn’t an Agenda 12
erreurs-pas-un-evenement-d-agenda-12 = This note isn’t an event of an Agenda 12
erreurs-mois-inconnu = “{ $mois }” isn’t a month: a number from 1 (January) to 12 (December) is expected.
erreurs-pays-inconnu = “{ $pays }” isn’t a known country: a two-letter code (FR, DE, US…) is expected.
erreurs-colonnes-inconnues = “{ $colonnes }” columns: the grid has 3, 4 or 6 columns.
erreurs-evenement-disparu = This event no longer exists.
erreurs-evenement-deja-clos = This event is already closed out.
erreurs-evenement-pas-clos = This event isn’t closed out.
erreurs-evenement-pas-un-evenement = This file isn’t an event of an Agenda 12.
erreurs-evenement-sans-titre = This event has no title.
erreurs-evenement-sans-mois = This event has no readable month.
erreurs-titre-vide = The title is empty.
erreurs-titre-sur-une-ligne = The title must fit on a single line.
erreurs-annee-hors-limites = The year must be between 1 and 9999.
erreurs-jour-inexistant = This day doesn’t exist in this month.
erreurs-fin-sans-debut = An end requires a start day.
erreurs-fin-avant-debut = The end is before the start.

## IN/OUT
erreurs-in-out-pas-active = IN/OUT is not turned on in this workspace.
erreurs-in-out-mois-futur = A future month is refused.
erreurs-in-out-mois-trop-ancien = A month before { $annee } is refused.
erreurs-in-out-mois-invalide = The month goes from 1 to 12 and the year is written with four digits.
erreurs-in-out-pas-un-in-ou-out = This note is neither an IN nor an OUT.
erreurs-in-out-disparu = This IN or OUT no longer exists.

## Inbox
erreurs-inbox-pas-activee = The Inbox is not turned on in this workspace.
erreurs-inbox-texte-vide = The text is empty.
erreurs-inbox-fichier-refuse = “{ $nom }” is refused: only images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), PDFs and .txt and .md files.
erreurs-inbox-pas-un-element = This note is not an item of the Inbox.
erreurs-inbox-disparu = This item is no longer in the Inbox.
erreurs-inbox-pas-un-texte = This item is not a text.
erreurs-inbox-collage-refuse = This item cannot be pasted here: it stays in the Inbox. An image or a PDF is pasted into a note.

## Aide à l'écriture
erreurs-selection-trop-longue = The selection is longer than { $limite } characters: choose a shorter passage
erreurs-assistant-refus = Apple’s model refused to process this text
erreurs-assistant-echec = The writing assistant failed: { $raison }
erreurs-apple-intelligence-materiel = This Mac can’t use Apple Intelligence
erreurs-apple-intelligence-systeme-trop-ancien = Apple Intelligence requires macOS 26 or later
erreurs-apple-intelligence-desactive = Apple Intelligence isn’t turned on: System Settings, “Apple Intelligence & Siri”
erreurs-apple-intelligence-pas-pret = The Apple Intelligence model isn’t ready yet (still downloading?): try again later
erreurs-assistant-introuvable = The writing assistant can’t be found: reinstall the application

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Voice input: macOS 26 or later required
erreurs-saisie-vocale-moteur-introuvable = The voice input engine can’t be found: reinstall the application.
erreurs-saisie-vocale-acces-refuse = Voice input needs the microphone and speech recognition.
erreurs-saisie-vocale-pas-de-micro = No microphone available.
erreurs-saisie-vocale-arretee = Voice input stopped.
erreurs-saisie-vocale-langue-non-prise-en-charge = Voice input doesn’t support this language.
erreurs-saisie-vocale-telechargement-de-langue = The language model couldn’t be downloaded: check the connection, then try again.
erreurs-saisie-vocale-deja-en-cours = Voice input is already running.
erreurs-saisie-vocale-langue-verrouillee = Stop voice input before changing the language.
erreurs-raccourci-sans-ctrl-ni-cmd = This key types text: add Ctrl or Cmd (with Option or Shift if you like). Only a modifier key (Cmd, Option, Ctrl, Shift) and F1 to F12 work on their own.
erreurs-raccourci-sans-touche = A shortcut needs a key in addition to the modifiers: a letter, a digit or F1 to F12. A modifier key works on its own, with its side (left or right).
erreurs-raccourci-touche-inconnue = This key can’t be used as a shortcut: choose a modifier key on its own, F1 to F12, or Ctrl or Cmd with a letter, a digit or F1 to F12.
erreurs-raccourci-trop-de-touches = A shortcut has only one key in addition to the modifiers.
erreurs-raccourci-touche-fn = The Fn key can’t be used as a shortcut: the application can’t see it. Choose another key.

## Claude Code
erreurs-claude-introuvable = Claude Code can’t be found: install it, then reopen the Claude Code column
erreurs-claude-occupe = Claude is already answering: wait for the answer to finish or stop it
erreurs-claude-arrete = Claude’s answer was stopped
erreurs-claude-sans-reponse = Claude Code stopped without answering: { $raison }
erreurs-claude-deconnexion-echouee = Signing out didn’t work: try again, or type “claude auth logout” in Terminal
erreurs-claude-connexion-echouee = Signing in didn’t work: try again, or type “claude auth login” in Terminal
erreurs-claude-pret = Claude Code is ready, connected to your Claude subscription
erreurs-claude-pas-installe = Claude Code isn’t installed on this Mac: install it, type “claude auth login” in Terminal, then reopen the Claude Code column
erreurs-claude-pas-connecte = Claude Code isn’t connected to your Claude subscription: click “Sign In”, or type “claude auth login” in Terminal then reopen the Claude Code column
erreurs-claude-incompatible = Claude Code doesn’t know { $option }: update it (type “claude update” in Terminal), then reopen the Claude Code column
erreurs-claude-statut-inconnu = Claude Code couldn’t say whether it’s signed in: type “claude auth status” in Terminal to see what’s wrong
erreurs-codex-introuvable = Codex can’t be found: install it, then reopen the Codex column
erreurs-codex-occupe = Codex is already replying: wait for its reply to end or stop it
erreurs-codex-arrete = Codex’s reply was stopped
erreurs-codex-sans-reponse = Codex stopped without replying: { $raison }
erreurs-codex-deconnexion-echouee = signing out didn’t work: try again, or type “codex logout” in Terminal
erreurs-codex-connexion-echouee = signing in didn’t work: try again, or type “codex login” in Terminal
erreurs-codex-pret = Codex is ready, signed in to your ChatGPT account
erreurs-codex-pas-installe = Codex isn’t installed on this Mac: install the ChatGPT or Codex app, type “codex login” in Terminal, then reopen the Codex column
erreurs-codex-pas-connecte = Codex isn’t signed in to your ChatGPT account: click “Sign in”, or type “codex login” in Terminal, then reopen the Codex column
erreurs-codex-statut-inconnu = Codex couldn’t say whether it’s signed in: update it, or type “codex login status” in Terminal to see what’s wrong

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = Claude Code isn’t installed on this Mac: see the Claude Code column, then click “Refresh”.
erreurs-serveurs-mcp-claude-deconnecte = Claude Code isn’t connected to your Claude subscription: connect it in the Claude Code column, then click “Refresh”.
erreurs-serveurs-mcp-claude-muet = Claude Code isn’t responding as expected: see the Claude Code column, then click “Refresh”.
erreurs-serveurs-mcp-liste-echec = Claude Code didn’t return the list of its MCP servers: { $raison }. Click “Refresh”.
erreurs-serveurs-mcp-codex-absent = Codex isn’t installed on this Mac: see the Codex column, then click “Refresh”.
erreurs-serveurs-mcp-codex-deconnecte = Codex isn’t signed in to your ChatGPT account: sign it in from the Codex column, then click “Refresh”.
erreurs-serveurs-mcp-codex-muet = Codex isn’t responding as expected: see the Codex column, then click “Refresh”.
erreurs-serveurs-mcp-codex-liste-echec = Codex didn’t return the list of its MCP servers: { $raison }. Click “Refresh”.
erreurs-conversation-inconnue = The conversation to continue is unknown: start a new one
erreurs-modele-codex-inconnu = This Codex model is unknown: choose another one
erreurs-nom-de-serveur-invalide = “{ $nom }” isn’t an MCP server name
erreurs-branchement-indisponible = Connecting an AI isn’t available

## Recherche par le sens
erreurs-question-vide = The question is empty: write what you’re looking for
erreurs-index-indisponible = The meaning index is unavailable ({ $raison }): rebuild it in Settings
erreurs-index-dimensions = A vector with { $trouvees } dimensions doesn’t come from the model “{ $modele }” ({ $attendues } dimensions)
erreurs-modele-absent = The model “{ $modele }” isn’t downloaded: download it in Settings
erreurs-modele-telechargement-echoue = Downloading the model “{ $modele }” failed ({ $raison }): check your Internet connection and the free disk space, then try again
erreurs-modele-telechargement-interrompu = Downloading the model “{ $modele }” was interrupted: restart it whenever you like
erreurs-modele-fichier-refuse = The file “{ $fichier }” of the model “{ $modele }” was rejected (wrong size or checksum): restart the download
erreurs-modele-suppression-echouee = Deleting the model “{ $modele }” failed ({ $raison }): check the permissions on the models folder
erreurs-modele-calcul-echoue = Computing the meaning failed ({ $raison }): delete the model in Settings, then download it again
erreurs-modele-de-sens-inconnu = Unknown meaning model: “{ $nom }”; available models: “e5-small”, “e5-large”
erreurs-langue-inconnue = Unknown interface language: “{ $nom }”
erreurs-telechargement-deja-en-cours = Downloading the model “{ $modele }” is already in progress: wait for it to finish, or cancel it
erreurs-suppression-pendant-telechargement = The model “{ $modele }” is being downloaded: cancel the download before deleting it
erreurs-sens-modele-absent = The model “{ $modele }” isn’t downloaded: download it in Settings; meanwhile, only the word search answers
erreurs-sens-pas-calcule = The meaning of the notes isn’t computed yet with the model “{ $modele }”: wait a moment; meanwhile, only the word search answers
erreurs-sens-echec = Search by meaning failed ({ $cause }); meanwhile, only the word search answers

## Export, impression, fenêtre, système
erreurs-export-indisponible = Export isn’t available
erreurs-export-non-choisi = The location “{ $emplacement }” was not chosen in the save window: nothing is written
erreurs-presse-papiers-indisponible = The clipboard isn’t available
erreurs-pdf-echec = The PDF couldn’t be written: { $raison }
erreurs-impression-echec = Printing couldn’t start: { $raison }
erreurs-menu-echec = The menu bar couldn’t be built: { $raison }
erreurs-pas-une-adresse-web = “{ $texte }” isn’t a web address
erreurs-reglages-macos-pas-ouverts = macOS System Settings didn’t open: { $raison }
erreurs-interne = Internal error: { $raison }
erreurs-journal-technique-indisponible = The technical log isn’t available
