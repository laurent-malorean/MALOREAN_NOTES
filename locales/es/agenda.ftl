# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = Vista
agenda-vue-grille = Cuadrícula
agenda-vue-liste = Lista
agenda-vue-grille-nommee = Vista de cuadrícula
agenda-vue-liste-nommee = Vista de lista
agenda-colonnes = Columnas
agenda-colonnes-nombre = { $nombre } columnas
agenda-etiquette = Etiqueta
agenda-toutes = Todas
agenda-archives = Archivo
agenda-aucune-archive = Ningún evento finalizado.
agenda-rouvrir = Reabrir
agenda-rouvrir-nom = Reabrir “{ $titre }”
agenda-clos-le = finalizado el { $jour }
agenda-evenement-illisible = Evento ilegible: { $chemin }
agenda-ajouter-evenement = Añadir un evento en { $mois }

# Bande d'un événement
agenda-bande-clos = Finalizado
agenda-bande-clos-le = Finalizado el { $jour }
agenda-champs-ville = Ciudad
agenda-champs-quand = Cuándo
agenda-champs-ou = Dónde
agenda-champs-fin-avant-debut = El fin es anterior al inicio.
agenda-champs-fin-annee-suivante = Termina el año siguiente.
agenda-proprietes = Propiedades

# Champ Pays
agenda-pays = País
agenda-pays-retirer = Quitar el país
agenda-pays-aucun = Ningún país
agenda-pays-liste = Lista de países

# Sélecteur de période
agenda-periode-titre = Elegir la fecha
agenda-periode-annee-precedente = Año anterior
agenda-periode-annee-suivante = Año siguiente
agenda-periode-sans-annee = Sin año
agenda-periode-annee-lue = Año: { $annee }
agenda-periode-sans-annee-lue = Año: sin año
agenda-periode-annees = Años
agenda-periode-mois = Mes
agenda-periode-mois-entier = Mes completo
agenda-periode-effacer-fin = Borrar el fin
agenda-periode-jours-lus = Días: { $mois }
agenda-periode-attente-fin = Elige el último día, o el mismo día para un solo día.
agenda-periode-debut-d-abord = Elige primero el día de inicio.

# Messages du sélecteur de période
agenda-date-fin-ramenee = El fin se ha movido al inicio.
agenda-date-jour-retire = Este día no existe en este mes: se ha quitado.
agenda-date-jour-et-fin-retires = Este día no existe en este mes: se han quitado el día y el fin.

# Sélecteur de date
agenda-calendrier-titre = Calendario
agenda-calendrier-ouvrir = Abrir el calendario
agenda-calendrier-effacer = Borrar
agenda-calendrier-format = DD/MM/AAAA

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } de { $annee }
agenda-date-jour-mois = { $jour } de { $mois }
agenda-date-jour-mois-annee = { $jour } de { $mois } de { $annee }
agenda-date-jours-mois = { $debut } al { $fin } de { $mois }
agenda-date-jours-mois-annee = { $debut } al { $fin } de { $mois } de { $annee }
agenda-date-intervalle = { $debut } al { $fin }
