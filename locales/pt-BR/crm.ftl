# CRM : les fiches, les listes, les filtres, la saisie rapide, le Kanban, Ma semaine, la fenêtre d'une action. Clés : `crm-…`.
# Les valeurs écrites dans les fichiers (les canaux « appel », « e-mail »…, NODATA, TODO) ne sont pas des textes : elles restent dans le code.

# Mots du CRM, repris par plusieurs écrans
crm-valider = Confirmar
crm-retirer = Remover { $nom }
crm-replier = Recolher { $nom }
crm-deplier = Expandir { $nom }
crm-nom = Nome
crm-description = Descrição
crm-statut = Status
crm-canal = Canal
# Le nom à l'écran de chaque canal d'une action ; la valeur écrite dans le fichier (`appel`, `réseau social`…) ne change pas.
crm-canal-appel = ligação
crm-canal-e-mail = e-mail
crm-canal-rendez-vous = reunião
crm-canal-courrier = carta
crm-canal-salon = feira
crm-canal-reseau-social = rede social
crm-canal-autre = outro
crm-sans-projet = Sem projeto
crm-fonction = Cargo
crm-email = E-mail
crm-telephone = Telefone
crm-notes = Notas
crm-notes-liees = Notas vinculadas
crm-commentaires = Comentários
crm-actions = Ações
crm-personnes = Pessoas
crm-nouvelle-action = Nova ação
crm-nouvelle-personne = Nova pessoa
crm-nouvelle-entreprise = Nova empresa
crm-aucune-action = Nenhuma ação.
crm-aucune-action-ouverte = Nenhuma ação aberta.
crm-aucune-personne = Nenhuma pessoa.
crm-aucun-projet = Nenhum projeto.
crm-toutes-les-actions = Todas as ações
crm-toutes-les-actions-de = Todas as ações de { $nom }
crm-en-retard = { $nombre } atrasadas
crm-colonne-en-retard = { $nombre ->
    [one] { $nombre } atrasada
   *[other] { $nombre } atrasadas
  }
crm-a-faire-aujourdhui = Para hoje
crm-a-faire-aujourdhui-nombre = { $nombre } para hoje
crm-compte-personnes = { $nombre ->
    [one] { $nombre } pessoa
   *[other] { $nombre } pessoas
  }
crm-compte-ouvertes = { $nombre ->
    [one] { $nombre } aberta
   *[other] { $nombre } abertas
  }
crm-groupe-compte = { $titre } ({ $nombre })

# Écran du CRM : les onglets, la page vide
crm-onglets = Abas do CRM
crm-onglet-kanban = Kanban
crm-onglet-semaine = Minha semana
crm-onglet-entreprises = Empresas
crm-onglet-projets = Projetos
crm-vide = Adicione uma primeira ação.

# Filtres et recherche d'actions
crm-filtre-rechercher-action = Buscar uma ação
crm-filtre-par-personne = Filtrar por pessoa
crm-filtre-par-entreprise = Filtrar por empresa
crm-filtre-toutes-les-personnes = Todas as pessoas
crm-filtre-toutes-les-entreprises = Todas as empresas
crm-filtre-tous-les-projets = Todos os projetos

# Kanban : colonnes, étapes, cartes, saisie rapide
crm-kanban-afficher-plus = { $restantes ->
    [one] Mostrar mais { $page } ({ $restantes } restante)
   *[other] Mostrar mais { $page } ({ $restantes } restantes)
  }
crm-etape-nom-champ = Nome da etapa
crm-etape-changer-nom = Alterar o nome da etapa
crm-etape-retirer = Remover a etapa
crm-etape-retirer-nom = Remover a etapa { $nom }
crm-etape-ajouter = + Adicionar uma etapa
crm-etape-retirer-question = { $actions ->
    [one] Remover a etapa “{ $nom }”? Sua ação volta para “TODO”.
   *[other] Remover a etapa “{ $nom }”? Suas { $actions } ações voltam para “TODO”.
  }
crm-carte-en-retard-de = { $jours ->
    [1] Atrasada há { $jours } dia
   *[other] Atrasada há { $jours } dias
  }
crm-carte-elements-coches = Itens marcados
crm-saisie-sans-personne = — Sem pessoa —
crm-saisie-titre-action = Título da ação
crm-saisie-plus-de-details = Mais detalhes
crm-saisie-ajouter-action = + Adicionar uma ação

# Ma semaine
crm-semaine-precedente = Semana anterior
crm-semaine-suivante = Próxima semana
crm-semaine-en-retard = Atrasadas
crm-semaine-titre = Semana de { $debut } a { $fin }

