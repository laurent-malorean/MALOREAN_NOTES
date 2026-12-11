# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = Nome de pasta inválido: “{ $nom }”
erreurs-nom-de-dossier-illisible = O nome da pasta “{ $chemin }” não pode ser lido
erreurs-emplacement-d-export-invalide = Local de exportação inválido: “{ $emplacement }”
erreurs-empreinte-invalide = Impressão digital de nota inválida: “{ $empreinte }”
erreurs-nom-de-note-invalide = Nome de nota inválido: “{ $nom }”
erreurs-aucun-numero-libre = Nenhum número livre para “{ $nom }”: os números de 2 a { $dernier } estão todos ocupados
erreurs-version-invalide = Versão inválida: “{ $version }”
erreurs-jour-invalide = Dia inválido: “{ $jour }” (esperado: AAAA-MM-DD)
erreurs-emplacement-vide = O local do espaço de trabalho está vazio

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = Nenhum espaço de trabalho está aberto
erreurs-note-introuvable = A nota “{ $chemin }” não existe
erreurs-nom-pris = O nome “{ $chemin }” já está em uso
erreurs-renommage-titre-vide = O título está vazio
erreurs-fiche-renommee-dans-son-ecran = O nome de uma ficha de CRM é alterado na própria tela dela
erreurs-note-illisible = A nota “{ $chemin }” não é um texto legível (UTF-8): ela não é aberta, para não ser danificada
erreurs-dossier-introuvable = A pasta “{ $chemin }” não existe
erreurs-dossier-existe = Já existe uma pasta “{ $chemin }”
erreurs-dossier-dans-lui-meme = A pasta “{ $chemin }” não pode ser movida para dentro dela mesma nem de uma de suas subpastas
erreurs-dossier-fiches-protege = A pasta “{ $chemin }” contém as fichas de um CRM (ou os eventos de uma agenda 12): ela acompanha o seu CRM, que a leva junto quando é renomeado, movido ou enviado para a lixeira
erreurs-dossier-fiches-reserve = A pasta “{ $chemin }” é reservada às fichas do seu CRM (ou aos eventos da sua agenda 12): nenhuma outra nota nem pasta entra nela
erreurs-dossier-deja-rempli-crm = Uma pasta “{ $nom }” já contém notas: escolha outro nome para o CRM
erreurs-dossier-deja-rempli-agenda = Uma pasta “{ $nom }” já contém notas: escolha outro nome para a agenda 12
erreurs-fiche-reste-avec-son-crm = “{ $chemin }” é uma ficha de um CRM (ou um evento de uma agenda 12): ela fica na pasta do seu CRM
erreurs-racine-fixe = O espaço de trabalho em si não pode ser renomeado nem movido
erreurs-racine-pas-a-la-corbeille = O espaço de trabalho em si não pode ser movido para a Lixeira
erreurs-piece-jointe-refusee = “{ $type }” não pode ser anexado a uma nota: apenas imagens (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) e PDFs
erreurs-piece-jointe-trop-grande = O arquivo tem mais de { $limite } MB: não pode ser anexado a uma nota
erreurs-piece-jointe-existe = Já existe um anexo “{ $nom }”
erreurs-piece-jointe-introuvable = O anexo “{ $nom }” não foi encontrado
erreurs-pas-une-piece-jointe = “{ $lien }” não é um anexo da nota
erreurs-piece-jointe-incomplete = O arquivo a anexar não foi recebido por inteiro
erreurs-image-incomplete = A imagem a salvar não foi recebida por inteiro
erreurs-version-disparue = A versão de { $version } não existe mais
erreurs-stockage-indisponible = Armazenamento indisponível: { $raison }
erreurs-index-non-ouvert = Não foi possível abrir o índice de busca deste espaço de trabalho (banco de dados ocupado, permissão negada ou erro de disco). Nada foi apagado e suas notas estão intactas; o espaço de trabalho não está aberto. Tente de novo daqui a pouco, abrindo-o outra vez.

