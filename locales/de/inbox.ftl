# Inbox: der Eintrag der Seitenleiste und sein Zähler, der Bildschirm, das Fenster eines Textes, die große Ansicht, die Einstellungen.
# Schlüssel: `inbox-…`. „Inbox“ wird in allen Sprachen so geschrieben (`commun-type-inbox`).

# Eintrag der Seitenleiste
inbox-entree-aide = Schnell einen Text, eine Webadresse, ein Bild oder ein PDF ablegen
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 Element
       *[other] Inbox, { $nombre } Elemente
    }

# Bildschirm
inbox-elements =
    { $nombre ->
        [one] 1 Element
       *[other] { $nombre } Elemente
    }
inbox-ecrire = Schreiben oder einfügen: ein Text, eine Webadresse, ein Bild, ein PDF…
inbox-ecrire-nom = In die Inbox schreiben
inbox-ecrire-aide = Oder Bilder, PDFs, .txt- oder .md-Dateien hierher ziehen.
inbox-ajouter-aide = Den Text zur Inbox hinzufügen
inbox-vide = Die Inbox ist leer.
inbox-vide-rappel = Schreiben oder fügen Sie oben einen Text, eine Webadresse, ein Bild oder ein PDF ein, oder ziehen Sie Dateien auf diesen Bildschirm.
inbox-semaine = Woche { $numero }
inbox-cette-semaine = diese Woche
inbox-aujourd-hui = heute, { $heure }
inbox-hier = gestern, { $heure }
inbox-moment = { $date }, { $heure }

# Karte eines Elements
inbox-sorte-texte = Text
inbox-sorte-adresse-web = Webadresse
inbox-sorte-image = Bild
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Vorschau nicht verfügbar: Die Website ließ sich nicht lesen.
inbox-ouvrir-aide = Öffnen (Eingabe)
inbox-supprimer-aide = Löschen (⌫)
inbox-supprime = „{ $nom }“ in den Papierkorb gelegt

# Ausschneiden und einfügen
inbox-couper-aide = Ausschneiden (⌘X)
inbox-coupe = Ausgeschnitten: in eine Notiz einfügen (⌘V)
inbox-colle = Aus der Inbox eingefügt.
inbox-colle-reste =
    { $nombre ->
        [0] Aus der Inbox eingefügt. Die Inbox ist leer.
        [one] Aus der Inbox eingefügt. Noch 1 Element.
       *[other] Aus der Inbox eingefügt. Noch { $nombre } Elemente.
    }

# Dateien ablegen
inbox-deposer = In der Inbox ablegen
inbox-deposer-detail =
    { $nombre ->
        [one] 1 Datei · Bilder, PDFs, .txt- und .md-Dateien
       *[other] { $nombre } Dateien · Bilder, PDFs, .txt- und .md-Dateien
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] Die andere Datei wurde hinzugefügt.
       *[other] Die { $nombre } anderen Dateien wurden hinzugefügt.
    }

# Unlesbare Elemente
inbox-illisibles =
    { $nombre ->
        [one] 1 unlesbares Element, beiseitegelassen:
       *[other] { $nombre } unlesbare Elemente, beiseitegelassen:
    }
inbox-raison-kind = Art fehlt oder ist unbekannt
inbox-raison-added = Zeitpunkt des Hinzufügens fehlt oder ist falsch
inbox-raison-address = Adresse fehlt
inbox-raison-file = Datei fehlt oder ist von anderer Art

# Große Ansicht
inbox-vue-en-grand = { $nom }, groß

# Einstellungen
inbox-activer = Inbox aktivieren
inbox-activer-aide = Legen Sie schnell einen Text, eine Webadresse, ein Bild oder ein PDF ab und ordnen Sie dann jedes Element durch Ausschneiden und Einfügen in eine Notiz ein. Das Deaktivieren der Inbox löscht kein Element.
inbox-dossier = Ordner
inbox-dossier-aide = im Stammverzeichnis des Arbeitsbereichs, nicht änderbar
