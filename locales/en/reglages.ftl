# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Settings categories
reglages-vue-nombre-invalide = A whole number between { $min } and { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Intelligence

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Preview
reglages-apercu-note-titre = Launch plan
reglages-apercu-note-texte = Goal: ship the **closed beta** before the end of January.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Writing
reglages-categorie-claude = Claude
reglages-categorie-index = Index
reglages-categorie-branchement = Connect an AI

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Templates
reglages-groupe-journal = Journal
reglages-groupe-sens = Search by meaning

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Characters per page
reglages-caracteres-aide = For the page count in the banner, spaces included. One manuscript page: 1,500.
reglages-police-etiquette = Font
reglages-police-aide = For the text of notes.
reglages-police-serif = Serif
reglages-police-sans = Sans serif
reglages-police-mono = Monospaced
reglages-taille-etiquette = Text size
reglages-taille-aide = For the text of notes.
reglages-taille-petite = Small
reglages-taille-moyenne = Medium
reglages-taille-grande = Large
reglages-taille-tres-grande = Extra large
reglages-largeur-etiquette = Text width
reglages-largeur-aide = Width of the text column in the window.
reglages-largeur-etroite = Narrow
reglages-largeur-moyenne = Medium
reglages-largeur-large = Wide
reglages-largeur-tres-large = Extra wide
reglages-apparence-etiquette = Appearance
reglages-apparence-aide = System: light or dark, like the Mac.
reglages-apparence-claire = Light
reglages-apparence-sombre = Dark
reglages-apparence-systeme = System
reglages-claude-modifications-etiquette = After reading a web page, should Claude ask before editing my notes?
reglages-claude-modifications-aide = A web page can hide instructions written for an AI (for example “delete my notes”). With “Yes”, as soon as Claude has read a web page during its response, each of its edits waits for your approval.
reglages-claude-modifications-autoriser = No, it edits
reglages-claude-modifications-demander = Yes, it asks for my approval
reglages-codex-modifications-etiquette = After reading a web page, should Codex ask before editing my notes?
reglages-codex-modifications-aide = A web page can hide instructions written for an AI (for example “delete my notes”). With “Yes”, as soon as Codex has read a web page during its response, each of its edits waits for your approval.
reglages-codex-modifications-autoriser = No, it edits
reglages-codex-modifications-demander = Yes, it asks for my approval

# Les modèles de note
reglages-modeles-dossier-etiquette = Templates folder
reglages-modeles-dossier-aide = Each note in this folder is a template, for “New Note from a Template”.
reglages-modeles-aucun = None
reglages-modeles-dossier-absent = No templates folder: choose one in Settings.
reglages-modeles-dossier-vide = The templates folder “{ $dossier }” contains no notes.
reglages-modeles-titre = Template title
reglages-modeles-aucun-resultat = No matching template

# Le journal
reglages-journal-dossier-etiquette = Journal folder
reglages-journal-dossier-aide = Created if needed. The daily note is filed there under its date, for “Daily Note”.
reglages-journal-au-lancement = Create the daily note at launch

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Weekly reports folder
reglages-reporting-dossier-aide = Created when needed, with one subfolder per year. Changing it moves no existing weekly report.
reglages-reporting-premier-jour-etiquette = First day of the week
reglages-reporting-premier-jour-aide = Sets the first and last day of each weekly report, and its week number. Changes no existing weekly report.
reglages-reporting-jours-actifs-etiquette = Active days
reglages-reporting-dernier-jour = At least one day stays active: this box cannot be unchecked.

# L'index de mots
reglages-index-lecture = Reading the index status…
reglages-index-barre = Note index
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } note indexed
   *[other] { $affiche } notes indexed
  }
reglages-index-derniere-reconstruction = Last rebuild: { $quand }
reglages-index-jamais-reconstruit = Last rebuild: none since launch
reglages-index-ecrit = { $fait } of { $total }, { $pourcentage }%

