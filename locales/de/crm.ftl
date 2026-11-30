# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-valider = Bestätigen
crm-retirer = { $nom } entfernen
crm-replier = { $nom } einklappen
crm-deplier = { $nom } ausklappen
crm-nom = Name
crm-description = Beschreibung
crm-statut = Status
crm-canal = Kanal
# Le nom à l'écran de chaque canal d'une action ; la valeur écrite dans le fichier (`appel`, `réseau social`…) ne change pas.
crm-canal-appel = Anruf
crm-canal-e-mail = E-Mail
crm-canal-rendez-vous = Termin
crm-canal-courrier = Brief
crm-canal-salon = Messe
crm-canal-reseau-social = soziales Netzwerk
crm-canal-autre = andere
crm-sans-projet = Ohne Projekt
crm-fonction = Funktion
crm-email = E-Mail
crm-telephone = Telefon
crm-notes = Notizen
crm-notes-liees = Verlinkte Notizen
crm-commentaires = Kommentare
crm-actions = Aktionen
crm-personnes = Personen
crm-nouvelle-action = Neue Aktion
crm-nouvelle-personne = Neue Person
crm-nouvelle-entreprise = Neues Unternehmen
crm-aucune-action = Keine Aktion.
crm-aucune-action-ouverte = Keine offene Aktion.
crm-aucune-personne = Keine Person.
crm-aucun-projet = Kein Projekt.
crm-toutes-les-actions = Alle Aktionen
crm-toutes-les-actions-de = Alle Aktionen von { $nom }
crm-en-retard = { $nombre } überfällig
crm-colonne-en-retard = { $nombre } überfällig
crm-a-faire-aujourdhui = Heute fällig
crm-a-faire-aujourdhui-nombre = { $nombre } heute fällig
crm-compte-personnes = { $nombre ->
    [one] { $nombre } Person
   *[other] { $nombre } Personen
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } offen
   *[other] { $nombre } offen
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = Tabs des CRM
crm-onglet-kanban = Kanban
crm-onglet-semaine = Meine Woche
crm-onglet-entreprises = Unternehmen
crm-onglet-projets = Projekte
crm-vide = Füge eine erste Aktion hinzu.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Aktion suchen
crm-filtre-par-personne = Nach Person filtern
crm-filtre-par-entreprise = Nach Unternehmen filtern
crm-filtre-toutes-les-personnes = Alle Personen
crm-filtre-toutes-les-entreprises = Alle Unternehmen
crm-filtre-tous-les-projets = Alle Projekte

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] { $page } weitere anzeigen ({ $restantes } übrig)
   *[other] { $page } weitere anzeigen ({ $restantes } übrig)
  }
crm-etape-nom-champ = Name der Phase
crm-etape-changer-nom = Namen der Phase ändern
crm-etape-retirer = Phase entfernen
crm-etape-retirer-nom = Phase { $nom } entfernen
crm-etape-ajouter = + Phase hinzufügen
crm-etape-retirer-question = { $actions ->
    [one] Phase „{ $nom }“ entfernen? Ihre { $actions } Aktion kommt zurück auf „TODO“.
   *[other] Phase „{ $nom }“ entfernen? Ihre { $actions } Aktionen kommen zurück auf „TODO“.
  }
crm-carte-en-retard-de = { $jours ->
    [1] { $jours } Tag überfällig
   *[other] { $jours } Tage überfällig
  }
crm-carte-elements-coches = Abgehakte Elemente
crm-saisie-sans-personne = — Ohne Person —
crm-saisie-titre-action = Titel der Aktion
crm-saisie-plus-de-details = Mehr Details
crm-saisie-ajouter-action = + Aktion hinzufügen

# Ma semaine
crm-semaine-precedente = Vorherige Woche
crm-semaine-suivante = Nächste Woche
crm-semaine-en-retard = Überfällig
crm-semaine-titre = Woche vom { $debut } bis { $fin }

# Onglet Personnes
crm-personnes-rechercher = Person suchen
crm-personnes-actions-ouvertes = Offene Aktionen
crm-personnes-aucune-correspondance = Keine Person passt.
crm-personne-nom-champ = Name der Person

# Onglet Entreprises
crm-entreprises-rechercher = Unternehmen suchen
crm-entreprise-nom-champ = Name des Unternehmens

