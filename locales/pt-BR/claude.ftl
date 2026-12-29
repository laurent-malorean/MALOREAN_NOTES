# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Ocultar a coluna Claude Code
claude-nouvelle-conversation = Nova conversa
claude-nouvelle-conversation-aide = Nova conversa: abre uma aba de conversa vazia; suas outras conversas continuam nas abas delas
claude-message-placeholder = Sua mensagem para o Claude
claude-message-etiquette = Mensagem para o Claude
claude-saisie-hauteur = Altura do campo de mensagem
claude-arreter = Parar
claude-arreter-aide = Parar a resposta
claude-envoyer = Enviar
claude-envoyer-aide = Enviar (Return)
claude-verification = Verificando o Claude Code…
claude-travaille = O Claude está trabalhando…
claude-reponse-arretee = Resposta interrompida
claude-autre-onglet-repond = O Claude está respondendo em outra aba de conversa: espere a resposta terminar, ou pare-a nessa aba, para enviar uma mensagem aqui.
claude-vide = Peça ao Claude para ler, criar ou editar as notas deste espaço de trabalho.
claude-echec = O Claude não conseguiu responder: { $raison }
claude-notes-jointes-message = Notas anexadas: { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Notas anexadas (caminhos a partir do espaço de trabalho):
claude-consigne-autoriser-modifications = Autorizo as edições que foram retidas após a leitura da web, somente para esta resposta: faça-as agora.
claude-note-modifiee = Nota editada:{ " " }
claude-note-ouvrir = Abrir a nota
claude-garde-fou-web = O Claude leu a web durante esta resposta: as edições de notas dele foram retidas, caso uma página web tenha passado instruções a ele. Permitir as edições?
claude-garde-fou-autoriser = Permitir as edições
claude-garde-fou-autoriser-aide = O Claude refaz as edições retidas, somente para esta resposta

## Les onglets de conversation
claude-onglets-etiquette = Abas de conversa
claude-onglets-defiler-gauche = Rolar as abas para a esquerda
claude-onglets-defiler-droite = Rolar as abas para a direita
claude-onglet-repond = O Claude está respondendo
claude-onglet-titre-repond = { $titre } · O Claude está respondendo
claude-onglet-fermer-arreter-aide = Parar a resposta e fechar a aba de conversa
claude-onglet-fermer-aide = Fechar a aba de conversa
claude-onglet-fermer-nomme = Fechar a aba de conversa “{ $titre }”

## Le compte Claude
claude-compte-titre-verification = Conta Claude · verificando…
claude-compte-titre-non-connecte = Conta Claude · não conectada
claude-compte-titre-connecte = Conta Claude · conectada
claude-compte-titre-nom = Conta Claude · { $nom }
claude-compte-partout = A conta vale para todo o Mac: mudá-la aqui também a muda para o Claude Code no Terminal e no VS Code.
claude-compte-connecte = Conectado: o Claude Code usa esta conta, inclusive no Terminal e no VS Code.
claude-compte-deconnecte = Desconectado: o Claude Code não tem mais conta, inclusive no Terminal e no VS Code.
claude-compte-connexion-annulee = Login cancelado.
claude-compte-deconnexion-en-cours = Desconectando o Claude Code…
claude-compte-changement-navigateur = Trocando de conta: entre na nova conta no navegador que acabou de abrir…
claude-compte-connexion-navigateur = Entrando: conclua no navegador que acabou de abrir…
claude-compte-changement-en-cours = Trocando a conta Claude…
claude-compte-pendant-tour = Não é possível enquanto o Claude está respondendo
claude-compte-changer = Trocar de conta
claude-compte-changer-aide = Sair e depois entrar em outra conta Claude
claude-compte-deconnecter = Sair
claude-compte-deconnecter-aide = Desconectar o Claude Code desta conta Claude
claude-compte-connecter = Entrar
claude-compte-connecter-aide = Conectar o Claude Code a uma conta Claude, no navegador
claude-compte-menu-aide = Conta Claude: trocar de conta, sair ou entrar
claude-compte-navigateur-ferme = O navegador não abriu? Abra este endereço:
claude-compte-copier-lien = Copiar link
claude-compte-annuler = Cancelar o login

## La carte des agents
claude-carte-agents-titre = Mapa de agentes
claude-carte-agents-vide = Nenhum subagente foi iniciado nesta conversa.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } subagente
       *[other] { $nombre } subagentes
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } subagente
       *[other] { $nombre } subagentes
    } · { $actifs } em andamento
