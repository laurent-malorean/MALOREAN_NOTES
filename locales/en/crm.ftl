# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-valider = Confirm
crm-retirer = Remove { $nom }
crm-replier = Collapse { $nom }
crm-deplier = Expand { $nom }
crm-nom = Name
crm-description = Description
crm-statut = Status
crm-canal = Channel
# Le nom à l'écran de chaque canal d'une action ; la valeur écrite dans le fichier (`appel`, `réseau social`…) ne change pas.
crm-canal-appel = call
crm-canal-e-mail = email
crm-canal-rendez-vous = meeting
crm-canal-courrier = letter
crm-canal-salon = trade show
crm-canal-reseau-social = social media
crm-canal-autre = other
crm-sans-projet = No project
crm-fonction = Role
crm-email = Email
crm-telephone = Phone
crm-notes = Notes
crm-notes-liees = Linked notes
crm-commentaires = Comments
crm-actions = Actions
crm-personnes = People
crm-nouvelle-action = New action
crm-nouvelle-personne = New person
crm-nouvelle-entreprise = New company
crm-aucune-action = No actions.
crm-aucune-action-ouverte = No open actions.
crm-aucune-personne = No people.
crm-aucun-projet = No projects.
crm-toutes-les-actions = All actions
crm-toutes-les-actions-de = All actions of { $nom }
crm-en-retard = { $nombre } overdue
crm-colonne-en-retard = { $nombre } overdue
crm-a-faire-aujourdhui = Due today
crm-a-faire-aujourdhui-nombre = { $nombre } due today
crm-compte-personnes = { $nombre ->
    [one] { $nombre } person
   *[other] { $nombre } people
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } open
   *[other] { $nombre } open
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = CRM tabs
crm-onglet-kanban = Kanban
crm-onglet-semaine = My Week
crm-onglet-entreprises = Companies
crm-onglet-projets = Projects
crm-vide = Add a first action.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Search for an action
crm-filtre-par-personne = Filter by person
crm-filtre-par-entreprise = Filter by company
crm-filtre-toutes-les-personnes = All people
crm-filtre-toutes-les-entreprises = All companies
crm-filtre-tous-les-projets = All projects

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] Show { $page } more ({ $restantes } remaining)
   *[other] Show { $page } more ({ $restantes } remaining)
  }
crm-etape-nom-champ = Stage name
crm-etape-changer-nom = Change the stage name
crm-etape-retirer = Remove the stage
crm-etape-retirer-nom = Remove the stage { $nom }
crm-etape-ajouter = + Add a stage
crm-etape-retirer-question = { $actions ->
    [one] Remove the “{ $nom }” stage? Its action goes back to “TODO”.
   *[other] Remove the “{ $nom }” stage? Its { $actions } actions go back to “TODO”.
  }
crm-carte-en-retard-de = { $jours ->
    [1] Overdue by { $jours } day
   *[other] Overdue by { $jours } days
  }
crm-carte-elements-coches = Checked items
crm-saisie-sans-personne = — No person —
crm-saisie-titre-action = Action title
crm-saisie-plus-de-details = More details
crm-saisie-ajouter-action = + Add an action

# Ma semaine
crm-semaine-precedente = Previous week
crm-semaine-suivante = Next week
crm-semaine-en-retard = Overdue
crm-semaine-titre = Week of { $debut } to { $fin }

# Onglet Personnes
crm-personnes-rechercher = Search for a person
crm-personnes-actions-ouvertes = Open actions
crm-personnes-aucune-correspondance = No matching people.
crm-personne-nom-champ = Person name

# Onglet Entreprises
crm-entreprises-rechercher = Search for a company
crm-entreprise-nom-champ = Company name

# Onglet Projets
crm-projet-nouveau = New project
crm-projet-nom-champ = Project name
crm-projet-nom-de = Name of the project { $nom }
crm-projet-couleur-de = Color of { $nom }
crm-projet-couleur-prise = { $couleur } (already taken)
crm-projet-changer-couleur = Change the color
crm-projet-changer-couleur-de = Change the color of { $nom } ({ $couleur })
crm-projet-voir-actions = View the actions of { $nom }
crm-projet-renommer-nom = Rename { $nom }
crm-projet-supprimer-nom = Delete { $nom }
crm-projet-supprimer-question = { $actions ->
    [0] Delete the project “{ $nom }”?
    [1] Delete the project “{ $nom }”? Its action moves to “No project”.
   *[other] Delete the project “{ $nom }”? Its { $actions } actions move to “No project”.
  }

# Fiche d'une entreprise
crm-entreprise-site = Website
crm-entreprise-secteur = Industry
crm-entreprise-adresse = Address
crm-entreprise-supprimer = Delete the company
crm-entreprise-anciennes-personnes = Former people ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] Delete the company “{ $nom }”?
    [1] Delete the company “{ $nom }”? Its person moves to NODATA.
   *[other] Delete the company “{ $nom }”? Its { $personnes } people move to NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Change company
crm-personne-supprimer = Delete the person
crm-personne-supprimer-question = { $actions ->
    [0] Delete the person “{ $nom }”?
    [1] Delete the person “{ $nom }”? They are removed from their action, which stays.
   *[other] Delete the person “{ $nom }”? They are removed from their { $actions } actions, which stay.
  }
crm-personne-parcours = Career
crm-personne-email-connu = This email already belongs to another person in the CRM.
crm-personne-ouvertes = Open
crm-personne-terminees = Completed
crm-personne-aucune-terminee = No completed actions.
crm-parcours-jour = Date of change

# Fiches : champs modifiables
crm-fiche-modifier-champ = Edit: { $libelle }
crm-fiche-cliquer-modifier = Click to edit
crm-fiche-notes-libres = Free-form notes
crm-fiche-disparue = This record no longer exists.

# Fenêtre d'une action
crm-fenetre-emails-copies = Emails copied.
crm-fenetre-corbeille-question = Move “{ $titre }” to Trash?
crm-action-ajouter-personne = + Add a person
crm-action-copier-emails = Copy the emails
crm-action-fiche-de = Record of { $nom }
crm-action-sans-canal = No channel
crm-action-delier = Unlink { $titre }

# Fenêtre d'une action : les checklists
crm-checklist-cocher = Check { $texte }
crm-checklist-element = Item { $texte }
crm-checklist-retirer-element = Remove { $texte }
crm-checklist-avancement = Progress of the checklist { $nom }
crm-checklist-nom = Name of the checklist { $nom }
crm-checklist-pourcentage = { $pourcent }%
crm-checklist-supprimer = Delete the checklist { $nom }
crm-checklist-ajouter-element = Add an item
crm-checklist-ajouter = Add a checklist
crm-checklist-titre = Checklists
crm-checklist-supprimer-question = { $elements ->
    [0] Delete the checklist “{ $nom }”?
    [one] Delete the checklist “{ $nom }” and { $elements } item?
   *[other] Delete the checklist “{ $nom }” and { $elements } items?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Edit the comment
crm-commentaire-enregistrer = Save the comment
crm-commentaire-modifier-date = Edit the comment from { $moment }
crm-commentaire-supprimer-date = Delete the comment from { $moment }
crm-commentaire-ajouter = Add a comment
crm-commentaire-ajouter-bouton = Add Comment
crm-commentaire-supprimer-question = Delete the comment from { $moment }: “{ $extrait }”?
