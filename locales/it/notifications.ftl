# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Questa nota è cambiata anche fuori dall’app: l’altra versione è conservata in “{ $copie }”.
notifications-renommage-manque = Questa nota è salvata, ma il suo file non ha potuto essere rinominato “{ $nom }” in base al titolo: mantiene il nome attuale.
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

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = L’indice di ricerca non è aggiornato. Le note sono salvate; la ricerca può non trovare le ultime modifiche finché l’indice non viene ricostruito.
notifications-avertissement-preferences = Non è stato possibile leggere le impostazioni: sono tornate ai valori predefiniti. Il vecchio file è conservato accanto, con “.abime” alla fine del nome.
