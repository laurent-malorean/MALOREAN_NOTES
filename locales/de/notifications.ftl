# Notifications : les messages de l'application et les confirmations qui posent une question. Clés : `notifications-…`.
notifications-conflit = Diese Notiz wurde auch außerhalb der App geändert: Die andere Version ist in „{ $copie }“ gesichert.
notifications-renommage-manque = Diese Notiz ist gespeichert, aber ihre Datei konnte nicht nach ihrem Titel in „{ $nom }“ umbenannt werden: Sie behält ihren bisherigen Namen.
notifications-supprimee = Diese Notiz wurde außerhalb der App gelöscht: Der Text bleibt hier und wird bei der nächsten Änderung neu erstellt.
notifications-confirmation = Bestätigung
notifications-clore-suivant = Abschließen und nächste vorbereiten
notifications-clore-question = „{ $titre }“ abschließen? Die Veranstaltung kommt ins Archiv.
notifications-corbeille-question = { $fiches ->
        [0] „{ $nom }“ in den Papierkorb legen?
        [one] „{ $nom }“ und den zugehörigen Datensatz in den Papierkorb legen?
       *[other] „{ $nom }“ und die { NUMBER($fiches, useGrouping: 0) } zugehörigen Datensätze in den Papierkorb legen?
    }
notifications-retrait-question = „{ $nom }“ aus der Liste der Arbeitsbereiche entfernen? Die Notizen bleiben in ihrem Ordner.
notifications-modele-question = Das Modell „{ $nom }“ vom Mac löschen? Um es wieder zu verwenden, muss es erneut geladen werden.

# Les avertissements de l'application, qui restent jusqu'à leur fermeture (fiche 0153)
notifications-avertissement-index = Der Suchindex ist nicht auf dem neuesten Stand. Die Notizen sind gespeichert; die Suche findet die letzten Änderungen eventuell nicht, bis der Index neu aufgebaut wird.
notifications-avertissement-preferences = Die Einstellungen konnten nicht gelesen werden und wurden auf die Standardwerte zurückgesetzt. Die alte Datei bleibt daneben erhalten, mit „.abime“ am Ende des Namens.
