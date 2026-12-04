# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Esta nota también ha cambiado fuera de la aplicación: la otra versión se guarda en “{ $copie }”.
notifications-renommage-manque = Esta nota está guardada, pero su archivo no se pudo renombrar como “{ $nom }” según su título: conserva su nombre actual.
notifications-supprimee = Esta nota se ha eliminado fuera de la aplicación: su texto sigue aquí y se volverá a crear en la próxima modificación.
notifications-confirmation = Confirmación
notifications-clore-suivant = Finalizar y preparar la siguiente
notifications-clore-question = ¿Finalizar “{ $titre }”? Pasa al archivo.
notifications-corbeille-question = { $fiches ->
        [0] ¿Mover “{ $nom }” a la Papelera?
        [one] ¿Mover “{ $nom }” y su ficha a la Papelera?
       *[other] ¿Mover “{ $nom }” y sus { NUMBER($fiches, useGrouping: 0) } fichas a la Papelera?
    }
notifications-retrait-question = ¿Quitar “{ $nom }” de la lista de espacios de trabajo? Sus notas permanecen en su carpeta.
notifications-modele-question = ¿Eliminar la plantilla “{ $nom }” del Mac? Para volver a usarla, habrá que descargarla.

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = El índice de búsqueda no está al día. Las notas están guardadas; la búsqueda puede no encontrar los últimos cambios hasta que se reconstruya el índice.
notifications-avertissement-preferences = No se han podido leer los ajustes: han vuelto a sus valores predeterminados. El archivo anterior se conserva al lado, con “.abime” al final del nombre.
