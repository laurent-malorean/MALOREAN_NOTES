# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = This note also changed outside the app: the other version is kept in “{ $copie }”.
notifications-renommage-manque = This note is saved, but its file could not be renamed “{ $nom }” after its title: it keeps its current name.
notifications-supprimee = This note was deleted outside the app: its text stays here, and it will be recreated on the next change.
notifications-confirmation = Confirmation
notifications-clore-suivant = Close Out and Prepare the Next One
notifications-clore-question = Close out “{ $titre }”? It moves to the archive.
notifications-corbeille-question = { $fiches ->
        [0] Move “{ $nom }” to Trash?
        [one] Move “{ $nom }” and its record to Trash?
       *[other] Move “{ $nom }” and its { NUMBER($fiches, useGrouping: 0) } records to Trash?
    }
notifications-retrait-question = Remove “{ $nom }” from the workspace list? Its notes stay in their folder.
notifications-modele-question = Delete the template “{ $nom }” from this Mac? To use it again, you will need to download it.

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = The search index is out of date. Your notes are safely saved; search may miss the latest changes until the index is rebuilt.
notifications-avertissement-preferences = The settings couldn’t be read: they went back to their default values. The old file is kept alongside, with “.abime” at the end of its name.
