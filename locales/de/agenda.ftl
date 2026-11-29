# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = Ansicht
agenda-vue-grille = Raster
agenda-vue-liste = Liste
agenda-vue-grille-nommee = Rasteransicht
agenda-vue-liste-nommee = Listenansicht
agenda-colonnes = Spalten
agenda-colonnes-nombre = { $nombre } Spalten
agenda-etiquette = Tag
agenda-toutes = Alle
agenda-archives = Archiv
agenda-aucune-archive = Keine abgeschlossene Veranstaltung.
agenda-rouvrir = Wieder öffnen
agenda-rouvrir-nom = „{ $titre }“ wieder öffnen
agenda-clos-le = abgeschlossen am { $jour }
agenda-evenement-illisible = Veranstaltung nicht lesbar: { $chemin }
agenda-ajouter-evenement = Veranstaltung für { $mois } hinzufügen

# Bande d'un événement
agenda-bande-clos = Abgeschlossen
agenda-bande-clos-le = Abgeschlossen am { $jour }
agenda-champs-ville = Stadt
agenda-champs-quand = Wann
agenda-champs-ou = Wo
agenda-champs-fin-avant-debut = Das Ende liegt vor dem Beginn.
agenda-champs-fin-annee-suivante = Endet im folgenden Jahr.
agenda-proprietes = Eigenschaften

# Champ Pays
agenda-pays = Land
agenda-pays-retirer = Land entfernen
agenda-pays-aucun = Kein Land
agenda-pays-liste = Länderliste

# Sélecteur de période
agenda-periode-titre = Datum wählen
agenda-periode-annee-precedente = Vorheriges Jahr
agenda-periode-annee-suivante = Nächstes Jahr
agenda-periode-sans-annee = Ohne Jahr
agenda-periode-annee-lue = Jahr: { $annee }
agenda-periode-sans-annee-lue = Jahr: ohne Jahr
agenda-periode-annees = Jahre
agenda-periode-mois = Monat
agenda-periode-mois-entier = Ganzer Monat
agenda-periode-effacer-fin = Ende löschen
agenda-periode-jours-lus = Tage: { $mois }
agenda-periode-attente-fin = Wähle den letzten Tag oder denselben Tag für einen einzelnen Tag.
agenda-periode-debut-d-abord = Wähle zuerst den ersten Tag.

# Messages du sélecteur de période
agenda-date-fin-ramenee = Das Ende wurde auf den Beginn zurückgesetzt.
agenda-date-jour-retire = Diesen Tag gibt es in diesem Monat nicht: Er wurde entfernt.
agenda-date-jour-et-fin-retires = Diesen Tag gibt es in diesem Monat nicht: Der Tag und das Ende wurden entfernt.

# Sélecteur de date
agenda-calendrier-titre = Kalender
agenda-calendrier-ouvrir = Kalender öffnen
agenda-calendrier-effacer = Löschen
agenda-calendrier-format = TT.MM.JJJJ

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } { $annee }
agenda-date-jour-mois = { $jour }. { $mois }
agenda-date-jour-mois-annee = { $jour }. { $mois } { $annee }
agenda-date-jours-mois = { $debut }.–{ $fin }. { $mois }
agenda-date-jours-mois-annee = { $debut }.–{ $fin }. { $mois } { $annee }
agenda-date-intervalle = { $debut } – { $fin }
