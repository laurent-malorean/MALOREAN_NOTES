# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-valider = Convalida
crm-retirer = Rimuovi { $nom }
crm-replier = Comprimi { $nom }
crm-deplier = Espandi { $nom }
crm-nom = Nome
crm-description = Descrizione
crm-statut = Stato
crm-canal = Canale
# Le nom à l'écran de chaque canal d'une action ; la valeur écrite dans le fichier (`appel`, `réseau social`…) ne change pas.
crm-canal-appel = chiamata
crm-canal-e-mail = e-mail
crm-canal-rendez-vous = appuntamento
crm-canal-courrier = lettera
crm-canal-salon = fiera
crm-canal-reseau-social = social network
crm-canal-autre = altro
crm-sans-projet = Senza progetto
crm-fonction = Ruolo
crm-email = E-mail
crm-telephone = Telefono
crm-notes = Note
crm-notes-liees = Note collegate
crm-commentaires = Commenti
crm-actions = Azioni
crm-personnes = Persone
crm-nouvelle-action = Nuova azione
crm-nouvelle-personne = Nuova persona
crm-nouvelle-entreprise = Nuova azienda
crm-aucune-action = Nessuna azione.
crm-aucune-action-ouverte = Nessuna azione aperta.
crm-aucune-personne = Nessuna persona.
crm-aucun-projet = Nessun progetto.
crm-toutes-les-actions = Tutte le azioni
crm-toutes-les-actions-de = Tutte le azioni di { $nom }
crm-en-retard = { $nombre } in ritardo
crm-colonne-en-retard = { $nombre } in ritardo
crm-a-faire-aujourdhui = Per oggi
crm-a-faire-aujourdhui-nombre = { $nombre } per oggi
crm-compte-personnes = { $nombre ->
    [one] { $nombre } persona
   *[other] { $nombre } persone
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } aperta
   *[other] { $nombre } aperte
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = Schede del CRM
crm-onglet-kanban = Kanban
crm-onglet-semaine = La mia settimana
crm-onglet-entreprises = Aziende
crm-onglet-projets = Progetti
crm-vide = Aggiungi una prima azione.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Cerca un’azione
crm-filtre-par-personne = Filtra per persona
crm-filtre-par-entreprise = Filtra per azienda
crm-filtre-toutes-les-personnes = Tutte le persone
crm-filtre-toutes-les-entreprises = Tutte le aziende
crm-filtre-tous-les-projets = Tutti i progetti

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] Mostra altri { $page } ({ $restantes } rimanente)
   *[other] Mostra altri { $page } ({ $restantes } rimanenti)
  }
crm-etape-nom-champ = Nome della fase
crm-etape-changer-nom = Cambia il nome della fase
crm-etape-retirer = Rimuovi la fase
crm-etape-retirer-nom = Rimuovi la fase { $nom }
crm-etape-ajouter = + Aggiungi una fase
crm-etape-retirer-question = { $actions ->
    [one] Rimuovere la fase “{ $nom }”? La sua azione torna in “TODO”.
   *[other] Rimuovere la fase “{ $nom }”? Le sue { $actions } azioni tornano in “TODO”.
  }
crm-carte-en-retard-de = { $jours ->
    [1] In ritardo di { $jours } giorno
   *[other] In ritardo di { $jours } giorni
  }
crm-carte-elements-coches = Elementi spuntati
crm-saisie-sans-personne = — Senza persona —
crm-saisie-titre-action = Titolo dell’azione
crm-saisie-plus-de-details = Più dettagli
crm-saisie-ajouter-action = + Aggiungi un’azione

# Ma semaine
crm-semaine-precedente = Settimana precedente
crm-semaine-suivante = Settimana successiva
crm-semaine-en-retard = In ritardo
crm-semaine-titre = Settimana dal { $debut } al { $fin }

# Onglet Personnes
crm-personnes-rechercher = Cerca una persona
crm-personnes-actions-ouvertes = Azioni aperte
crm-personnes-aucune-correspondance = Nessuna persona corrisponde.
crm-personne-nom-champ = Nome della persona

# Onglet Entreprises
crm-entreprises-rechercher = Cerca un’azienda
crm-entreprise-nom-champ = Nome dell’azienda

