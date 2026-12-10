# IN/OUT : l'entrée de la barre latérale, l'écran, la fenêtre d'ajout et de modification, les réglages. Clés : `in-out-…`.
# "IN/OUT", "IN", "OUT", "SMALL", "MEDIUM" and "LARGE" are written this way in every language.

# Entrée de la barre latérale
in-out-entree-aide = Balance what you learn and what you produce

# Screen band
in-out-periode = Period
in-out-annee = Year
in-out-mois-glissants = { $nombre } months
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Add an IN (what you learn)
in-out-ajouter-out-aide = Add an OUT (what you produce)
in-out-plage-annee = January to December { $annee }
in-out-plage-mois = { $debut } to { $fin } (current month included)

# Figures
in-out-points-in = IN points
in-out-points-out = OUT points
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Balance of the period
in-out-part-in = { $pourcent }% IN
in-out-part-out = { $pourcent }% OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } pt
       *[other] { $nombre } pts
    }

# Charts
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN and % OUT, month by month
in-out-barres-titre = IN points and OUT points, month by month
in-out-courbe-vide = Month without IN or OUT: no point
in-out-barres-vide = Month without IN or OUT: no bar
in-out-bulle = { $mois }: { $valeur }

# List
in-out-liste-titre = The INs and OUTs of the period
in-out-filtre = List filter
in-out-filtre-tous = All
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in }% · { $out }%
in-out-a-un-lien = Has a link to a note
in-out-vide = No IN or OUT in this period.
in-out-vide-rappel = An IN is what you learn; an OUT is what you produce.

# Unreadable files
in-out-illisibles =
    { $nombre ->
        [one] 1 unreadable file
       *[other] { $nombre } unreadable files
    }, left out of the figures:
in-out-illisible = { $chemin }: { $raison }
in-out-raison-title = missing title
in-out-raison-size = missing or invalid size
in-out-raison-month = missing or invalid month
in-out-raison-year = missing or invalid year
in-out-raison-future = future month

# Add and edit window
in-out-titre-ajouter-in = Add an IN
in-out-titre-ajouter-out = Add an OUT
in-out-titre-modifier-in = Edit an IN
in-out-titre-modifier-out = Edit an OUT
in-out-sorte = IN or OUT
in-out-sorte-in = what you learn
in-out-sorte-out = what you produce
in-out-titre-exemple-in = Read…
in-out-titre-exemple-out = Build…, Write…, Release…
in-out-titre-obligatoire = The title is required.
in-out-taille = Size
in-out-exemples-in = SMALL: an article · MEDIUM: part of a book · LARGE: a book
in-out-exemples-out = SMALL: an article · MEDIUM: a feature · LARGE: an application
in-out-mois-aide = The current month or a past one; months to come are not offered.
in-out-lien = Link to a note
in-out-facultatif = (optional)
in-out-aucune-note = No note
in-out-choisir-une-note = Choose a note…
in-out-retirer-le-lien = Remove the link
in-out-texte = Text
in-out-supprime = “{ $titre }” moved to the trash

# Settings
in-out-activer = Turn on IN/OUT
in-out-activer-aide = Adds the IN/OUT screen to this workspace. Turning it off deletes no IN or OUT.
in-out-poids = Weight of { $taille }
in-out-poids-aide = The points of an IN or OUT of this size. Changing it recomputes everything, past included.
in-out-poids-invalide = A whole number from 1 to 100.
