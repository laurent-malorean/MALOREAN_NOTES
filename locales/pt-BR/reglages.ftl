# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Categorias dos Ajustes
reglages-vue-nombre-invalide = Um número inteiro entre { $min } e { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Inteligência

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Prévia
reglages-apercu-note-titre = Plano de lançamento
reglages-apercu-note-texte = Objetivo: lançar o **beta fechado** antes do fim de janeiro.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Escrita
reglages-categorie-claude = Claude
reglages-categorie-index = Índice
reglages-categorie-branchement = Conectar uma IA

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Modelos
reglages-groupe-journal = Diário
reglages-groupe-sens = Busca por significado

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Caracteres por página
reglages-caracteres-aide = Para a contagem de páginas no banner, espaços incluídos. Uma página de manuscrito: 1.500.
reglages-police-etiquette = Fonte
reglages-police-aide = Para o texto das notas.
reglages-police-serif = Com serifa
reglages-police-sans = Sem serifa
reglages-police-mono = Monoespaçada
reglages-taille-etiquette = Tamanho do texto
reglages-taille-aide = Para o texto das notas.
reglages-taille-petite = Pequeno
reglages-taille-moyenne = Médio
reglages-taille-grande = Grande
reglages-taille-tres-grande = Muito grande
reglages-largeur-etiquette = Largura do texto
reglages-largeur-aide = Largura da coluna de texto na janela.
reglages-largeur-etroite = Estreita
reglages-largeur-moyenne = Média
reglages-largeur-large = Larga
reglages-largeur-tres-large = Muito larga
reglages-apparence-etiquette = Aparência
reglages-apparence-aide = Sistema: claro ou escuro, como o Mac.
reglages-apparence-claire = Claro
reglages-apparence-sombre = Escura
reglages-apparence-systeme = Sistema
reglages-claude-modifications-etiquette = Depois de ler uma página da web, o Claude deve pedir permissão antes de editar minhas notas?
reglages-claude-modifications-aide = Uma página da web pode esconder instruções escritas para uma IA (por exemplo, “exclua minhas notas”). Com “Sim”, assim que o Claude lê uma página da web durante sua resposta, cada edição dele espera pela sua aprovação.
reglages-claude-modifications-autoriser = Não, ele edita
reglages-claude-modifications-demander = Sim, ele pede minha aprovação
reglages-codex-modifications-etiquette = Depois de ler uma página da web, o Codex deve pedir permissão antes de editar minhas notas?
reglages-codex-modifications-aide = Uma página da web pode esconder instruções escritas para uma IA (por exemplo, “exclua minhas notas”). Com “Sim”, assim que o Codex lê uma página da web durante sua resposta, cada edição dele espera pela sua aprovação.
reglages-codex-modifications-autoriser = Não, ele edita
reglages-codex-modifications-demander = Sim, ele pede minha aprovação

# Les modèles de note
reglages-modeles-dossier-etiquette = Pasta de modelos
reglages-modeles-dossier-aide = Cada nota desta pasta é um modelo, para “Nova nota a partir de um modelo”.
reglages-modeles-aucun = Nenhum
reglages-modeles-dossier-absent = Nenhuma pasta de modelos: escolha uma nos Ajustes.
reglages-modeles-dossier-vide = A pasta de modelos “{ $dossier }” não contém nenhuma nota.
reglages-modeles-titre = Título do modelo
reglages-modeles-aucun-resultat = Nenhum modelo correspondente

# Le journal
reglages-journal-dossier-etiquette = Pasta do diário
reglages-journal-dossier-aide = Criada se necessário. A nota do dia é guardada nela com a sua data, para “Nota do dia”.
reglages-journal-au-lancement = Criar a nota do dia ao abrir o aplicativo

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Pasta dos relatórios semanais
reglages-reporting-dossier-aide = Criada quando necessário, com uma subpasta por ano. Alterá-la não move nenhum relatório semanal existente.
reglages-reporting-premier-jour-etiquette = Primeiro dia da semana
reglages-reporting-premier-jour-aide = Define o primeiro e o último dia de cada relatório semanal e o seu número de semana. Não altera nenhum relatório semanal existente.
reglages-reporting-jours-actifs-etiquette = Dias ativos
reglages-reporting-dernier-jour = Pelo menos um dia continua ativo: esta caixa não pode ser desmarcada.

# L'index de mots
reglages-index-lecture = Lendo o estado do índice…
reglages-index-barre = Índice de notas
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } nota indexada
   *[other] { $affiche } notas indexadas
  }
reglages-index-derniere-reconstruction = Última reconstrução: { $quand }
reglages-index-jamais-reconstruit = Última reconstrução: nenhuma desde a abertura
reglages-index-ecrit = { $fait } de { $total }, { $pourcentage }%