# Onglet Personnes
crm-personnes-rechercher = Buscar uma pessoa
crm-personnes-actions-ouvertes = Ações abertas
crm-personnes-aucune-correspondance = Nenhuma pessoa correspondente.
crm-personne-nom-champ = Nome da pessoa

# Onglet Entreprises
crm-entreprises-rechercher = Buscar uma empresa
crm-entreprise-nom-champ = Nome da empresa

# Onglet Projets
crm-projet-nouveau = Novo projeto
crm-projet-nom-champ = Nome do projeto
crm-projet-nom-de = Nome do projeto { $nom }
crm-projet-couleur-de = Cor de { $nom }
crm-projet-couleur-prise = { $couleur } (já usada)
crm-projet-changer-couleur = Alterar a cor
crm-projet-changer-couleur-de = Alterar a cor de { $nom } ({ $couleur })
crm-projet-voir-actions = Ver as ações de { $nom }
crm-projet-renommer-nom = Renomear { $nom }
crm-projet-supprimer-nom = Excluir { $nom }
crm-projet-supprimer-question = { $actions ->
    [0] Excluir o projeto “{ $nom }”?
    [1] Excluir o projeto “{ $nom }”? Sua ação passa para “Sem projeto”.
   *[other] Excluir o projeto “{ $nom }”? Suas { $actions } ações passam para “Sem projeto”.
  }

# Fiche d'une entreprise
crm-entreprise-site = Site
crm-entreprise-secteur = Setor
crm-entreprise-adresse = Endereço
crm-entreprise-supprimer = Excluir a empresa
crm-entreprise-anciennes-personnes = Ex-integrantes ({ $nombre })
crm-entreprise-supprimer-question = { $personnes ->
    [0] Excluir a empresa “{ $nom }”?
    [1] Excluir a empresa “{ $nom }”? A pessoa vinculada passa para NODATA.
   *[other] Excluir a empresa “{ $nom }”? As { $personnes } pessoas vinculadas passam para NODATA.
  }

# Fiche d'une personne
crm-personne-changer-entreprise = Alterar empresa
crm-personne-supprimer = Excluir a pessoa
crm-personne-supprimer-question = { $actions ->
    [0] Excluir a pessoa “{ $nom }”?
    [1] Excluir a pessoa “{ $nom }”? Ela será removida de sua ação, que continua.
   *[other] Excluir a pessoa “{ $nom }”? Ela será removida de suas { $actions } ações, que continuam.
  }
crm-personne-parcours = Trajetória
crm-personne-email-connu = Este e-mail já pertence a outra pessoa no CRM.
crm-personne-ouvertes = Abertas
crm-personne-terminees = Concluídas
crm-personne-aucune-terminee = Nenhuma ação concluída.
crm-parcours-jour = Data da mudança

# Fiches : champs modifiables
crm-fiche-modifier-champ = Editar: { $libelle }
crm-fiche-cliquer-modifier = Clique para editar
crm-fiche-notes-libres = Notas livres
crm-fiche-disparue = Esta ficha não existe mais.

# Fenêtre d'une action
crm-fenetre-emails-copies = E-mails copiados.
crm-fenetre-corbeille-question = Mover “{ $titre }” para a Lixeira?
crm-action-ajouter-personne = + Adicionar uma pessoa
crm-action-copier-emails = Copiar os e-mails
crm-action-fiche-de = Ficha de { $nom }
crm-action-sans-canal = Sem canal
crm-action-delier = Desvincular { $titre }

# Fenêtre d'une action : les checklists
crm-checklist-cocher = Marcar { $texte }
crm-checklist-element = Item { $texte }
crm-checklist-retirer-element = Remover { $texte }
crm-checklist-avancement = Progresso da checklist { $nom }
crm-checklist-nom = Nome da checklist { $nom }
crm-checklist-pourcentage = { $pourcent }%
crm-checklist-supprimer = Excluir a checklist { $nom }
crm-checklist-ajouter-element = Adicionar um item
crm-checklist-ajouter = Adicionar uma checklist
crm-checklist-titre = Checklists
crm-checklist-supprimer-question = { $elements ->
    [0] Excluir a checklist “{ $nom }”?
    [one] Excluir a checklist “{ $nom }” e { $elements } item?
   *[other] Excluir a checklist “{ $nom }” e { $elements } itens?
  }

# Fenêtre d'une action : les commentaires
crm-commentaire-modifier-champ = Editar o comentário
crm-commentaire-enregistrer = Salvar o comentário
crm-commentaire-modifier-date = Editar o comentário de { $moment }
crm-commentaire-supprimer-date = Excluir o comentário de { $moment }
crm-commentaire-ajouter = Adicionar um comentário
crm-commentaire-ajouter-bouton = Adicionar comentário
crm-commentaire-supprimer-question = Excluir o comentário de { $moment }: “{ $extrait }”?
