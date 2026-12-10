# Le résumé d'une phrase de chaque outil offert aux IA (doc/specs/multilingue.md § 7), montré par l'écran
# « Ce que les IA peuvent faire » des Réglages. Une clé par outil : `outils-mcp-` suivi du nom de l'outil, tirets
# à la place des soulignés. La description que lit l'IA est en anglais, dans le code (fiche 0110) ; ces phrases
# sont pour l'humain et ne la reprennent pas. La CI refuse un outil sans résumé dans une langue, et un résumé
# sans outil.

# Espaces de travail et écran
outils-mcp-list-workspaces = Tells the AI which workspaces you have opened to it.
outils-mcp-viewed-note = Lets the AI see the note you are viewing and the text you have selected.
outils-mcp-show-note = Lets the AI show you a note by opening it on your screen.

# Recherche
outils-mcp-search-notes = Searches notes with the app’s index, by words, tag, folder or type.
outils-mcp-search-by-meaning = Searches notes by what they say, even without the exact words.
outils-mcp-linking-notes = Finds the notes that link to a note.

# Notes
outils-mcp-read-note = Reads the text of a note.
outils-mcp-create-note = Creates a note, with its title and text.
outils-mcp-replace-in-note = Corrects a passage of a note, the old text staying in the history.
outils-mcp-rename-note = Changes the title of a note, and so the name of its file.
outils-mcp-move-note = Moves a note to another folder.
outils-mcp-trash-note = Moves a note to the Trash, where you can restore it.

# Dossiers
outils-mcp-list-folders = Shows the folder tree of the workspace.
outils-mcp-create-folder = Creates a folder.
outils-mcp-rename-folder = Renames a folder without touching its content.
outils-mcp-move-folder = Moves a folder into another, with everything it contains.
outils-mcp-trash-folder = Moves a folder and its content to the Trash.

# Étiquettes et épingles
outils-mcp-list-tags = Lists the tags in use, with the number of notes for each.
outils-mcp-add-tags = Adds tags to a note, a canvas or a CRM record.
outils-mcp-remove-tags = Removes tags from a content.
outils-mcp-pin-note = Pins a note to the top of the list.
outils-mcp-unpin-note = Unpins a note.

# Favoris
outils-mcp-add-favorite = Puts a content in your favorites.
outils-mcp-remove-favorite = Removes a content from your favorites.
outils-mcp-list-favorites = Reads the list of your favorites.

# Historique des versions
outils-mcp-list-versions = Lists the saved versions of a note.
outils-mcp-read-version = Reads the text of an earlier version of a note.
outils-mcp-restore-version = Restores an earlier version of a note, the current version being kept.

# Modèles de note
outils-mcp-list-templates = Lists your note templates.
outils-mcp-create-note-from-template = Creates a note from one of your templates.

# Pièces jointes
outils-mcp-add-attachment = Attaches an image or a PDF from the workspace to a note.

# Cahier de recherche
outils-mcp-create-research-notebook = Creates an empty research notebook.
outils-mcp-add-entry = Adds a dated entry at the end of a research notebook, never changing anything already written.

# Carte mentale
outils-mcp-create-mind-map = Creates a mind map, empty or from a list.
outils-mcp-read-mind-map = Reads a mind map with all its nodes.
outils-mcp-add-mind-map-child = Adds a node under another node.
outils-mcp-add-mind-map-sibling = Adds a node right after another, at the same level.
outils-mcp-add-mind-map-root = Adds a top-level node to the map.
outils-mcp-edit-mind-map-node = Changes the title or the detail of a node.
outils-mcp-color-mind-map-node = Changes the color of a node.
outils-mcp-move-mind-map-node = Moves a node with its branch.
outils-mcp-delete-mind-map-node = Deletes a node with its branch.

# Canvas
outils-mcp-create-canvas = Creates an empty canvas.
outils-mcp-read-canvas = Reads the content of a canvas: cards, arrows and groups.
outils-mcp-add-canvas-card = Adds a text, file or web page card to a canvas.
outils-mcp-change-canvas-card = Changes the text, address, file or color of a card.
outils-mcp-move-canvas-card = Moves a card, and the cards of its group with it.
outils-mcp-resize-canvas-card = Changes the size of a card.
outils-mcp-remove-canvas-card = Removes a card and the arrows that come into or out of it.
outils-mcp-add-canvas-arrow = Links two cards with an arrow.
outils-mcp-change-canvas-arrow = Changes the direction, text, color or ends of an arrow.
outils-mcp-remove-canvas-arrow = Removes an arrow.
outils-mcp-add-canvas-group = Surrounds cards with a group, or adds an empty group.
outils-mcp-change-canvas-group = Changes the name or color of a group.

# CRM
outils-mcp-create-crm = Creates an empty CRM.
outils-mcp-read-crm = Reads a CRM: actions, people, companies, projects and stages.
outils-mcp-create-crm-action = Creates an action in a CRM.
outils-mcp-change-crm-action = Edits an action: title, date, people, checklist, comments.
outils-mcp-move-crm-action = Moves an action to another Kanban column.
outils-mcp-delete-crm-action = Moves an action to the Trash.
outils-mcp-create-crm-person = Creates a person in a CRM.
outils-mcp-change-crm-person = Edits a person: name, contact details, notes, company.
outils-mcp-delete-crm-person = Moves a person to the Trash.
outils-mcp-create-crm-company = Creates a company in a CRM.
outils-mcp-change-crm-company = Edits a company: name, contact details, notes.
outils-mcp-delete-crm-company = Moves a company to the Trash.
outils-mcp-create-crm-project = Creates a project in a CRM.
outils-mcp-change-crm-project = Renames a project or changes its color.
outils-mcp-delete-crm-project = Moves a project to the Trash.
outils-mcp-change-crm-stages = Adds, renames, moves or removes a Kanban stage.

# Agenda 12
outils-mcp-read-agenda-12 = Reads an Agenda 12, month by month.
outils-mcp-add-agenda-12-event = Adds an event to an Agenda 12.
outils-mcp-close-agenda-12-event = Closes out an event, with or without a copy for the following year.
outils-mcp-find-or-create-reporting = Finds the weekly report of a week, or creates it if it does not exist.
outils-mcp-add-reporting-entry = Adds a line to the section of a day of the weekly report, creating the report if it does not exist.
outils-mcp-read-in-out = Reads the figures of the IN/OUT for a period, with its INs and OUTs.
outils-mcp-add-in-or-out = Adds an IN or an OUT to the IN/OUT.
outils-mcp-change-in-or-out = Changes an IN or an OUT of the IN/OUT.
outils-mcp-delete-in-or-out = Moves an IN or an OUT of the IN/OUT to the trash.
outils-mcp-add-to-inbox = Adds an item to the Inbox: a text, a web address, an image or a PDF.