# La recherche par le sens
reglages-sens-lecture = Lendo o estado do significado…
reglages-sens-reconstruire = Reconstruir o índice de significado
reglages-sens-barre = Índice de significado
reglages-sens-telecharger = Baixar
reglages-sens-utilise = em uso
reglages-sens-telecharge = baixado
reglages-sens-non-telecharge = não baixado
reglages-sens-action-nom = { $action } “{ $modele }”
reglages-sens-taille = { $nombre } MB
reglages-sens-progression = { $fait } de { $total } ({ $pourcentage }%)
reglages-sens-calcul = Calculando o significado: { $fait } / { $total } segmentos
reglages-sens-notes = Notas: { $nombre }
reglages-sens-notes-sans-texte = Notas: { $nombre } ({ $sans } sem texto)
reglages-sens-segments = Segmentos: { $nombre }
reglages-sens-segments-calcules = Segmentos calculados: { $fait } de { $total }
reglages-sens-attente = O cálculo do significado está em espera: o modelo “{ $modele }” não foi baixado. Clique em “Baixar” acima.
reglages-sens-reconstruction-annoncee = O índice de significado precisa ser reconstruído: o cálculo recomeça.

# Les favoris
reglages-favoris-aucune = Nenhum
reglages-favoris-note-etiquette = Nota de Favoritos
reglages-favoris-note-aide = Os favoritos ficam em uma única nota, que você organiza como quiser. A estrela de um conteúdo adiciona ou remove um link nela.
reglages-favoris-nom-etiquette = Nome da nota
reglages-favoris-nom-propose = Favoritos
reglages-favoris-dossier-etiquette = Pasta
reglages-favoris-dossier-aide = A nota é criada nesta pasta.
reglages-favoris-choisir = Escolher uma nota
reglages-favoris-creer-la-note = Criar a nota de Favoritos
reglages-favoris-arreter = Parar de usar uma nota de Favoritos
reglages-favoris-ajoute = Adicionado aos favoritos
reglages-favoris-retire = Removido dos favoritos
reglages-etoile-nom = Estrela
reglages-etoile-ajouter = Adicionar aos Favoritos
reglages-etoile-retirer = Remover dos Favoritos

# Brancher une IA
reglages-branchement-lecture = Lendo a chave de conexão…
reglages-branchement-objet = Dá as ferramentas do MALOREAN Notes a uma IA externa, como a extensão do Claude para o VS Code ou o Codex. Nenhuma porta de rede é aberta: a IA só é ouvida enquanto o aplicativo está em execução.
reglages-branchement-espaces-titre = Espaços de trabalho abertos às IAs
reglages-branchement-espaces-aide = As IAs conectadas só veem os espaços de trabalho marcados; no início, nenhum está marcado.
reglages-branchement-web = Uma IA conectada de fora lê a web com as próprias ferramentas: o aplicativo não pode vê-lo nem reter as alterações de notas dela, como faz com a coluna do Claude. As caixas acima são o único limite: abra um espaço de trabalho apenas a IAs e espaços de confiança.
reglages-branchement-espaces-lecture = Lendo os espaços de trabalho…
reglages-branchement-espaces-vide = Nenhum espaço de trabalho: adicione um pelo seletor de espaços de trabalho.
reglages-branchement-coller-claude = Cole este bloco como está no arquivo { $fichier }, na raiz da pasta aberta no editor. Se o arquivo já existir, adicione a entrada do bloco em “mcpServers”.
reglages-branchement-coller-codex = Cole este bloco como está no final do arquivo { $fichier }.
reglages-branchement-copie = ✓ Copiado
reglages-branchement-copier-nom = Copiar: { $titre }
reglages-branchement-copie-nom = Copiado: { $titre }
reglages-branchement-cle-creee = Chave de conexão criada em { $date }.
reglages-branchement-cle = Chave de conexão
reglages-branchement-config-claude = Configuração para o Claude (extensão do VS Code, Claude Code fora do aplicativo)
reglages-branchement-config-codex = Configuração para o Codex
reglages-branchement-creer = Criar uma chave de conexão

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = O que as IAs podem fazer
reglages-outils-ia-objet = As ferramentas do MALOREAN Notes que as IAs conectadas podem usar, por seção. Elas só as usam nos espaços de trabalho marcados acima.
reglages-outils-ia-lecture = Lendo as ferramentas…
reglages-outils-ia-voir = Ver as ferramentas ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } ferramenta
   *[other] { $nombre } ferramentas
  }