claude-agent-etat-en-cours = em andamento
claude-agent-etat-termine = concluído
claude-agent-etat-en-erreur = com falha
claude-agent-etat-interrompu = interrompido
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } ação
       *[other] { $nombre } ações
    }
claude-sous-agent = Subagente

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Leitura
claude-action-recherche = Busca
claude-action-ecriture = Escrita
claude-action-modification = Edição
claude-action-recherche-web = Busca na web
claude-action-page-web = Página web
claude-action-artifact = Artifact
claude-action-outil-application = Ferramenta do app
claude-action-outil = Ferramenta
claude-action-etat-en-erreur = com falha
claude-action-etat-refusee = recusada
claude-action-etat-retenue = retida

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Espaços de trabalho
claude-outil-search-notes = Busca no índice
claude-outil-search-by-meaning = Busca por significado
claude-outil-list-tags = Etiquetas
claude-outil-list-folders = Pastas
claude-outil-linking-notes = Links recebidos
claude-outil-read-note = Leitura de uma nota
claude-outil-read-canvas = Leitura de um canvas
claude-outil-list-templates = Modelos
claude-outil-list-versions = Histórico
claude-outil-read-version = Leitura de uma versão
claude-outil-create-note = Nova nota
claude-outil-create-folder = Nova pasta
claude-outil-rename-folder = Renomeação de uma pasta
claude-outil-move-folder = Movimentação de uma pasta
claude-outil-trash-folder = Pasta movida para a Lixeira
claude-outil-create-note-from-template = Nota a partir de um modelo
claude-outil-trash-note = Movendo para a Lixeira
claude-outil-rename-note = Renomeando
claude-outil-move-note = Movendo
claude-outil-restore-version = Restauração de uma versão
claude-outil-replace-in-note = Edição do texto
claude-outil-create-canvas = Criação de um canvas
claude-outil-add-canvas-card = Novo cartão do canvas
claude-outil-change-canvas-card = Alteração de um cartão do canvas
claude-outil-move-canvas-card = Movimentação de um cartão do canvas
claude-outil-resize-canvas-card = Redimensionamento de um cartão do canvas
claude-outil-remove-canvas-card = Cartão do canvas removido
claude-outil-add-canvas-arrow = Nova seta do canvas
claude-outil-change-canvas-arrow = Alteração de uma seta do canvas
claude-outil-remove-canvas-arrow = Seta do canvas removida
claude-outil-add-canvas-group = Novo grupo do canvas
claude-outil-change-canvas-group = Alteração de um grupo do canvas
claude-outil-add-tags = Adição de etiquetas
claude-outil-remove-tags = Remoção de etiquetas
claude-outil-pin-note = Fixando
claude-outil-unpin-note = Desafixando
claude-outil-add-favorite = Adição aos favoritos
claude-outil-remove-favorite = Remoção dos favoritos
claude-outil-list-favorites = Leitura dos favoritos
claude-outil-add-attachment = Anexo
claude-outil-create-research-notebook = Criação de um caderno de pesquisa
claude-outil-add-entry = Adição ao caderno
claude-outil-create-mind-map = Criação de um mapa mental
claude-outil-read-mind-map = Leitura de um mapa mental
claude-outil-add-mind-map-child = Adição de um nó filho
claude-outil-add-mind-map-sibling = Adição de um nó irmão
claude-outil-add-mind-map-root = Adição de um nó raiz
claude-outil-edit-mind-map-node = Edição de um nó
claude-outil-color-mind-map-node = Cor do nó
claude-outil-move-mind-map-node = Movimentação de um nó
claude-outil-delete-mind-map-node = Exclusão de um nó
claude-outil-create-crm = Criação de um CRM
claude-outil-read-crm = Leitura de um CRM
claude-outil-create-crm-action = Nova ação do CRM
claude-outil-change-crm-action = Alteração de uma ação do CRM
claude-outil-move-crm-action = Movimentação de uma ação do CRM
claude-outil-delete-crm-action = Ação do CRM movida para a Lixeira
claude-outil-create-crm-person = Nova pessoa do CRM
claude-outil-change-crm-person = Alteração de uma pessoa do CRM
claude-outil-delete-crm-person = Pessoa do CRM movida para a Lixeira
claude-outil-create-crm-company = Nova empresa do CRM
claude-outil-change-crm-company = Alteração de uma empresa do CRM
claude-outil-delete-crm-company = Empresa do CRM movida para a Lixeira
claude-outil-create-crm-project = Novo projeto do CRM
claude-outil-change-crm-project = Alteração de um projeto do CRM
claude-outil-delete-crm-project = Projeto do CRM movido para a Lixeira
claude-outil-change-crm-stages = Alteração das etapas de um CRM
claude-outil-viewed-note = Nota visualizada
claude-outil-show-note = Nota exibida

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } token
       *[other] { $nombre } tokens
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Escolha o modelo e o nível de esforço do Claude
claude-reglages-defaut = Padrão
claude-reglages-modele = Modelo
claude-reglages-effort = Esforço
claude-modele-defaut = Modelo padrão
claude-modele-haiku = Haiku
claude-modele-sonnet = Sonnet
claude-modele-opus = Opus
claude-modele-fable = Fable
claude-effort-low = Baixo
claude-effort-medium = Médio
claude-effort-high = Alto
claude-effort-extra-high = Muito alto
claude-effort-max = Máximo