# Onglet Projets
crm-projet-nouveau = Neues Projekt
crm-projet-nom-champ = Name des Projekts
crm-projet-nom-de = Name des Projekts { $nom }
crm-projet-couleur-de = Farbe von { $nom }
crm-projet-couleur-prise = { $couleur } (bereits vergeben)
crm-projet-changer-couleur = Farbe ändern
crm-projet-changer-couleur-de = Farbe von { $nom } ändern ({ $couleur })
crm-projet-voir-actions = Aktionen von { $nom } anzeigen
crm-projet-renommer-nom = { $nom } umbenennen
crm-projet-supprimer-nom = { $nom } löschen
crm-projet-supprimer-question = { $actions ->
    [0] Projekt „{ $nom }“ löschen?
    [1] Projekt „{ $nom }“ löschen? Seine Aktion wechselt zu „Ohne Projekt“.
   *[other] Projekt „{ $nom }“ löschen? Seine { $actions } Aktionen wechseln zu „Ohne Projekt“.
  }

# Fiche d'une entreprise
crm-entreprise-site = Website
crm-entreprise-secteur = Branche
crm-entreprise-adresse = Adresse
crm-entreprise-supprimer = Unternehmen löschen
crm-entreprise-anciennes-personnes = Ehemalige Personen ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] Unternehmen „{ $nom }“ löschen?
    [1] Unternehmen „{ $nom }“ löschen? Seine Person wechselt zu NODATA.
   *[other] Unternehmen „{ $nom }“ löschen? Seine { $personnes } Personen wechseln zu NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Unternehmen wechseln
crm-personne-supprimer = Person löschen
crm-personne-supprimer-question = { $actions ->
    [0] Person „{ $nom }“ löschen?
    [1] Person „{ $nom }“ löschen? Sie wird aus ihrer Aktion entfernt, die bestehen bleibt.
   *[other] Person „{ $nom }“ löschen? Sie wird aus ihren { $actions } Aktionen entfernt, die bestehen bleiben.
  }
crm-personne-parcours = Werdegang
crm-personne-email-connu = Diese E-Mail ist bereits einer anderen Person im CRM bekannt.
crm-personne-ouvertes = Offen
crm-personne-terminees = Erledigt
crm-personne-aucune-terminee = Keine erledigte Aktion.
crm-parcours-jour = Tag des Wechsels

# Fiches : champs modifiables
crm-fiche-modifier-champ = Bearbeiten: { $libelle }
crm-fiche-cliquer-modifier = Zum Bearbeiten klicken
crm-fiche-notes-libres = Freie Notizen
crm-fiche-disparue = Dieser Datensatz existiert nicht mehr.

# Fenêtre d'une action
crm-fenetre-emails-copies = E-Mails kopiert.
crm-fenetre-corbeille-question = „{ $titre }“ in den Papierkorb legen?
crm-action-ajouter-personne = + Person hinzufügen
crm-action-copier-emails = E-Mails kopieren
crm-action-fiche-de = Datensatz von { $nom }
crm-action-sans-canal = Ohne Kanal
crm-action-delier = Verlinkung mit { $titre } aufheben

# Fenêtre d'une action : les checklists
crm-checklist-cocher = { $texte } abhaken
crm-checklist-element = Element { $texte }
crm-checklist-retirer-element = { $texte } entfernen
crm-checklist-avancement = Fortschritt der Checkliste { $nom }
crm-checklist-nom = Name der Checkliste { $nom }
crm-checklist-pourcentage = { $pourcent } %
crm-checklist-supprimer = Checkliste { $nom } löschen
crm-checklist-ajouter-element = Element hinzufügen
crm-checklist-ajouter = Checkliste hinzufügen
crm-checklist-titre = Checklisten
crm-checklist-supprimer-question = { $elements ->
    [0] Checkliste „{ $nom }“ löschen?
    [one] Checkliste „{ $nom }“ und { $elements } Element löschen?
   *[other] Checkliste „{ $nom }“ und { $elements } Elemente löschen?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Kommentar bearbeiten
crm-commentaire-enregistrer = Kommentar sichern
crm-commentaire-modifier-date = Kommentar vom { $moment } bearbeiten
crm-commentaire-supprimer-date = Kommentar vom { $moment } löschen
crm-commentaire-ajouter = Kommentar hinzufügen
crm-commentaire-ajouter-bouton = Kommentar hinzufügen
crm-commentaire-supprimer-question = Kommentar vom { $moment } löschen: „{ $extrait }“?