## Espaces de travail
erreurs-espace-nom-vide = O nome do espaço de trabalho está vazio
erreurs-espace-introuvable = Nenhum espaço de trabalho se chama “{ $nom }”
erreurs-espace-nom-pris = Já existe um espaço de trabalho chamado “{ $nom }”
erreurs-espace-dossier-pris = Esta pasta já é o espaço de trabalho “{ $nom }”
erreurs-espace-ouvert-a-garder = O espaço de trabalho “{ $nom }” está aberto: mude para outro antes de removê-lo

## Types de contenu
erreurs-pas-une-carte-mentale = Esta nota não é um mapa mental
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = Este arquivo não é um Canvas
erreurs-canvas-invalide = Este arquivo não é um Canvas válido: { $detail }
erreurs-pas-un-crm = Esta nota não é um CRM
erreurs-entree-pas-un-cahier = Esta nota não é um caderno de pesquisa
erreurs-entree-vide = A entrada está vazia

## CRM
erreurs-fiche-disparue = Esta ficha não existe mais.
erreurs-reference-invalide = “{ $reference }” não é uma referência válida
erreurs-couleur-inconnue = “{ $couleur }” não é uma cor da paleta
erreurs-canal-inconnu = “{ $canal }” não é um canal
erreurs-colonne-inconnue = “{ $colonne }” não é uma coluna deste CRM
erreurs-nom-vide = O nome está vazio.
erreurs-nom-sur-une-ligne = O nome deve caber em uma única linha.
erreurs-nom-de-fiche-pris = Outra ficha já tem este nome.
erreurs-texte-vide = O texto está vazio.
erreurs-texte-sur-une-ligne = O texto deve caber em uma única linha.
erreurs-liste-a-cocher-disparue = Esta checklist não existe mais.
erreurs-element-disparu = Este item não existe mais.
erreurs-commentaire-disparu = Este comentário não existe mais.
erreurs-etape-vide = O nome da etapa está vazio.
erreurs-etape-sur-une-ligne = O nome da etapa deve caber em uma única linha.
erreurs-etape-trop-longue = O nome da etapa pode ter no máximo { $maximum } caracteres.
erreurs-etape-nom-fixe = “{ $todo }”, “{ $done }” e “{ $cancel }” já são colunas.
erreurs-etape-prise = Outra etapa já tem este nome.
erreurs-etape-inconnue = Esta etapa não existe.

## Favoris
erreurs-favoris-aucune-note = Nenhuma nota de Favoritos foi escolhida.
erreurs-favoris-pas-une-note-simple = Somente uma nota simples pode ser a nota de Favoritos.
erreurs-favoris-note-pas-favorite = A nota de Favoritos não pode ser favorita dela mesma.
erreurs-favoris-fiche-sans-etoile = Uma ficha de CRM não tem estrela: somente o CRM inteiro pode ser favorito.
erreurs-favoris-evenement-sans-etoile = Um evento de uma Agenda 12 não tem estrela: somente a Agenda 12 inteira pode ser favorita.

## Agenda 12
erreurs-pas-un-agenda-12 = Esta nota não é uma Agenda 12
erreurs-pas-un-evenement-d-agenda-12 = Esta nota não é um evento de uma Agenda 12
erreurs-mois-inconnu = “{ $mois }” não é um mês: é esperado um número de 1 (janeiro) a 12 (dezembro).
erreurs-pays-inconnu = “{ $pays }” não é um país conhecido: é esperado um código de duas letras (FR, DE, US…).
erreurs-colonnes-inconnues = Colunas “{ $colonnes }”: a grade tem 3, 4 ou 6 colunas.
erreurs-evenement-disparu = Este evento não existe mais.
erreurs-evenement-deja-clos = Este evento já está encerrado.
erreurs-evenement-pas-clos = Este evento não está encerrado.
erreurs-evenement-pas-un-evenement = Este arquivo não é um evento de uma Agenda 12.
erreurs-evenement-sans-titre = Este evento não tem título.
erreurs-evenement-sans-mois = Este evento não tem um mês legível.
erreurs-titre-vide = O título está vazio.
erreurs-titre-sur-une-ligne = O título deve caber em uma única linha.
erreurs-annee-hors-limites = O ano deve estar entre 1 e 9999.
erreurs-jour-inexistant = Este dia não existe neste mês.
erreurs-fin-sans-debut = Um fim exige um dia de início.
erreurs-fin-avant-debut = O fim é anterior ao início.

