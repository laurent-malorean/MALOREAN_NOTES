# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Questa nota è cambiata anche fuori dall’app: l’altra versione è conservata in “{ $copie }”.
notifications-supprimee = Questa nota è stata eliminata fuori dall’app: il suo testo resta qui e verrà ricreata alla prossima modifica.
notifications-confirmation = Conferma
notifications-clore-suivant = Concludi e prepara il successivo
notifications-clore-question = Concludere “{ $titre }”? Passa nell’archivio.
notifications-corbeille-question = { $fiches ->
        [0] Spostare “{ $nom }” nel Cestino?
        [one] Spostare “{ $nom }” e il suo record nel Cestino?
       *[other] Spostare “{ $nom }” e i suoi { NUMBER($fiches, useGrouping: 0) } record nel Cestino?
    }
notifications-retrait-question = Rimuovere “{ $nom }” dall’elenco degli spazi di lavoro? Le sue note restano nella loro cartella.
notifications-modele-question = Eliminare il modello “{ $nom }” dal Mac? Per usarlo di nuovo, dovrai scaricarlo.
