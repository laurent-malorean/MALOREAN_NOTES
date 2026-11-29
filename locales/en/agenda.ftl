# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = View
agenda-vue-grille = Grid
agenda-vue-liste = List
agenda-vue-grille-nommee = Grid view
agenda-vue-liste-nommee = List view
agenda-colonnes = Columns
agenda-colonnes-nombre = { $nombre } columns
agenda-etiquette = Tag
agenda-toutes = All
agenda-archives = Archive
agenda-aucune-archive = No closed-out events.
agenda-rouvrir = Reopen
agenda-rouvrir-nom = Reopen “{ $titre }”
agenda-clos-le = closed out on { $jour }
agenda-evenement-illisible = Unreadable event: { $chemin }
agenda-ajouter-evenement = Add an event in { $mois }

# Bande d'un événement
agenda-bande-clos = Closed out
agenda-bande-clos-le = Closed out on { $jour }
agenda-champs-ville = City
agenda-champs-quand = When
agenda-champs-ou = Where
agenda-champs-fin-avant-debut = The end is before the start.
agenda-champs-fin-annee-suivante = Ends the following year.
agenda-proprietes = Properties

# Champ Pays
agenda-pays = Country
agenda-pays-retirer = Remove the country
agenda-pays-aucun = No country
agenda-pays-liste = Country list

# Sélecteur de période
agenda-periode-titre = Choose a Date
agenda-periode-annee-precedente = Previous year
agenda-periode-annee-suivante = Next year
agenda-periode-sans-annee = No year
agenda-periode-annee-lue = Year: { $annee }
agenda-periode-sans-annee-lue = Year: no year
agenda-periode-annees = Years
agenda-periode-mois = Month
agenda-periode-mois-entier = Whole month
agenda-periode-effacer-fin = Clear the end
agenda-periode-jours-lus = Days: { $mois }
agenda-periode-attente-fin = Choose the last day, or the same day for a single day.
agenda-periode-debut-d-abord = Choose the start day first.

# Messages du sélecteur de période
agenda-date-fin-ramenee = The end was moved back to the start.
agenda-date-jour-retire = This day doesn’t exist in this month: it was removed.
agenda-date-jour-et-fin-retires = This day doesn’t exist in this month: the day and the end were removed.

# Sélecteur de date
agenda-calendrier-titre = Calendar
agenda-calendrier-ouvrir = Open Calendar
agenda-calendrier-effacer = Clear
agenda-calendrier-format = DD/MM/YYYY

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } { $annee }
agenda-date-jour-mois = { $mois } { $jour }
agenda-date-jour-mois-annee = { $mois } { $jour }, { $annee }
agenda-date-jours-mois = { $mois } { $debut } – { $fin }
agenda-date-jours-mois-annee = { $mois } { $debut } – { $fin }, { $annee }
agenda-date-intervalle = { $debut } – { $fin }