## IN/OUT
erreurs-in-out-pas-active = O IN/OUT não está ativado neste espaço de trabalho.
erreurs-in-out-mois-futur = Um mês futuro é recusado.
erreurs-in-out-mois-trop-ancien = Um mês anterior a { $annee } é recusado.
erreurs-in-out-mois-invalide = O mês vai de 1 a 12 e o ano é escrito com quatro dígitos.
erreurs-in-out-pas-un-in-ou-out = Esta nota não é nem um IN nem um OUT.
erreurs-in-out-disparu = Este IN ou OUT não existe mais.

## Inbox
erreurs-inbox-pas-activee = A Inbox não está ativada neste espaço de trabalho.
erreurs-inbox-texte-vide = O texto está vazio.
erreurs-inbox-fichier-refuse = “{ $nom }” é recusado: apenas imagens (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), PDFs e arquivos .txt e .md.
erreurs-inbox-pas-un-element = Esta nota não é um item da Inbox.
erreurs-inbox-disparu = Este item não está mais na Inbox.
erreurs-inbox-pas-un-texte = Este item não é um texto.
erreurs-inbox-collage-refuse = Este item não pode ser colado aqui: ele fica na Inbox. Uma imagem ou um PDF é colado em uma nota.

## Aide à l'écriture
erreurs-selection-trop-longue = A seleção tem mais de { $limite } caracteres: escolha um trecho mais curto
erreurs-assistant-refus = O modelo da Apple recusou-se a processar este texto
erreurs-assistant-echec = O assistente de escrita falhou: { $raison }
erreurs-apple-intelligence-materiel = Este Mac não pode usar a Apple Intelligence
erreurs-apple-intelligence-systeme-trop-ancien = A Apple Intelligence exige o macOS 26 ou posterior
erreurs-apple-intelligence-desactive = A Apple Intelligence não está ativada: Ajustes do Sistema, “Apple Intelligence e Siri”
erreurs-apple-intelligence-pas-pret = O modelo da Apple Intelligence ainda não está pronto (ainda baixando?): tente novamente mais tarde
erreurs-assistant-introuvable = O assistente de escrita não foi encontrado: reinstale o aplicativo

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Entrada de voz: exige o macOS 26 ou posterior
erreurs-saisie-vocale-moteur-introuvable = O mecanismo de entrada de voz não foi encontrado: reinstale o aplicativo.
erreurs-saisie-vocale-acces-refuse = A entrada de voz precisa do microfone e do reconhecimento de fala.
erreurs-saisie-vocale-pas-de-micro = Nenhum microfone disponível.
erreurs-saisie-vocale-arretee = A entrada de voz foi interrompida.
erreurs-saisie-vocale-langue-non-prise-en-charge = A entrada de voz não é compatível com este idioma.
erreurs-saisie-vocale-telechargement-de-langue = Não foi possível baixar o modelo do idioma: verifique a conexão e tente novamente.
erreurs-saisie-vocale-deja-en-cours = A entrada de voz já está em andamento.
erreurs-saisie-vocale-langue-verrouillee = Pare a entrada de voz antes de mudar o idioma.
erreurs-raccourci-sans-ctrl-ni-cmd = Esta tecla digita texto: adicione Ctrl ou Cmd (com Option ou Shift, se quiser). Somente uma tecla modificadora (Cmd, Option, Ctrl, Shift) e F1 a F12 funcionam sozinhas.
erreurs-raccourci-sans-touche = Um atalho precisa de uma tecla além das modificadoras: uma letra, um dígito ou F1 a F12. Uma tecla modificadora funciona sozinha, com o seu lado (esquerdo ou direito).
erreurs-raccourci-touche-inconnue = Esta tecla não pode ser usada como atalho: escolha uma tecla modificadora sozinha, F1 a F12, ou Ctrl ou Cmd com uma letra, um dígito ou F1 a F12.
erreurs-raccourci-trop-de-touches = Um atalho tem apenas uma tecla além das modificadoras.
erreurs-raccourci-touche-fn = A tecla Fn não pode ser usada como atalho: o aplicativo não consegue vê-la. Escolha outra tecla.

