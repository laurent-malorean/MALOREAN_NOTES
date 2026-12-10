# IN/OUT: a entrada da barra lateral, a tela, a janela de adicionar e editar, os ajustes. Chaves: `in-out-…`.
# “IN/OUT”, “IN”, “OUT”, “SMALL”, “MEDIUM” e “LARGE” são escritos assim em todos os idiomas.

# Entrada da barra lateral
in-out-entree-aide = Equilibrar o que se aprende e o que se produz

# Faixa da tela
in-out-periode = Período
in-out-annee = Ano
in-out-mois-glissants = { $nombre } meses
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Adicionar um IN (o que se aprende)
in-out-ajouter-out-aide = Adicionar um OUT (o que se produz)
in-out-plage-annee = De janeiro a dezembro de { $annee }
in-out-plage-mois = De { $debut } a { $fin } (mês atual incluído)

# Números
in-out-points-in = Pontos IN
in-out-points-out = Pontos OUT
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Equilíbrio do período
in-out-part-in = { $pourcent }% IN
in-out-part-out = { $pourcent }% OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } pt
       *[other] { $nombre } pts
    }

# Gráficos
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN e % OUT, mês a mês
in-out-barres-titre = Pontos IN e pontos OUT, mês a mês
in-out-courbe-vide = Mês sem IN nem OUT: nenhum ponto
in-out-barres-vide = Mês sem IN nem OUT: nenhuma barra
in-out-bulle = { $mois }: { $valeur }

# Lista
in-out-liste-titre = Os IN e os OUT do período
in-out-filtre = Filtro da lista
in-out-filtre-tous = Todos
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in }% · { $out }%
in-out-a-un-lien = Tem um link para uma nota
in-out-vide = Nenhum IN nem OUT neste período.
in-out-vide-rappel = Um IN é o que se aprende; um OUT, o que se produz.

# Arquivos ilegíveis
in-out-illisibles =
    { $nombre ->
        [one] 1 arquivo ilegível
       *[other] { $nombre } arquivos ilegíveis
    }, deixados fora dos números:
in-out-illisible = { $chemin }: { $raison }
in-out-raison-title = título ausente
in-out-raison-size = tamanho ausente ou inválido
in-out-raison-month = mês ausente ou inválido
in-out-raison-year = ano ausente ou inválido
in-out-raison-future = mês futuro

# Janela de adicionar e editar
in-out-titre-ajouter-in = Adicionar um IN
in-out-titre-ajouter-out = Adicionar um OUT
in-out-titre-modifier-in = Editar um IN
in-out-titre-modifier-out = Editar um OUT
in-out-sorte = IN ou OUT
in-out-sorte-in = o que se aprende
in-out-sorte-out = o que se produz
in-out-titre-exemple-in = Ler…
in-out-titre-exemple-out = Realizar…, Escrever…, Lançar…
in-out-titre-obligatoire = O título é obrigatório.
in-out-taille = Tamanho
in-out-exemples-in = SMALL: um artigo · MEDIUM: uma parte de um livro · LARGE: um livro
in-out-exemples-out = SMALL: um artigo · MEDIUM: uma funcionalidade · LARGE: um aplicativo
in-out-mois-aide = O mês atual ou um mês passado; os meses futuros não são oferecidos.
in-out-lien = Link para uma nota
in-out-facultatif = (opcional)
in-out-aucune-note = Nenhuma nota
in-out-choisir-une-note = Escolher uma nota…
in-out-retirer-le-lien = Remover o link
in-out-texte = Texto
in-out-supprime = “{ $titre }” movido para a lixeira

# Ajustes
in-out-activer = Ativar o IN/OUT
in-out-activer-aide = Adiciona a tela IN/OUT a este espaço de trabalho. Desativá-lo não exclui nenhum IN nem OUT.
in-out-poids = Peso de { $taille }
in-out-poids-aide = Os pontos de um IN ou de um OUT deste tamanho. Mudá-lo recalcula tudo, passado incluído.
in-out-poids-invalide = Um número inteiro de 1 a 100.