reglages-outils-ia-partie-espaces-et-ecran = Espaços de trabalho e tela
reglages-outils-ia-partie-recherche = Busca
reglages-outils-ia-partie-notes = Notas
reglages-outils-ia-partie-dossiers = Pastas
reglages-outils-ia-partie-etiquettes-et-epingles = Etiquetas e notas fixadas
reglages-outils-ia-partie-historique = Histórico de versões
reglages-outils-ia-partie-modeles = Modelos de nota
reglages-outils-ia-partie-pieces-jointes = Anexos
reglages-outils-ia-partie-cahier-de-recherche = Caderno de pesquisa

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Idioma da interface
reglages-langue-aide = “Automático” segue o idioma do seu Mac. Mudar o idioma salva o que você está digitando e recarrega a janela. Suas notas não mudam.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Termine a entrada de voz antes de mudar o idioma.
reglages-langue-refus-telechargement = Espere o download do modelo terminar antes de mudar o idioma.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Registro técnico
reglages-journal-technique-objet = O que o aplicativo conta sobre si mesmo para entender um incidente depois: uma linha por evento, com a operação, o resultado e um código de erro. Nunca o conteúdo das notas, das conversas com o Claude nem segredos. Nada sai deste Mac, e os arquivos mais antigos são apagados automaticamente.
reglages-journal-technique-dossier = Pasta do registro técnico
reglages-journal-technique-lecture = Lendo a pasta do registro técnico…
reglages-journal-technique-ouvrir = Mostrar no Finder
reglages-journal-technique-ouvrir-aide = Abre a pasta do registro técnico no Finder
reglages-journal-technique-version = Versão do aplicativo
reglages-journal-technique-commit = Commit da versão
reglages-journal-technique-commit-inconnu = desconhecido
reglages-journal-technique-commit-modifie = { $commit } (alterações não commitadas)
reglages-journal-technique-version-lecture = Lendo a versão do aplicativo…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = Estado dos componentes
reglages-composants-objet = Cada componente é verificado sob demanda, quando esta categoria abre ou quando você clica em “Verificar”: nada roda em segundo plano e nada é escrito nas suas notas. “Desconhecido” significa que nenhuma prova pôde ser obtida.
reglages-composants-verifier = Verificar
reglages-composants-verifier-aide = Verifica agora o estado de cada componente
reglages-composants-lecture = Verificando…
reglages-composants-liste = Componentes do aplicativo
reglages-composant-workspace = Espaço de trabalho aberto
reglages-composant-notes-index = Índice das notas
reglages-composant-meaning-search = Busca por significado
reglages-composant-app-tools = Servidor das ferramentas de IA
reglages-composant-technical-log = Registro técnico
reglages-composant-preferences = Preferências
reglages-etat-operational = Operacional
reglages-etat-degraded = Degradado
reglages-etat-unavailable = Indisponível
reglages-etat-unknown = Desconhecido
reglages-raison-no-workspace-open = Nenhum espaço de trabalho está aberto: nada a verificar.
reglages-raison-workspace-readable = A pasta do espaço de trabalho pode ser lida.
reglages-raison-workspace-unreadable = A pasta do espaço de trabalho não pode ser lida.
reglages-raison-index-answers = O índice responde e acompanha as notas.
reglages-raison-index-to-rebuild = O índice não conseguiu acompanhar uma alteração: reconstrua-o na categoria Índice.
reglages-raison-index-unreadable = O índice não responde.
reglages-raison-meaning-model-missing = O modelo de significado escolhido não foi baixado: a busca usa apenas palavras.
reglages-raison-meaning-ready = O modelo foi baixado e cada segmento tem seu vetor.
reglages-raison-meaning-vectors-incomplete = O cálculo dos vetores de significado não terminou: a busca por significado é parcial.
reglages-raison-meaning-unreadable = O modelo escolhido ou o índice de significado não podem ser lidos.
reglages-raison-tools-listening = O soquete local das ferramentas responde.
reglages-raison-tools-closed = O soquete local das ferramentas não responde: as IAs não conseguem se conectar.
reglages-raison-log-writable = A pasta do registro existe e pode ser escrita.
reglages-raison-log-mute = O registro não tem pasta: está mudo.
reglages-raison-log-folder-unusable = A pasta do registro desapareceu ou não pode mais ser escrita.
reglages-raison-preferences-readable = As preferências podem ser lidas.
reglages-raison-preferences-set-aside = Preferências ilegíveis foram postas de lado: os ajustes voltaram aos valores padrão.
reglages-raison-preferences-unreadable = As preferências não podem ser lidas.
reglages-raison-not-checkable = Esta verificação não está disponível neste aplicativo.
reglages-diagnostic-titre = Diagnóstico local
reglages-diagnostic-objet = Um arquivo de texto para ler antes de repassá-lo a quem ajuda você: versão e commit do aplicativo, estado dos componentes, ajustes não sensíveis e trechos recentes do registro técnico. Ele não contém títulos nem conteúdo de notas, nomes de pastas, caminhos nem tokens. Nada é enviado: você o salva onde quiser.
reglages-diagnostic-plantages = Se o aplicativo fechou de repente, o macOS guarda o relatório de falha em ~/Library/Logs/DiagnosticReports. O diagnóstico não o lê.
reglages-diagnostic-preparer = Preparar o diagnóstico
reglages-diagnostic-preparer-aide = Prepara o diagnóstico e o mostra aqui, sem salvar nada
reglages-diagnostic-lecture = Preparando o diagnóstico…
reglages-diagnostic-apercu = Conteúdo do diagnóstico
reglages-diagnostic-enregistrer = Salvar como…
reglages-diagnostic-enregistrer-aide = Salva este texto no arquivo que você escolher
reglages-diagnostic-enregistre = Diagnóstico salvo em { $chemin }
