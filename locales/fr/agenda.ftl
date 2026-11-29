# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = Vue
agenda-vue-grille = Grille
agenda-vue-liste = Liste
agenda-vue-grille-nommee = Vue grille
agenda-vue-liste-nommee = Vue liste
agenda-colonnes = Colonnes
agenda-colonnes-nombre = { $nombre } colonnes
agenda-etiquette = Étiquette
agenda-toutes = Toutes
agenda-archives = Archives
agenda-aucune-archive = Aucun événement clos.
agenda-rouvrir = Rouvrir
agenda-rouvrir-nom = Rouvrir « { $titre } »
agenda-clos-le = clos le { $jour }
agenda-evenement-illisible = Événement illisible : { $chemin }
agenda-ajouter-evenement = Ajouter un événement en { $mois }

# Bande d'un événement
agenda-bande-clore = Clore
agenda-bande-clos = Clos
agenda-bande-clos-le = Clos le { $jour }
agenda-bande-corbeille = Placer dans la corbeille
agenda-champs-titre = Titre
agenda-champs-date = Date
agenda-champs-ville = Ville
agenda-champs-quand = Quand
agenda-champs-ou = Où
agenda-champs-fin-avant-debut = La fin est avant le début.
agenda-champs-fin-annee-suivante = Fin l'année suivante.
agenda-proprietes = Propriétés

# Champ Pays
agenda-pays = Pays
agenda-pays-retirer = Retirer le pays
agenda-pays-aucun = Aucun pays
agenda-pays-liste = Liste des pays

# Sélecteur de période
agenda-periode-titre = Choisir la date
agenda-periode-annee-precedente = Année précédente
agenda-periode-annee-suivante = Année suivante
agenda-periode-sans-annee = Sans année
agenda-periode-annee-lue = Année : { $annee }
agenda-periode-sans-annee-lue = Année : sans année
agenda-periode-annees = Années
agenda-periode-mois = Mois
agenda-periode-mois-precedent = Mois précédent
agenda-periode-mois-suivant = Mois suivant
agenda-periode-mois-entier = Mois entier
agenda-periode-effacer-fin = Effacer la fin
agenda-periode-jours-lus = Jours : { $mois }
agenda-periode-attente-fin = Choisissez le dernier jour, ou le même jour pour un seul jour.
agenda-periode-debut-d-abord = Choisissez d'abord le jour de début.

# Messages du sélecteur de période
agenda-date-fin-ramenee = La fin a été ramenée au début.
agenda-date-jour-retire = Ce jour n'existe pas dans ce mois : il a été retiré.
agenda-date-jour-et-fin-retires = Ce jour n'existe pas dans ce mois : le jour et la fin ont été retirés.

# Sélecteur de date
agenda-calendrier-titre = Calendrier
agenda-calendrier-ouvrir = Ouvrir le calendrier
agenda-calendrier-mois-precedent = Mois précédent
agenda-calendrier-mois-suivant = Mois suivant
agenda-calendrier-effacer = Effacer
agenda-calendrier-aujourdhui = Aujourd'hui
agenda-calendrier-format = JJ/MM/AAAA

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } { $annee }
agenda-date-jour-mois = { $jour } { $mois }
agenda-date-jour-mois-annee = { $jour } { $mois } { $annee }
agenda-date-jours-mois = { $debut } – { $fin } { $mois }
agenda-date-jours-mois-annee = { $debut } – { $fin } { $mois } { $annee }
agenda-date-intervalle = { $debut } – { $fin }
