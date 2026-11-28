# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-ajouter = Ajouter
crm-annuler = Annuler
crm-valider = Valider
crm-supprimer = Supprimer
crm-modifier = Modifier
crm-fermer = Fermer
crm-retirer = Retirer { $nom }
crm-retirer-bouton = Retirer
crm-replier = Replier { $nom }
crm-deplier = Déplier { $nom }
crm-nom = Nom
crm-titre = Titre
crm-description = Description
crm-date = Date
crm-statut = Statut
crm-canal = Canal
crm-couleur = Couleur
crm-projet = Projet
crm-sans-projet = Sans projet
crm-fonction = Fonction
crm-email = E-mail
crm-telephone = Téléphone
crm-entreprise = Entreprise
crm-etiquettes = Étiquettes
crm-notes = Notes
crm-notes-liees = Notes liées
crm-commentaires = Commentaires
crm-actions = Actions
crm-personnes = Personnes
crm-nouvelle-action = Nouvelle action
crm-nouvelle-personne = Nouvelle personne
crm-nouvelle-entreprise = Nouvelle entreprise
crm-aucune-action = Aucune action.
crm-aucune-action-ouverte = Aucune action ouverte.
crm-aucune-personne = Aucune personne.
crm-aucun-projet = Aucun projet.
crm-toutes-les-actions = Toutes les actions
crm-toutes-les-actions-de = Toutes les actions de { $nom }
crm-en-retard = { $nombre } en retard
crm-a-faire-aujourdhui = À faire aujourd'hui
crm-a-faire-aujourdhui-nombre = { $nombre } à faire aujourd'hui
crm-compte-personnes = { $nombre ->
    [one] { $nombre } personne
   *[other] { $nombre } personnes
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } ouverte
   *[other] { $nombre } ouvertes
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = Onglets du CRM
crm-onglet-kanban = Kanban
crm-onglet-semaine = Ma semaine
crm-onglet-entreprises = Entreprises
crm-onglet-projets = Projets
crm-vide = Ajoutez une première action.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Rechercher une action
crm-filtre-par-personne = Filtrer par personne
crm-filtre-par-entreprise = Filtrer par entreprise
crm-filtre-toutes-les-personnes = Toutes les personnes
crm-filtre-toutes-les-entreprises = Toutes les entreprises
crm-filtre-tous-les-projets = Tous les projets

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] Afficher { $page } de plus ({ $restantes } restante)
   *[other] Afficher { $page } de plus ({ $restantes } restantes)
  }
crm-etape-nom-champ = Nom de l'étape
crm-etape-changer-nom = Changer le nom de l'étape
crm-etape-retirer = Retirer l'étape
crm-etape-retirer-nom = Retirer l'étape { $nom }
crm-etape-ajouter = + Ajouter une étape
crm-etape-retirer-question = { $actions ->
    [one] Retirer l'étape « { $nom } » ? Ses { $actions } action repartent en « TODO ».
   *[other] Retirer l'étape « { $nom } » ? Ses { $actions } actions repartent en « TODO ».
  }
crm-carte-en-retard-de = { $jours ->
    [1] En retard de { $jours } jour
   *[other] En retard de { $jours } jours
  }
crm-carte-elements-coches = Éléments cochés
crm-saisie-personne = Personne
crm-saisie-sans-personne = — Sans personne —
crm-saisie-titre-action = Titre de l'action
crm-saisie-plus-de-details = Plus de détails
crm-saisie-ajouter-action = + Ajouter une action

# Ma semaine
crm-semaine-precedente = Semaine précédente
crm-semaine-suivante = Semaine suivante
crm-semaine-aujourdhui = Aujourd'hui
crm-semaine-en-retard = En retard
crm-semaine-titre = Semaine du { $debut } au { $fin }

# Onglet Personnes
crm-personnes-rechercher = Rechercher une personne
crm-personnes-actions-ouvertes = Actions ouvertes
crm-personnes-aucune-correspondance = Aucune personne ne correspond.
crm-personne-nom-champ = Nom de la personne

# Onglet Entreprises
crm-entreprises-rechercher = Rechercher une entreprise
crm-entreprise-nom-champ = Nom de l'entreprise

