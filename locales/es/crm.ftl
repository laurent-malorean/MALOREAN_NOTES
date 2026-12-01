# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-valider = Confirmar
crm-retirer = Quitar { $nom }
crm-replier = Contraer { $nom }
crm-deplier = Expandir { $nom }
crm-nom = Nombre
crm-description = Descripción
crm-statut = Estado
crm-canal = Canal
# Le nom à l'écran de chaque canal d'une action ; la valeur écrite dans le fichier (`appel`, `réseau social`…) ne change pas.
crm-canal-appel = llamada
crm-canal-e-mail = correo electrónico
crm-canal-rendez-vous = cita
crm-canal-courrier = carta
crm-canal-salon = feria
crm-canal-reseau-social = red social
crm-canal-autre = otro
crm-sans-projet = Sin proyecto
crm-fonction = Cargo
crm-email = Correo electrónico
crm-telephone = Teléfono
crm-notes = Notas
crm-notes-liees = Notas enlazadas
crm-commentaires = Comentarios
crm-actions = Acciones
crm-personnes = Personas
crm-nouvelle-action = Nueva acción
crm-nouvelle-personne = Nueva persona
crm-nouvelle-entreprise = Nueva empresa
crm-aucune-action = Ninguna acción.
crm-aucune-action-ouverte = Ninguna acción abierta.
crm-aucune-personne = Ninguna persona.
crm-aucun-projet = Ningún proyecto.
crm-toutes-les-actions = Todas las acciones
crm-toutes-les-actions-de = Todas las acciones de { $nom }
crm-en-retard = Atrasadas: { $nombre }
crm-colonne-en-retard = { $nombre ->
    [one] { $nombre } atrasada
   *[other] { $nombre } atrasadas
  }
crm-a-faire-aujourdhui = Para hoy
crm-a-faire-aujourdhui-nombre = Para hoy: { $nombre }
crm-compte-personnes = { $nombre ->
    [one] { $nombre } persona
   *[other] { $nombre } personas
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } abierta
   *[other] { $nombre } abiertas
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = Pestañas del CRM
crm-onglet-kanban = Kanban
crm-onglet-semaine = Mi semana
crm-onglet-entreprises = Empresas
crm-onglet-projets = Proyectos
crm-vide = Añade una primera acción.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Buscar una acción
crm-filtre-par-personne = Filtrar por persona
crm-filtre-par-entreprise = Filtrar por empresa
crm-filtre-toutes-les-personnes = Todas las personas
crm-filtre-toutes-les-entreprises = Todas las empresas
crm-filtre-tous-les-projets = Todos los proyectos

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] Mostrar { $page } más ({ $restantes } restante)
   *[other] Mostrar { $page } más ({ $restantes } restantes)
  }
crm-etape-nom-champ = Nombre de la etapa
crm-etape-changer-nom = Cambiar el nombre de la etapa
crm-etape-retirer = Quitar la etapa
crm-etape-retirer-nom = Quitar la etapa { $nom }
crm-etape-ajouter = + Añadir una etapa
crm-etape-retirer-question = { $actions ->
    [one] ¿Quitar la etapa “{ $nom }”? Su acción vuelve a “TODO”.
   *[other] ¿Quitar la etapa “{ $nom }”? Sus { $actions } acciones vuelven a “TODO”.
  }
crm-carte-en-retard-de = { $jours ->
    [1] Atrasada { $jours } día
   *[other] Atrasada { $jours } días
  }
crm-carte-elements-coches = Elementos marcados
crm-saisie-sans-personne = — Sin persona —
crm-saisie-titre-action = Título de la acción
crm-saisie-plus-de-details = Más detalles
crm-saisie-ajouter-action = + Añadir una acción

# Ma semaine
crm-semaine-precedente = Semana anterior
crm-semaine-suivante = Semana siguiente
crm-semaine-en-retard = Atrasadas
crm-semaine-titre = Semana del { $debut } al { $fin }

# Onglet Personnes
crm-personnes-rechercher = Buscar una persona
crm-personnes-actions-ouvertes = Acciones abiertas
crm-personnes-aucune-correspondance = Ninguna persona coincide.
crm-personne-nom-champ = Nombre de la persona

# Onglet Entreprises
crm-entreprises-rechercher = Buscar una empresa
crm-entreprise-nom-champ = Nombre de la empresa

