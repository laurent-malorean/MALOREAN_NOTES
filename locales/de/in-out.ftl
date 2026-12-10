# IN/OUT: der Eintrag der Seitenleiste, der Bildschirm, das Fenster zum Hinzufügen und Bearbeiten, die Einstellungen. Schlüssel: `in-out-…`.
# „IN/OUT“, „IN“, „OUT“, „SMALL“, „MEDIUM“ und „LARGE“ werden in allen Sprachen so geschrieben.

# Eintrag der Seitenleiste
in-out-entree-aide = Ausgleich zwischen dem, was man lernt, und dem, was man schafft

# Leiste des Bildschirms
in-out-periode = Zeitraum
in-out-annee = Jahr
in-out-mois-glissants = { $nombre } Monate
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Ein IN hinzufügen (was man lernt)
in-out-ajouter-out-aide = Ein OUT hinzufügen (was man schafft)
in-out-plage-annee = Januar bis Dezember { $annee }
in-out-plage-mois = { $debut } bis { $fin } (laufender Monat inbegriffen)

# Zahlen
in-out-points-in = IN-Punkte
in-out-points-out = OUT-Punkte
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Ausgleich des Zeitraums
in-out-part-in = { $pourcent } % IN
in-out-part-out = { $pourcent } % OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } Pkt.
       *[other] { $nombre } Pkt.
    }

# Diagramme
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN und % OUT, Monat für Monat
in-out-barres-titre = IN-Punkte und OUT-Punkte, Monat für Monat
in-out-courbe-vide = Monat ohne IN und OUT: kein Punkt
in-out-barres-vide = Monat ohne IN und OUT: kein Balken
in-out-bulle = { $mois }: { $valeur }

# Liste
in-out-liste-titre = Die IN und OUT des Zeitraums
in-out-filtre = Filter der Liste
in-out-filtre-tous = Alle
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in } % · { $out } %
in-out-a-un-lien = Hat einen Link zu einer Notiz
in-out-vide = Kein IN und kein OUT in diesem Zeitraum.
in-out-vide-rappel = Ein IN ist, was man lernt; ein OUT, was man schafft.

# Unlesbare Dateien
in-out-illisibles =
    { $nombre ->
        [one] 1 unlesbare Datei
       *[other] { $nombre } unlesbare Dateien
    }, bei den Zahlen nicht berücksichtigt:
in-out-illisible = { $chemin }: { $raison }
in-out-raison-title = Titel fehlt
in-out-raison-size = Größe fehlt oder ungültig
in-out-raison-month = Monat fehlt oder ungültig
in-out-raison-year = Jahr fehlt oder ungültig
in-out-raison-future = Monat in der Zukunft

# Fenster zum Hinzufügen und Bearbeiten
in-out-titre-ajouter-in = Ein IN hinzufügen
in-out-titre-ajouter-out = Ein OUT hinzufügen
in-out-titre-modifier-in = Ein IN bearbeiten
in-out-titre-modifier-out = Ein OUT bearbeiten
in-out-sorte = IN oder OUT
in-out-sorte-in = was man lernt
in-out-sorte-out = was man schafft
in-out-titre-exemple-in = Lesen…
in-out-titre-exemple-out = Umsetzen…, Schreiben…, Veröffentlichen…
in-out-titre-obligatoire = Der Titel ist erforderlich.
in-out-taille = Größe
in-out-exemples-in = SMALL: ein Artikel · MEDIUM: ein Teil eines Buches · LARGE: ein Buch
in-out-exemples-out = SMALL: ein Artikel · MEDIUM: eine Funktion · LARGE: eine Anwendung
in-out-mois-aide = Der laufende Monat oder ein vergangener; künftige Monate werden nicht angeboten.
in-out-lien = Link zu einer Notiz
in-out-facultatif = (optional)
in-out-aucune-note = Keine Notiz
in-out-choisir-une-note = Notiz wählen…
in-out-retirer-le-lien = Link entfernen
in-out-texte = Text
in-out-supprime = „{ $titre }“ in den Papierkorb gelegt

# Einstellungen
in-out-activer = IN/OUT einschalten
in-out-activer-aide = Fügt diesem Arbeitsbereich den IN/OUT-Bildschirm hinzu. Ausschalten löscht kein IN und kein OUT.
in-out-poids = Gewicht von { $taille }
in-out-poids-aide = Die Punkte eines IN oder OUT dieser Größe. Eine Änderung berechnet alles neu, auch die Vergangenheit.
in-out-poids-invalide = Eine ganze Zahl von 1 bis 100.