# Onglet Projets
crm-projet-nouveau = Nouveau projet
crm-projet-nom-champ = Nom du projet
crm-projet-nom-de = Nom du projet { $nom }
crm-projet-couleur-de = Couleur de { $nom }
crm-projet-couleur-prise = { $couleur } (déjà prise)
crm-projet-changer-couleur = Changer la couleur
crm-projet-changer-couleur-de = Changer la couleur de { $nom } ({ $couleur })
crm-projet-voir-actions = Voir les actions de { $nom }
crm-projet-renommer = Renommer
crm-projet-renommer-nom = Renommer { $nom }
crm-projet-supprimer-nom = Supprimer { $nom }
crm-projet-supprimer-question = { $actions ->
    [0] Supprimer le projet « { $nom } » ?
    [1] Supprimer le projet « { $nom } » ? Son action passe à « Sans projet ».
   *[other] Supprimer le projet « { $nom } » ? Ses { $actions } actions passent à « Sans projet ».
  }

# Fiche d'une entreprise
crm-entreprise-site = Site
crm-entreprise-secteur = Secteur
crm-entreprise-adresse = Adresse
crm-entreprise-supprimer = Supprimer l'entreprise
crm-entreprise-anciennes-personnes = Anciennes personnes ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] Supprimer l'entreprise « { $nom } » ?
    [1] Supprimer l'entreprise « { $nom } » ? Sa personne passe à NODATA.
   *[other] Supprimer l'entreprise « { $nom } » ? Ses { $personnes } personnes passent à NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Changer d'entreprise
crm-personne-supprimer = Supprimer la personne
crm-personne-supprimer-question = { $actions ->
    [0] Supprimer la personne « { $nom } » ?
    [1] Supprimer la personne « { $nom } » ? Elle est retirée de son action, qui reste.
   *[other] Supprimer la personne « { $nom } » ? Elle est retirée de ses { $actions } actions, qui restent.
  }
crm-personne-parcours = Parcours
crm-personne-email-connu = Cet e-mail est déjà connu d'une autre personne du CRM.
crm-personne-ouvertes = Ouvertes
crm-personne-terminees = Terminées
crm-personne-aucune-terminee = Aucune action terminée.
crm-parcours-jour = Jour du changement

# Fiches : champs modifiables
crm-fiche-modifier-champ = Modifier : { $libelle }
crm-fiche-cliquer-modifier = Cliquer pour modifier
crm-fiche-notes-libres = Notes libres
crm-fiche-disparue = Cette fiche n'existe plus.

# Fenêtre d'une action
crm-fenetre-action = Action
crm-fenetre-enregistrer = Enregistrer
crm-fenetre-emails-copies = E-mails copiés.
crm-fenetre-corbeille = Placer dans la corbeille
crm-fenetre-corbeille-question = Placer « { $titre } » dans la corbeille ?
crm-action-ajouter-personne = + Ajouter une personne
crm-action-copier-emails = Copier les e-mails
crm-action-fiche-de = Fiche de { $nom }
crm-action-sans-canal = Sans canal
crm-action-sans-couleur = Sans couleur
crm-action-lier-note = Lier une note
crm-action-delier = Délier { $titre }

# Fenêtre d'une action : les checklists
crm-checklist-cocher = Cocher { $texte }
crm-checklist-element = Élément { $texte }
crm-checklist-retirer-element = Retirer { $texte }
crm-checklist-avancement = Avancement de la checklist { $nom }
crm-checklist-nom = Nom de la checklist { $nom }
crm-checklist-pourcentage = { $pourcent } %
crm-checklist-supprimer = Supprimer la checklist { $nom }
crm-checklist-ajouter-element = Ajouter un élément
crm-checklist-ajouter = Ajouter une checklist
crm-checklist-titre = Checklists
crm-checklist-supprimer-question = { $elements ->
    [0] Supprimer la checklist « { $nom } » ?
    [one] Supprimer la checklist « { $nom } » et { $elements } élément ?
   *[other] Supprimer la checklist « { $nom } » et { $elements } éléments ?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Modifier le commentaire
crm-commentaire-enregistrer = Enregistrer le commentaire
crm-commentaire-modifier-date = Modifier le commentaire du { $moment }
crm-commentaire-supprimer-date = Supprimer le commentaire du { $moment }
crm-commentaire-ajouter = Ajouter un commentaire
crm-commentaire-ajouter-bouton = Ajouter le commentaire
crm-commentaire-supprimer-question = Supprimer le commentaire du { $moment } : « { $extrait } » ?