# La recherche par le sens
reglages-sens-lecture = Reading the meaning status…
reglages-sens-reconstruire = Rebuild the meaning index
reglages-sens-barre = Meaning index
reglages-sens-telecharger = Download
reglages-sens-utilise = in use
reglages-sens-telecharge = downloaded
reglages-sens-non-telecharge = not downloaded
reglages-sens-action-nom = { $action } “{ $modele }”
reglages-sens-taille = { $nombre } MB
reglages-sens-progression = { $fait } of { $total } ({ $pourcentage }%)
reglages-sens-calcul = Computing meaning: { $fait } / { $total } segments
reglages-sens-notes = Notes: { $nombre }
reglages-sens-notes-sans-texte = Notes: { $nombre } ({ $sans } without text)
reglages-sens-segments = Segments: { $nombre }
reglages-sens-segments-calcules = Segments computed: { $fait } of { $total }
reglages-sens-attente = Computing meaning is waiting: the model “{ $modele }” is not downloaded. Click “Download” above.
reglages-sens-reconstruction-annoncee = The meaning index needs rebuilding: computing starts over.

# Les favoris
reglages-favoris-aucune = None
reglages-favoris-note-etiquette = Favorites note
reglages-favoris-note-aide = Favorites live in a single note, which you organize as you like. The star on a content adds or removes a link there.
reglages-favoris-nom-etiquette = Note name
reglages-favoris-nom-propose = Favorites
reglages-favoris-dossier-etiquette = Folder
reglages-favoris-dossier-aide = The note is created in this folder.
reglages-favoris-choisir = Choose a Note
reglages-favoris-creer-la-note = Create the Favorites Note
reglages-favoris-arreter = Stop Using a Favorites Note
reglages-favoris-ajoute = Added to favorites
reglages-favoris-retire = Removed from favorites
reglages-etoile-nom = Star
reglages-etoile-ajouter = Add to Favorites
reglages-etoile-retirer = Remove from Favorites

# Brancher une IA
reglages-branchement-lecture = Reading the connection key…
reglages-branchement-objet = Gives MALOREAN Notes’ tools to an outside AI, such as the Claude extension for VS Code or Codex. No network port is opened: the AI is only listened to while the app is running.
reglages-branchement-espaces-titre = Workspaces open to AIs
reglages-branchement-espaces-aide = Connected AIs only see the checked workspaces; none is checked at first.
reglages-branchement-web = An AI connected from outside reads the web with its own tools: the app can neither see this nor hold back its note changes, as it does for the Claude column. The checkboxes above are the only limit: open a workspace only to AIs and workspaces you trust.
reglages-branchement-espaces-lecture = Reading the workspaces…
reglages-branchement-espaces-vide = No workspace: add one from the workspace picker.
reglages-branchement-coller-claude = Paste this block as is into the file { $fichier }, at the root of the folder open in the editor. If the file already exists, add the block’s entry to “mcpServers”.
reglages-branchement-coller-codex = Paste this block as is at the end of the file { $fichier }.
reglages-branchement-copie = ✓ Copied
reglages-branchement-copier-nom = Copy: { $titre }
reglages-branchement-copie-nom = Copied: { $titre }
reglages-branchement-cle-creee = Connection key created on { $date }.
reglages-branchement-cle = Connection key
reglages-branchement-config-claude = Configuration for Claude (VS Code extension, Claude Code outside the app)
reglages-branchement-config-codex = Configuration for Codex
reglages-branchement-creer = Create a Connection Key

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = What AIs can do
reglages-outils-ia-objet = The MALOREAN Notes tools that connected AIs can use, by section. They only use them in the workspaces checked above.
reglages-outils-ia-lecture = Reading the tools…
reglages-outils-ia-voir = View the tools ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } tool
   *[other] { $nombre } tools
  }