## La barre de saisie : pastilles
claude-agents-pastille =
    { $nombre ->
        [one] ● { $nombre } agente
       *[other] ● { $nombre } agentes
    }
claude-agents-carte-montrer = Mostrar o mapa de agentes
claude-duree-reponse = Tempo de resposta
claude-joindre-note = Anexar uma nota
claude-note-jointe-etiquette = Nota anexada:{ " " }
claude-note-retirer = Remover “{ $titre }” da mensagem

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Contexto { $pourcent }%
claude-contexte-bulle =
    Contexto da conversa { $pourcent }% cheio: { $utilise } de { $taille } tokens no fim da última resposta.
    Quanto mais cheio, mais cada mensagem consome seu limite de uso; “Nova conversa” recomeça com um contexto vazio.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } d { $heures } h
claude-limite-expliquee = Limite de uso da sua assinatura do Claude, informado pelo Claude Code a cada resposta.
claude-limite-proche = Perto do limite: depois dele, o Claude para de responder até a redefinição.
claude-limite-atteinte-aide = Limite atingido: o Claude para de responder até a redefinição.
claude-limite-atteinte = Limite atingido
claude-limite-atteinte-delai = Limite atingido · { $delai }
claude-limite-session = Sessão { $pourcent }%
claude-limite-session-delai = Sessão { $pourcent }% · { $delai }
claude-limite-semaine = Semana { $pourcent }%
claude-limite-semaine-delai = Semana { $pourcent }% · { $delai }
claude-limite-session-remise = Sessão (5 horas): redefinida desde a última resposta.
claude-limite-session-utilisee = Sessão (5 horas): { $pourcent }% usado, redefinição em { $delai }.
claude-limite-semaine-remise = Semana (7 dias): redefinida desde a última resposta.
claude-limite-semaine-utilisee = Semana (7 dias): { $pourcent }% usado, redefinição em { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = Os serviços que o Claude pode usar na coluna Claude Code, além das ferramentas do app. Somente os servidores marcados ficam abertos a ele.
claude-serveurs-lecture = Lendo os servidores do Claude Code…
claude-serveurs-actualiser = Atualizar
claude-serveurs-vide = O Claude Code não conhece nenhum servidor MCP externo.
claude-serveurs-case-aide = O Claude poderá usar todas as ferramentas deste servidor, inclusive as que escrevem no serviço (enviar uma mensagem no Slack, criar uma página no Notion…), sem perguntar.
claude-serveurs-etat-connecte = Conectado
claude-serveurs-etat-a-connecter = Não conectado
claude-serveurs-etat-en-echec = Com falha
claude-serveurs-etat-introuvable = Não encontrado
claude-serveurs-groupe-connectes = Conectados
claude-serveurs-groupe-a-connecter = Não conectados
claude-serveurs-groupe-en-echec = Com falha
claude-serveurs-groupe-introuvables = Não encontrados
claude-serveurs-aide-connecteurs = Conecte-os nos ajustes de conectores do claude.ai e depois clique em “Atualizar”.
claude-serveurs-aide-terminal = Conecte-os no Terminal: digite { $claude }, depois { $mcp } e clique em “Atualizar”.
claude-serveurs-nombre =
    { $nombre ->
        [one] { $nombre } servidor
       *[other] { $nombre } servidores
    }
claude-serveurs-deplier =
    { $nombre ->
        [one] Mostrar o servidor desmarcado
       *[other] Mostrar os { $nombre } servidores desmarcados
    }
claude-serveurs-replier = Ocultar os servidores desmarcados

## Réglages : clé de branchement
claude-revocation-question = Revogar a chave de conexão? As IAs conectadas são desconectadas na hora; uma nova chave não terá nenhuma relação com esta.