# Onglet Projets
crm-projet-nouveau = Nuovo progetto
crm-projet-nom-champ = Nome del progetto
crm-projet-nom-de = Nome del progetto { $nom }
crm-projet-couleur-de = Colore di { $nom }
crm-projet-couleur-prise = { $couleur } (già usato)
crm-projet-changer-couleur = Cambia il colore
crm-projet-changer-couleur-de = Cambia il colore di { $nom } ({ $couleur })
crm-projet-voir-actions = Vedi le azioni di { $nom }
crm-projet-renommer-nom = Rinomina { $nom }
crm-projet-supprimer-nom = Elimina { $nom }
crm-projet-supprimer-question = { $actions ->
    [0] Eliminare il progetto “{ $nom }”?
    [1] Eliminare il progetto “{ $nom }”? La sua azione passa a “Senza progetto”.
   *[other] Eliminare il progetto “{ $nom }”? Le sue { $actions } azioni passano a “Senza progetto”.
  }

# Fiche d'une entreprise
crm-entreprise-site = Sito web
crm-entreprise-secteur = Settore
crm-entreprise-adresse = Indirizzo
crm-entreprise-supprimer = Elimina l’azienda
crm-entreprise-anciennes-personnes = Persone precedenti ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] Eliminare l’azienda “{ $nom }”?
    [1] Eliminare l’azienda “{ $nom }”? La sua persona passa a NODATA.
   *[other] Eliminare l’azienda “{ $nom }”? Le sue { $personnes } persone passano a NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Cambia azienda
crm-personne-supprimer = Elimina la persona
crm-personne-supprimer-question = { $actions ->
    [0] Eliminare la persona “{ $nom }”?
    [1] Eliminare la persona “{ $nom }”? Viene rimossa dalla sua azione, che resta.
   *[other] Eliminare la persona “{ $nom }”? Viene rimossa dalle sue { $actions } azioni, che restano.
  }
crm-personne-parcours = Percorso
crm-personne-email-connu = Questa e-mail è già nota a un’altra persona del CRM.
crm-personne-ouvertes = Aperte
crm-personne-terminees = Completate
crm-personne-aucune-terminee = Nessuna azione completata.
crm-parcours-jour = Giorno del cambiamento

# Fiches : champs modifiables
crm-fiche-modifier-champ = Modifica: { $libelle }
crm-fiche-cliquer-modifier = Fai clic per modificare
crm-fiche-notes-libres = Note libere
crm-fiche-disparue = Questo record non esiste più.

# Fenêtre d'une action
crm-fenetre-emails-copies = E-mail copiate.
crm-fenetre-corbeille-question = Spostare “{ $titre }” nel Cestino?
crm-action-ajouter-personne = + Aggiungi una persona
crm-action-copier-emails = Copia le e-mail
crm-action-fiche-de = Record di { $nom }
crm-action-sans-canal = Senza canale
crm-action-delier = Scollega { $titre }

# Fenêtre d'une action : les checklists
crm-checklist-cocher = Spunta { $texte }
crm-checklist-element = Elemento { $texte }
crm-checklist-retirer-element = Rimuovi { $texte }
crm-checklist-avancement = Avanzamento della checklist { $nom }
crm-checklist-nom = Nome della checklist { $nom }
crm-checklist-pourcentage = { $pourcent }%
crm-checklist-supprimer = Elimina la checklist { $nom }
crm-checklist-ajouter-element = Aggiungi un elemento
crm-checklist-ajouter = Aggiungi una checklist
crm-checklist-titre = Checklist
crm-checklist-supprimer-question = { $elements ->
    [0] Eliminare la checklist “{ $nom }”?
    [one] Eliminare la checklist “{ $nom }” e { $elements } elemento?
   *[other] Eliminare la checklist “{ $nom }” e { $elements } elementi?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Modifica il commento
crm-commentaire-enregistrer = Salva il commento
crm-commentaire-modifier-date = Modifica il commento del { $moment }
crm-commentaire-supprimer-date = Elimina il commento del { $moment }
crm-commentaire-ajouter = Aggiungi un commento
crm-commentaire-ajouter-bouton = Aggiungi il commento
crm-commentaire-supprimer-question = Eliminare il commento del { $moment }: “{ $extrait }”?
