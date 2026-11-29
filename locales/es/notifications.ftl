# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Esta nota también ha cambiado fuera de la aplicación: la otra versión se guarda en “{ $copie }”.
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
