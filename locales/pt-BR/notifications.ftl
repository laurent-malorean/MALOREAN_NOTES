# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Esta nota também mudou fora do app: a outra versão foi mantida em “{ $copie }”.
notifications-renommage-manque = Esta nota foi salva, mas seu arquivo não pôde ser renomeado para “{ $nom }” de acordo com o título: ele mantém o nome atual.
notifications-supprimee = Esta nota foi excluída fora do app: o texto continua aqui e ela será recriada na próxima alteração.
notifications-confirmation = Confirmação
notifications-clore-suivant = Encerrar e preparar a próxima
notifications-clore-question = Encerrar “{ $titre }”? Ela vai para o arquivo morto.
notifications-corbeille-question = { $fiches ->
        [0] Mover “{ $nom }” para a Lixeira?
        [one] Mover “{ $nom }” e sua ficha para a Lixeira?
       *[other] Mover “{ $nom }” e suas { NUMBER($fiches, useGrouping: 0) } fichas para a Lixeira?
    }
notifications-retrait-question = Remover “{ $nom }” da lista de espaços de trabalho? As notas continuam na pasta.
notifications-modele-question = Excluir o modelo “{ $nom }” deste Mac? Para usá-lo de novo, será preciso baixá-lo.

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = O índice de busca está desatualizado. As notas estão salvas; a busca pode não achar as últimas alterações até o índice ser reconstruído.
notifications-avertissement-preferences = Não foi possível ler os ajustes: eles voltaram aos valores padrão. O arquivo antigo foi mantido ao lado, com “.abime” no fim do nome.