## Claude Code
erreurs-claude-introuvable = O Claude Code não foi encontrado: instale-o e reabra a coluna Claude Code
erreurs-claude-occupe = O Claude já está respondendo: espere a resposta terminar ou interrompa-a
erreurs-claude-arrete = A resposta do Claude foi interrompida
erreurs-claude-sans-reponse = O Claude Code parou sem responder: { $raison }
erreurs-claude-deconnexion-echouee = Não foi possível sair: tente novamente ou digite “claude auth logout” no Terminal
erreurs-claude-connexion-echouee = Não foi possível entrar: tente novamente ou digite “claude auth login” no Terminal
erreurs-claude-pret = O Claude Code está pronto, conectado à sua assinatura do Claude
erreurs-claude-pas-installe = O Claude Code não está instalado neste Mac: instale-o, digite “claude auth login” no Terminal e reabra a coluna Claude Code
erreurs-claude-pas-connecte = O Claude Code não está conectado à sua assinatura do Claude: clique em “Entrar” ou digite “claude auth login” no Terminal e reabra a coluna Claude Code
erreurs-claude-incompatible = O Claude Code não reconhece { $option }: atualize-o (digite “claude update” no Terminal) e reabra a coluna Claude Code
erreurs-claude-statut-inconnu = O Claude Code não soube dizer se a sessão está iniciada: digite “claude auth status” no Terminal para ver o que está errado
erreurs-codex-introuvable = O Codex não foi encontrado: instale-o e depois reabra a coluna Codex
erreurs-codex-occupe = O Codex já está respondendo: espere o fim da resposta ou interrompa-a
erreurs-codex-arrete = a resposta do Codex foi interrompida
erreurs-codex-sans-reponse = O Codex parou sem responder: { $raison }
erreurs-codex-deconnexion-echouee = não foi possível sair: tente de novo ou digite “codex logout” no Terminal
erreurs-codex-connexion-echouee = não foi possível entrar: tente de novo ou digite “codex login” no Terminal
erreurs-codex-pret = O Codex está pronto, conectado à sua conta do ChatGPT
erreurs-codex-pas-installe = O Codex não está instalado neste Mac: instale o app ChatGPT ou Codex, digite “codex login” no Terminal e depois reabra a coluna Codex
erreurs-codex-pas-connecte = O Codex não está conectado à sua conta do ChatGPT: clique em “Entrar” ou digite “codex login” no Terminal e depois reabra a coluna Codex
erreurs-codex-statut-inconnu = O Codex não soube dizer se a sessão está iniciada: atualize-o ou digite “codex login status” no Terminal para ver o que está errado

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = O Claude Code não está instalado neste Mac: veja a coluna Claude Code e clique em “Atualizar”.
erreurs-serveurs-mcp-claude-deconnecte = O Claude Code não está conectado à sua assinatura do Claude: conecte-o na coluna Claude Code e clique em “Atualizar”.
erreurs-serveurs-mcp-claude-muet = O Claude Code não está respondendo como esperado: veja a coluna Claude Code e clique em “Atualizar”.
erreurs-serveurs-mcp-liste-echec = O Claude Code não devolveu a lista dos seus servidores MCP: { $raison }. Clique em “Atualizar”.
erreurs-serveurs-mcp-codex-absent = O Codex não está instalado neste Mac: veja a coluna Codex e clique em “Atualizar”.
erreurs-serveurs-mcp-codex-deconnecte = O Codex não está conectado à sua conta do ChatGPT: conecte-o na coluna Codex e clique em “Atualizar”.
erreurs-serveurs-mcp-codex-muet = O Codex não está respondendo como esperado: veja a coluna Codex e clique em “Atualizar”.
erreurs-serveurs-mcp-codex-liste-echec = O Codex não devolveu a lista dos seus servidores MCP: { $raison }. Clique em “Atualizar”.
erreurs-conversation-inconnue = A conversa a continuar é desconhecida: inicie uma nova
erreurs-modele-codex-inconnu = Este modelo do Codex é desconhecido: escolha outro
erreurs-nom-de-serveur-invalide = “{ $nom }” não é um nome de servidor MCP
erreurs-branchement-indisponible = Conectar uma IA não está disponível