# Onglet Projets
crm-projet-nouveau = Nuevo proyecto
crm-projet-nom-champ = Nombre del proyecto
crm-projet-nom-de = Nombre del proyecto { $nom }
crm-projet-couleur-de = Color de { $nom }
crm-projet-couleur-prise = { $couleur } (ya usado)
crm-projet-changer-couleur = Cambiar el color
crm-projet-changer-couleur-de = Cambiar el color de { $nom } ({ $couleur })
crm-projet-voir-actions = Ver las acciones de { $nom }
crm-projet-renommer-nom = Renombrar { $nom }
crm-projet-supprimer-nom = Eliminar { $nom }
crm-projet-supprimer-question = { $actions ->
    [0] ¿Eliminar el proyecto “{ $nom }”?
    [1] ¿Eliminar el proyecto “{ $nom }”? Su acción pasa a “Sin proyecto”.
   *[other] ¿Eliminar el proyecto “{ $nom }”? Sus { $actions } acciones pasan a “Sin proyecto”.
  }

# Fiche d'une entreprise
crm-entreprise-site = Sitio web
crm-entreprise-secteur = Sector
crm-entreprise-adresse = Dirección
crm-entreprise-supprimer = Eliminar la empresa
crm-entreprise-anciennes-personnes = Personas anteriores ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] ¿Eliminar la empresa “{ $nom }”?
    [1] ¿Eliminar la empresa “{ $nom }”? Su persona pasa a NODATA.
   *[other] ¿Eliminar la empresa “{ $nom }”? Sus { $personnes } personas pasan a NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Cambiar de empresa
crm-personne-supprimer = Eliminar la persona
crm-personne-supprimer-question = { $actions ->
    [0] ¿Eliminar la persona “{ $nom }”?
    [1] ¿Eliminar la persona “{ $nom }”? Se quita de su acción, que se conserva.
   *[other] ¿Eliminar la persona “{ $nom }”? Se quita de sus { $actions } acciones, que se conservan.
  }
crm-personne-parcours = Trayectoria
crm-personne-email-connu = Este correo electrónico ya pertenece a otra persona del CRM.
crm-personne-ouvertes = Abiertas
crm-personne-terminees = Completadas
crm-personne-aucune-terminee = Ninguna acción completada.
crm-parcours-jour = Día del cambio

# Fiches : champs modifiables
crm-fiche-modifier-champ = Editar: { $libelle }
crm-fiche-cliquer-modifier = Haz clic para editar
crm-fiche-notes-libres = Notas libres
crm-fiche-disparue = Esta ficha ya no existe.

# Fenêtre d'une action
crm-fenetre-emails-copies = Correos electrónicos copiados.
crm-fenetre-corbeille-question = ¿Mover “{ $titre }” a la Papelera?
crm-action-ajouter-personne = + Añadir una persona
crm-action-copier-emails = Copiar los correos electrónicos
crm-action-fiche-de = Ficha de { $nom }
crm-action-sans-canal = Sin canal
crm-action-delier = Desvincular { $titre }

# Fenêtre d'une action : les checklists
crm-checklist-cocher = Marcar { $texte }
crm-checklist-element = Elemento { $texte }
crm-checklist-retirer-element = Quitar { $texte }
crm-checklist-avancement = Progreso de la lista de comprobación { $nom }
crm-checklist-nom = Nombre de la lista de comprobación { $nom }
crm-checklist-pourcentage = { $pourcent } %
crm-checklist-supprimer = Eliminar la lista de comprobación { $nom }
crm-checklist-ajouter-element = Añadir un elemento
crm-checklist-ajouter = Añadir una lista de comprobación
crm-checklist-titre = Listas de comprobación
crm-checklist-supprimer-question = { $elements ->
    [0] ¿Eliminar la lista de comprobación “{ $nom }”?
    [one] ¿Eliminar la lista de comprobación “{ $nom }” y { $elements } elemento?
   *[other] ¿Eliminar la lista de comprobación “{ $nom }” y { $elements } elementos?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Editar el comentario
crm-commentaire-enregistrer = Guardar el comentario
crm-commentaire-modifier-date = Editar el comentario del { $moment }
crm-commentaire-supprimer-date = Eliminar el comentario del { $moment }
crm-commentaire-ajouter = Añadir un comentario
crm-commentaire-ajouter-bouton = Añadir el comentario
crm-commentaire-supprimer-question = ¿Eliminar el comentario del { $moment }: “{ $extrait }”?
