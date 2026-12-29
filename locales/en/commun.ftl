# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Try Again
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
    [one] { $jour }st
    [two] { $jour }nd
    [few] { $jour }rd
   *[other] { $jour }th
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } at { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Shift

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automatic
commun-langue = Language

# Boutons et actions : le même mot partout
commun-ajouter = Add
commun-aide = Help
commun-annuler = Cancel
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Undo
commun-clore = Close Out
commun-creer = Create
commun-enregistrer = Save
commun-fermer = Close
commun-modifier = Edit
commun-remplacer = Replace
commun-renommer = Rename
commun-restaurer = Restore
commun-retirer = Remove
commun-supprimer = Delete
commun-annuler-le-telechargement = Cancel Download
commun-diviser-la-colonne = Split Column
commun-exporter-en-image = Export as Image
commun-lier-une-note = Link a Note
commun-revoquer-la-cle = Revoke Key

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Paste
commun-copier = Copy
commun-couper = Cut
commun-retablir = Redo
commun-tout-selectionner = Select All
commun-masquer-les-autres = Hide Others
commun-placer-dans-le-dock = Add to Dock

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Note
commun-type-cahier-de-recherche = Research Notebook
commun-type-carte-mentale = Mind Map
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Company
commun-type-personne = Person
commun-type-projet = Project
commun-type-action = Action
commun-type-reporting = Weekly report
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Settings
commun-corbeille = Trash
commun-placer-dans-la-corbeille = Move to Trash
commun-recentes = Recent
commun-etiquettes = Tags
commun-liens-entrants = Backlinks
commun-notes-proches = Related Notes
commun-imprimer-ellipse = Print…
commun-exporter-ellipse = Export…
commun-historique-ellipse = History…
commun-plein-ecran = Full Screen
commun-nouveau-dossier = New Folder
commun-dossiers = Folders
commun-toutes-les-notes = All Notes
commun-nouvelle-note = New Note
commun-nouveau-crm = New CRM
commun-nouvel-agenda-12 = New Agenda 12
commun-nouvelle-carte-mentale = New Mind Map
commun-nouveau-cahier-de-recherche = New Research Notebook
commun-nouvelle-note-depuis-un-modele = New Note from a Template
commun-changer-d-espace-de-travail = Switch Workspace
commun-retirer-un-espace-de-travail = Remove a Workspace
commun-renommer-l-espace-de-travail-ellipse = Rename Workspace…
commun-ajouter-un-espace-de-travail-ellipse = Add Workspace…
commun-plan-de-la-note = Note Outline
commun-rechercher-dans-toutes-les-notes = Search All Notes
commun-a-propos = About MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Close Tab
commun-copier-en-markdown = Copy as Markdown
commun-copier-en-texte-mis-en-forme = Copy as Formatted Text
commun-trier-par = Sort By
commun-trier-la-liste = Sort List
commun-reconstruire-l-index = Rebuild the Index
commun-saisie-vocale = Voice Input
commun-aucune-note-ne-correspond = No matching notes
commun-titre-de-la-note = Note title
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = MCP Servers
commun-racine = Root
commun-exportee-dans = “{ $titre }” exported to { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Today
commun-mois-precedent = Previous Month
commun-mois-suivant = Next Month
commun-date = Date
commun-titre = Title
commun-couleur = Color
commun-sans-couleur = No Color
commun-affichage = View
commun-favoris = Favorites

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = View Controls
commun-zoom-arriere = Zoom Out
commun-zoom-avant = Zoom In
commun-niveau-de-zoom = Zoom Level
commun-tout-afficher = Show Everything
commun-mois = Month
commun-mois-annee = { $mois } { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin }: { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Drag to change the height; double-click: default height
