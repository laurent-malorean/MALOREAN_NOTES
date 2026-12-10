# Le résumé d'une phrase de chaque outil offert aux IA (doc/specs/multilingue.md § 7), montré par l'écran
# « Ce que les IA peuvent faire » des Réglages. Une clé par outil : `outils-mcp-` suivi du nom de l'outil, tirets
# à la place des soulignés. La description que lit l'IA est en anglais, dans le code (fiche 0110) ; ces phrases
# sont pour l'humain et ne la reprennent pas. La CI refuse un outil sans résumé dans une langue, et un résumé
# sans outil.

# Espaces de travail et écran
outils-mcp-list-workspaces = Dit à l'IA quels espaces de travail vous lui avez ouverts.
outils-mcp-viewed-note = Lui permet de voir la note que vous regardez et le texte que vous avez sélectionné.
outils-mcp-show-note = Lui permet de vous montrer une note en l'ouvrant dans votre écran.

# Recherche
outils-mcp-search-notes = Cherche des notes avec l'index de l'application, par mots, étiquette, dossier ou type.
outils-mcp-search-by-meaning = Cherche des notes d'après ce qu'elles disent, même sans les mots exacts.
outils-mcp-linking-notes = Retrouve les notes qui renvoient à une note.

# Notes
outils-mcp-read-note = Lit le texte d'une note.
outils-mcp-create-note = Crée une note, avec son titre et son texte.
outils-mcp-replace-in-note = Corrige un passage d'une note, l'ancien texte restant dans l'historique.
outils-mcp-rename-note = Change le titre d'une note, et donc le nom de son fichier.
outils-mcp-move-note = Range une note dans un autre dossier.
outils-mcp-trash-note = Jette une note à la corbeille, où vous pouvez la reprendre.

# Dossiers
outils-mcp-list-folders = Montre l'arborescence des dossiers de l'espace de travail.
outils-mcp-create-folder = Crée un dossier.
outils-mcp-rename-folder = Renomme un dossier sans toucher à son contenu.
outils-mcp-move-folder = Déplace un dossier dans un autre, avec tout ce qu'il contient.
outils-mcp-trash-folder = Jette un dossier et son contenu à la corbeille.

# Étiquettes et épingles
outils-mcp-list-tags = Liste les étiquettes utilisées, avec le nombre de notes de chacune.
outils-mcp-add-tags = Ajoute des étiquettes à une note, un canvas ou une fiche de CRM.
outils-mcp-remove-tags = Retire des étiquettes d'un contenu.
outils-mcp-pin-note = Épingle une note en haut de la liste.
outils-mcp-unpin-note = Désépingle une note.

# Favoris
outils-mcp-add-favorite = Met un contenu dans vos favoris.
outils-mcp-remove-favorite = Retire un contenu de vos favoris.
outils-mcp-list-favorites = Lit la liste de vos favoris.

# Historique des versions
outils-mcp-list-versions = Liste les versions gardées d'une note.
outils-mcp-read-version = Lit le texte d'une ancienne version d'une note.
outils-mcp-restore-version = Remet une ancienne version d'une note, la version actuelle étant gardée.

# Modèles de note
outils-mcp-list-templates = Liste vos modèles de note.
outils-mcp-create-note-from-template = Crée une note à partir d'un de vos modèles.

# Pièces jointes
outils-mcp-add-attachment = Joint une image ou un PDF de l'espace de travail à une note.

# Cahier de recherche
outils-mcp-create-research-notebook = Crée un cahier de recherche vide.
outils-mcp-add-entry = Ajoute une entrée datée à la fin d'un cahier de recherche, sans jamais rien modifier d'écrit.

