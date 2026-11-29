# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = Vista
agenda-vue-grille = Griglia
agenda-vue-liste = Elenco
agenda-vue-grille-nommee = Vista a griglia
agenda-vue-liste-nommee = Vista a elenco
agenda-colonnes = Colonne
agenda-colonnes-nombre = { $nombre } colonne
agenda-etiquette = Etichetta
agenda-toutes = Tutte
agenda-archives = Archivio
agenda-aucune-archive = Nessun evento concluso.
agenda-rouvrir = Riapri
agenda-rouvrir-nom = Riapri “{ $titre }”
agenda-clos-le = concluso il { $jour }
agenda-evenement-illisible = Evento illeggibile: { $chemin }
agenda-ajouter-evenement = Aggiungi un evento a { $mois }

# Bande d'un événement
agenda-bande-clos = Concluso
agenda-bande-clos-le = Concluso il { $jour }
agenda-champs-ville = Città
agenda-champs-quand = Quando
agenda-champs-ou = Dove
agenda-champs-fin-avant-debut = La fine è precedente all’inizio.
agenda-champs-fin-annee-suivante = Termina l’anno successivo.
agenda-proprietes = Proprietà

# Champ Pays
agenda-pays = Paese
agenda-pays-retirer = Rimuovi il paese
agenda-pays-aucun = Nessun paese
agenda-pays-liste = Elenco dei paesi

# Sélecteur de période
agenda-periode-titre = Scegli la data
agenda-periode-annee-precedente = Anno precedente
agenda-periode-annee-suivante = Anno successivo
agenda-periode-sans-annee = Senza anno
agenda-periode-annee-lue = Anno: { $annee }
agenda-periode-sans-annee-lue = Anno: senza anno
agenda-periode-annees = Anni
agenda-periode-mois = Mese
agenda-periode-mois-entier = Mese intero
agenda-periode-effacer-fin = Cancella la fine
agenda-periode-jours-lus = Giorni: { $mois }
agenda-periode-attente-fin = Scegli l’ultimo giorno, oppure lo stesso giorno per un solo giorno.
agenda-periode-debut-d-abord = Scegli prima il giorno di inizio.

# Messages du sélecteur de période
agenda-date-fin-ramenee = La fine è stata riportata all’inizio.
agenda-date-jour-retire = Questo giorno non esiste in questo mese: è stato rimosso.
agenda-date-jour-et-fin-retires = Questo giorno non esiste in questo mese: il giorno e la fine sono stati rimossi.

# Sélecteur de date
agenda-calendrier-titre = Calendario
agenda-calendrier-ouvrir = Apri il calendario
agenda-calendrier-effacer = Cancella
agenda-calendrier-format = GG/MM/AAAA

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } { $annee }
agenda-date-jour-mois = { $jour } { $mois }
agenda-date-jour-mois-annee = { $jour } { $mois } { $annee }
agenda-date-jours-mois = { $debut } – { $fin } { $mois }
agenda-date-jours-mois-annee = { $debut } – { $fin } { $mois } { $annee }
agenda-date-intervalle = { $debut } – { $fin }
