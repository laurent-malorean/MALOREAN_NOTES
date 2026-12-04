# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Cette note a aussi changé hors de l'application : l'autre version est gardée dans « { $copie } ».
notifications-renommage-manque = Cette note est enregistrée, mais son fichier n'a pas pu être renommé « { $nom } » d'après son titre : il garde son nom actuel.
notifications-supprimee = Cette note a été supprimée hors de l'application : son texte reste ici, et elle sera recréée à la prochaine modification.
notifications-confirmation = Confirmation
notifications-clore-suivant = Clore et préparer le suivant
notifications-clore-question = Clore « { $titre } » ? Il passe dans les archives.
notifications-corbeille-question = { $fiches ->
        [0] Placer « { $nom } » dans la corbeille ?
        [one] Placer « { $nom } » et sa fiche dans la corbeille ?
       *[other] Placer « { $nom } » et ses { NUMBER($fiches, useGrouping: 0) } fiches dans la corbeille ?
    }
notifications-retrait-question = Retirer « { $nom } » de la liste des espaces de travail ? Ses notes restent dans leur dossier.
notifications-modele-question = Supprimer le modèle « { $nom } » du Mac ? Pour l'utiliser de nouveau, il faudra le télécharger.

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = L'index de recherche n'est pas à jour. Vos notes sont bien enregistrées ; la recherche peut manquer les dernières modifications tant que l'index n'est pas reconstruit.
notifications-avertissement-preferences = Les réglages n'ont pas pu être lus : ils sont revenus à leurs valeurs par défaut. L'ancien fichier est conservé à côté, avec « .abime » à la fin de son nom.