# Carte mentale
outils-mcp-create-mind-map = Crée une carte mentale, vide ou à partir d'une liste.
outils-mcp-read-mind-map = Lit une carte mentale avec tous ses nœuds.
outils-mcp-add-mind-map-child = Ajoute un nœud sous un autre nœud.
outils-mcp-add-mind-map-sibling = Ajoute un nœud juste après un autre, au même niveau.
outils-mcp-add-mind-map-root = Ajoute un nœud de premier niveau à la carte.
outils-mcp-edit-mind-map-node = Change le titre ou le détail d'un nœud.
outils-mcp-color-mind-map-node = Change la couleur d'un nœud.
outils-mcp-move-mind-map-node = Déplace un nœud avec sa branche.
outils-mcp-delete-mind-map-node = Supprime un nœud avec sa branche.

# Canvas
outils-mcp-create-canvas = Crée un canvas vide.
outils-mcp-read-canvas = Lit le contenu d'un canvas : cartes, flèches et groupes.
outils-mcp-add-canvas-card = Ajoute une carte de texte, de fichier ou de page web à un canvas.
outils-mcp-change-canvas-card = Change le texte, l'adresse, le fichier ou la couleur d'une carte.
outils-mcp-move-canvas-card = Déplace une carte, et les cartes de son groupe avec elle.
outils-mcp-resize-canvas-card = Change la taille d'une carte.
outils-mcp-remove-canvas-card = Retire une carte et les flèches qui y arrivent ou en partent.
outils-mcp-add-canvas-arrow = Relie deux cartes par une flèche.
outils-mcp-change-canvas-arrow = Change le sens, le texte, la couleur ou les bouts d'une flèche.
outils-mcp-remove-canvas-arrow = Retire une flèche.
outils-mcp-add-canvas-group = Entoure des cartes d'un groupe, ou ajoute un groupe vide.
outils-mcp-change-canvas-group = Change le nom ou la couleur d'un groupe.

# CRM
outils-mcp-create-crm = Crée un CRM vide.
outils-mcp-read-crm = Lit un CRM : actions, personnes, entreprises, projets et étapes.
outils-mcp-create-crm-action = Crée une action dans un CRM.
outils-mcp-change-crm-action = Modifie une action : titre, date, personnes, liste à cocher, commentaires.
outils-mcp-move-crm-action = Fait passer une action dans une autre colonne du Kanban.
outils-mcp-delete-crm-action = Jette une action à la corbeille.
outils-mcp-create-crm-person = Crée une personne dans un CRM.
outils-mcp-change-crm-person = Modifie une personne : nom, coordonnées, notes, entreprise.
outils-mcp-delete-crm-person = Jette une personne à la corbeille.
outils-mcp-create-crm-company = Crée une entreprise dans un CRM.
outils-mcp-change-crm-company = Modifie une entreprise : nom, coordonnées, notes.
outils-mcp-delete-crm-company = Jette une entreprise à la corbeille.
outils-mcp-create-crm-project = Crée un projet dans un CRM.
outils-mcp-change-crm-project = Renomme un projet ou change sa couleur.
outils-mcp-delete-crm-project = Jette un projet à la corbeille.
outils-mcp-change-crm-stages = Ajoute, renomme, déplace ou retire une étape du Kanban.

# Agenda 12
outils-mcp-read-agenda-12 = Lit un agenda 12, mois par mois.
outils-mcp-add-agenda-12-event = Ajoute un événement à un agenda 12.
outils-mcp-close-agenda-12-event = Clôt un événement, avec ou sans copie pour l'année suivante.
outils-mcp-find-or-create-reporting = Retrouve le reporting d'une semaine, ou le crée s'il n'existe pas.
outils-mcp-add-reporting-entry = Ajoute une ligne à la section d'un jour du reporting de la semaine, en le créant s'il n'existe pas.
outils-mcp-read-in-out = Lit les chiffres de l'IN/OUT d'une période, ses IN et ses OUT.
outils-mcp-add-in-or-out = Ajoute un IN ou un OUT à l'IN/OUT.
outils-mcp-change-in-or-out = Modifie un IN ou un OUT de l'IN/OUT.
outils-mcp-delete-in-or-out = Met un IN ou un OUT de l'IN/OUT à la corbeille.
outils-mcp-add-to-inbox = Ajoute un élément à l'Inbox : un texte, une adresse web, une image ou un PDF.
