# Inbox: a entrada da barra lateral e seu contador, a tela, a janela de um texto, a vista ampliada, os ajustes.
# Chaves: `inbox-…`. “Inbox” é escrito assim em todos os idiomas (`commun-type-inbox`).

# Entrada da barra lateral
inbox-entree-aide = Deixar rápido um texto, um endereço web, uma imagem ou um PDF
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 item
       *[other] Inbox, { $nombre } itens
    }

# Tela
inbox-elements =
    { $nombre ->
        [one] 1 item
       *[other] { $nombre } itens
    }
inbox-ecrire = Escrever ou colar: um texto, um endereço web, uma imagem, um PDF…
inbox-ecrire-nom = Escrever na Inbox
inbox-ecrire-aide = Ou arraste aqui imagens, PDFs, arquivos .txt ou .md.
inbox-ajouter-aide = Adicionar o texto à Inbox
inbox-vide = A Inbox está vazia.
inbox-vide-rappel = Escreva ou cole acima um texto, um endereço web, uma imagem ou um PDF, ou arraste arquivos para esta tela.
inbox-semaine = Semana { $numero }
inbox-cette-semaine = esta semana
inbox-aujourd-hui = hoje, { $heure }
inbox-hier = ontem, { $heure }
inbox-moment = { $date }, { $heure }

# Cartão de um item
inbox-sorte-texte = Texto
inbox-sorte-adresse-web = Endereço web
inbox-sorte-image = Imagem
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Prévia indisponível: o site não se deixou ler.
inbox-ouvrir-aide = Abrir (Return)
inbox-supprimer-aide = Excluir (⌫)
inbox-supprime = “{ $nom }” movido para a lixeira

# Recortar e colar
inbox-couper-aide = Recortar (⌘X)
inbox-coupe = Recortado: cole-o em uma nota (⌘V)
inbox-colle = Colado da Inbox.
inbox-colle-reste =
    { $nombre ->
        [0] Colado da Inbox. A Inbox está vazia.
        [one] Colado da Inbox. Resta 1 item.
       *[other] Colado da Inbox. Restam { $nombre } itens.
    }

# Soltar arquivos
inbox-deposer = Soltar na Inbox
inbox-deposer-detail =
    { $nombre ->
        [one] 1 arquivo · imagens, PDFs, arquivos .txt e .md
       *[other] { $nombre } arquivos · imagens, PDFs, arquivos .txt e .md
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] O outro arquivo foi adicionado.
       *[other] Os outros { $nombre } arquivos foram adicionados.
    }

# Itens ilegíveis
inbox-illisibles =
    { $nombre ->
        [one] 1 item ilegível, deixado de lado:
       *[other] { $nombre } itens ilegíveis, deixados de lado:
    }
inbox-raison-kind = tipo ausente ou desconhecido
inbox-raison-added = momento de chegada ausente ou errado
inbox-raison-address = endereço ausente
inbox-raison-file = arquivo ausente ou de outro tipo

# Vista ampliada
inbox-vue-en-grand = { $nom }, ampliado

# Ajustes
inbox-activer = Ativar a Inbox
inbox-activer-aide = Deixe rápido um texto, um endereço web, uma imagem ou um PDF e depois guarde cada item em uma nota recortando e colando. Desativar a Inbox não exclui nenhum item.
inbox-dossier = Pasta
inbox-dossier-aide = na raiz do espaço de trabalho, não modificável
