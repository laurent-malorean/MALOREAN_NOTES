# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Tentar novamente
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
   *[other] { $jour ->
        [1] 1º
       *[other] { $jour }
     }
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } às { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Shift

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automático
commun-langue = Idioma

# Boutons et actions : le même mot partout
commun-ajouter = Adicionar
commun-aide = Ajuda
commun-annuler = Cancelar
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Desfazer
commun-clore = Encerrar
commun-creer = Criar
commun-enregistrer = Salvar
commun-fermer = Fechar
commun-modifier = Editar
commun-remplacer = Substituir
commun-renommer = Renomear
commun-restaurer = Restaurar
commun-retirer = Remover
commun-supprimer = Excluir
commun-annuler-le-telechargement = Cancelar o download
commun-diviser-la-colonne = Dividir a coluna
commun-exporter-en-image = Exportar como imagem
commun-lier-une-note = Vincular uma nota
commun-revoquer-la-cle = Revogar a chave

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Colar
commun-copier = Copiar
commun-couper = Recortar
commun-retablir = Refazer
commun-tout-selectionner = Selecionar tudo
commun-masquer-les-autres = Ocultar outros
commun-placer-dans-le-dock = Adicionar ao Dock

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Nota
commun-type-cahier-de-recherche = Caderno de pesquisa
commun-type-carte-mentale = Mapa mental
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Empresa
commun-type-personne = Pessoa
commun-type-projet = Projeto
commun-type-action = Ação
commun-type-reporting = Relatório semanal
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Ajustes
commun-corbeille = Lixeira
commun-placer-dans-la-corbeille = Mover para a Lixeira
commun-recentes = Recentes
commun-etiquettes = Etiquetas
commun-liens-entrants = Links recebidos
commun-notes-proches = Notas relacionadas
commun-imprimer-ellipse = Imprimir…
commun-exporter-ellipse = Exportar…
commun-historique-ellipse = Histórico…
commun-plein-ecran = Tela inteira
commun-nouveau-dossier = Nova pasta
commun-dossiers = Pastas
commun-toutes-les-notes = Todas as notas
commun-nouvelle-note = Nova nota
commun-nouveau-crm = Novo CRM
commun-nouvel-agenda-12 = Nova Agenda 12
commun-nouvelle-carte-mentale = Novo mapa mental
commun-nouveau-cahier-de-recherche = Novo caderno de pesquisa
commun-nouvelle-note-depuis-un-modele = Nova nota a partir de um modelo
commun-changer-d-espace-de-travail = Trocar de espaço de trabalho
commun-retirer-un-espace-de-travail = Remover um espaço de trabalho
commun-renommer-l-espace-de-travail-ellipse = Renomear espaço de trabalho…
commun-ajouter-un-espace-de-travail-ellipse = Adicionar espaço de trabalho…
commun-plan-de-la-note = Estrutura da nota
commun-rechercher-dans-toutes-les-notes = Buscar nas notas
commun-a-propos = Sobre o MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Fechar aba
commun-copier-en-markdown = Copiar como Markdown
commun-copier-en-texte-mis-en-forme = Copiar como texto formatado
commun-trier-par = Ordenar por
commun-trier-la-liste = Ordenar a lista
commun-reconstruire-l-index = Reconstruir o índice
commun-saisie-vocale = Entrada de voz
commun-aucune-note-ne-correspond = Nenhuma nota corresponde
commun-titre-de-la-note = Título da nota
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = Servidores MCP
commun-racine = Raiz
commun-exportee-dans = “{ $titre }” exportada para { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Hoje
commun-mois-precedent = Mês anterior
commun-mois-suivant = Próximo mês
commun-date = Data
commun-titre = Título
commun-couleur = Cor
commun-sans-couleur = Sem cor
commun-affichage = Exibição
commun-favoris = Favoritos

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = Controles da vista
commun-zoom-arriere = Reduzir
commun-zoom-avant = Ampliar
commun-niveau-de-zoom = Nível de zoom
commun-tout-afficher = Mostrar tudo
commun-mois = Mês
commun-mois-annee = { $mois } de { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin }: { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Arraste para alterar a altura; clique duplo: altura padrão