## Recherche par le sens
erreurs-question-vide = A pergunta está vazia: escreva o que você procura
erreurs-index-indisponible = O índice de significado está indisponível ({ $raison }): reconstrua-o nos Ajustes
erreurs-index-dimensions = Um vetor com { $trouvees } dimensões não vem do modelo “{ $modele }” ({ $attendues } dimensões)
erreurs-modele-absent = O modelo “{ $modele }” não foi baixado: baixe-o nos Ajustes
erreurs-modele-telechargement-echoue = Falha ao baixar o modelo “{ $modele }” ({ $raison }): verifique sua conexão com a Internet e o espaço livre em disco e tente novamente
erreurs-modele-telechargement-interrompu = O download do modelo “{ $modele }” foi interrompido: reinicie-o quando quiser
erreurs-modele-fichier-refuse = O arquivo “{ $fichier }” do modelo “{ $modele }” foi rejeitado (tamanho ou soma de verificação incorretos): reinicie o download
erreurs-modele-suppression-echouee = Falha ao excluir o modelo “{ $modele }” ({ $raison }): verifique as permissões da pasta de modelos
erreurs-modele-calcul-echoue = Falha ao calcular o significado ({ $raison }): exclua o modelo nos Ajustes e baixe-o novamente
erreurs-modele-de-sens-inconnu = Modelo de significado desconhecido: “{ $nom }”; modelos disponíveis: “e5-small”, “e5-large”
erreurs-langue-inconnue = Idioma da interface desconhecido: “{ $nom }”
erreurs-telechargement-deja-en-cours = O download do modelo “{ $modele }” já está em andamento: espere terminar ou cancele-o
erreurs-suppression-pendant-telechargement = O modelo “{ $modele }” está sendo baixado: cancele o download antes de excluí-lo
erreurs-sens-modele-absent = O modelo “{ $modele }” não foi baixado: baixe-o nos Ajustes; enquanto isso, só a busca por palavras responde
erreurs-sens-pas-calcule = O significado das notas ainda não foi calculado com o modelo “{ $modele }”: espere um momento; enquanto isso, só a busca por palavras responde
erreurs-sens-echec = A busca por significado falhou ({ $cause }); enquanto isso, só a busca por palavras responde

## Export, impression, fenêtre, système
erreurs-export-indisponible = A exportação não está disponível
erreurs-export-non-choisi = O local “{ $emplacement }” não foi escolhido na janela de salvamento: nada é gravado
erreurs-presse-papiers-indisponible = A área de transferência não está disponível
erreurs-pdf-echec = Não foi possível gerar o PDF: { $raison }
erreurs-impression-echec = Não foi possível iniciar a impressão: { $raison }
erreurs-menu-echec = Não foi possível montar a barra de menus: { $raison }
erreurs-pas-une-adresse-web = “{ $texte }” não é um endereço da web
erreurs-reglages-macos-pas-ouverts = Os Ajustes do Sistema do macOS não abriram: { $raison }
erreurs-interne = Erro interno: { $raison }
erreurs-journal-technique-indisponible = O registro técnico não está disponível