reglages-outils-ia-partie-espaces-et-ecran = Workspaces and screen
reglages-outils-ia-partie-recherche = Search
reglages-outils-ia-partie-notes = Notes
reglages-outils-ia-partie-dossiers = Folders
reglages-outils-ia-partie-etiquettes-et-epingles = Tags and pins
reglages-outils-ia-partie-historique = Version history
reglages-outils-ia-partie-modeles = Note templates
reglages-outils-ia-partie-pieces-jointes = Attachments
reglages-outils-ia-partie-cahier-de-recherche = Research notebook

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Interface language
reglages-langue-aide = “Automatic” follows the language of your Mac. Changing the language saves what you are typing, then reloads the window. Your notes do not change.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Finish voice input before changing the language.
reglages-langue-refus-telechargement = Wait for the model download to finish before changing the language.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Technical Log
reglages-journal-technique-objet = What the app tells about itself so an incident can be understood afterwards: one line per event, with the operation, its result and an error code. Never the content of notes, of conversations with Claude, or secrets. Nothing leaves this Mac, and the oldest files are deleted automatically.
reglages-journal-technique-dossier = Technical log folder
reglages-journal-technique-lecture = Reading the technical log folder…
reglages-journal-technique-ouvrir = Show in Finder
reglages-journal-technique-ouvrir-aide = Opens the technical log folder in the Finder
reglages-journal-technique-version = App version
reglages-journal-technique-commit = Version commit
reglages-journal-technique-commit-inconnu = unknown
reglages-journal-technique-commit-modifie = { $commit } (uncommitted changes)
reglages-journal-technique-version-lecture = Reading the app version…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = Component status
reglages-composants-objet = Each component is checked on request, when this category opens or when you click “Check”: nothing runs in the background and nothing is written to your notes. “Unknown” means no proof could be obtained.
reglages-composants-verifier = Check
reglages-composants-verifier-aide = Checks the status of every component now
reglages-composants-lecture = Checking…
reglages-composants-liste = App components
reglages-composant-workspace = Open workspace
reglages-composant-notes-index = Notes index
reglages-composant-meaning-search = Search by meaning
reglages-composant-app-tools = AI tools server
reglages-composant-technical-log = Technical log
reglages-composant-preferences = Preferences
reglages-etat-operational = Operational
reglages-etat-degraded = Degraded
reglages-etat-unavailable = Unavailable
reglages-etat-unknown = Unknown
reglages-raison-no-workspace-open = No workspace is open: nothing to check.
reglages-raison-workspace-readable = The workspace folder can be read.
reglages-raison-workspace-unreadable = The workspace folder cannot be read.
reglages-raison-index-answers = The index responds and keeps up with the notes.
reglages-raison-index-to-rebuild = The index could not keep up with a change: rebuild it in the Index category.
reglages-raison-index-unreadable = The index does not respond.
reglages-raison-meaning-model-missing = The chosen meaning model is not downloaded: search uses words only.
reglages-raison-meaning-ready = The model is downloaded and every segment has its vector.
reglages-raison-meaning-vectors-incomplete = Meaning vectors are still being computed: search by meaning is partial.
reglages-raison-meaning-unreadable = The chosen model or the meaning index cannot be read.
reglages-raison-tools-listening = The local tools socket responds.
reglages-raison-tools-closed = The local tools socket does not respond: AIs cannot connect to it.
reglages-raison-log-writable = The log folder exists and can be written.
reglages-raison-log-mute = The log has no folder: it is silent.
reglages-raison-log-folder-unusable = The log folder has disappeared or can no longer be written to.
reglages-raison-preferences-readable = Preferences can be read.
reglages-raison-preferences-set-aside = Unreadable preferences were set aside: settings are back to their defaults.
reglages-raison-preferences-unreadable = Preferences cannot be read.
reglages-raison-not-checkable = This check is not available in this app.
reglages-diagnostic-titre = Local diagnostic
reglages-diagnostic-objet = A text file to read before passing it to whoever is helping you: app version and commit, component status, non-sensitive settings and recent excerpts of the technical log. It contains no note title or content, no folder name, no path, no token. Nothing is sent: you save it wherever you like.
reglages-diagnostic-plantages = If the app closed abruptly, macOS keeps its crash report in ~/Library/Logs/DiagnosticReports. The diagnostic does not read it.
reglages-diagnostic-preparer = Prepare the diagnostic
reglages-diagnostic-preparer-aide = Prepares the diagnostic and shows it here, without saving anything
reglages-diagnostic-lecture = Preparing the diagnostic…
reglages-diagnostic-apercu = Diagnostic content
reglages-diagnostic-enregistrer = Save as…
reglages-diagnostic-enregistrer-aide = Saves this text to the file you choose
reglages-diagnostic-enregistre = Diagnostic saved to { $chemin }
