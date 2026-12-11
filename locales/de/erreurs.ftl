# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = Ungültiger Ordnername: „{ $nom }“
erreurs-nom-de-dossier-illisible = Der Name des Ordners „{ $chemin }“ ist nicht lesbar
erreurs-emplacement-d-export-invalide = Ungültiger Exportort: „{ $emplacement }“
erreurs-empreinte-invalide = Ungültiger Fingerabdruck der Notiz: „{ $empreinte }“
erreurs-nom-de-note-invalide = Ungültiger Notizname: „{ $nom }“
erreurs-aucun-numero-libre = Keine freie Nummer für „{ $nom }“: die Nummern 2 bis { $dernier } sind alle vergeben
erreurs-version-invalide = Ungültige Version: „{ $version }“
erreurs-jour-invalide = Ungültiger Tag: „{ $jour }“ (erwartet: JJJJ-MM-TT)
erreurs-emplacement-vide = Der Ort des Arbeitsbereichs ist leer

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = Es ist kein Arbeitsbereich geöffnet
erreurs-note-introuvable = Die Notiz „{ $chemin }“ existiert nicht
erreurs-nom-pris = Der Name „{ $chemin }“ ist bereits vergeben
erreurs-renommage-titre-vide = Der Titel ist leer
erreurs-fiche-renommee-dans-son-ecran = Der Name eines CRM-Datensatzes wird in dessen Ansicht geändert
erreurs-note-illisible = Die Notiz „{ $chemin }“ ist kein lesbarer Text (UTF-8): Sie wird nicht geöffnet, um sie nicht zu beschädigen
erreurs-dossier-introuvable = Der Ordner „{ $chemin }“ existiert nicht
erreurs-dossier-existe = Ein Ordner „{ $chemin }“ existiert bereits
erreurs-dossier-dans-lui-meme = Der Ordner „{ $chemin }“ kann weder in sich selbst noch in einen seiner Unterordner verschoben werden
erreurs-dossier-fiches-protege = Der Ordner „{ $chemin }“ enthält die Datensätze eines CRM (oder die Ereignisse eines Agenda 12): Er folgt seinem CRM, das ihn mitnimmt, wenn es umbenannt, verschoben oder in den Papierkorb gelegt wird
erreurs-dossier-fiches-reserve = Der Ordner „{ $chemin }“ ist den Datensätzen seines CRM (oder den Ereignissen seines Agenda 12) vorbehalten: Keine andere Notiz und kein Ordner kommt hinein
erreurs-dossier-deja-rempli-crm = Ein Ordner „{ $nom }“ enthält bereits Notizen: Wähle einen anderen Namen für das CRM
erreurs-dossier-deja-rempli-agenda = Ein Ordner „{ $nom }“ enthält bereits Notizen: Wähle einen anderen Namen für den Agenda 12
erreurs-fiche-reste-avec-son-crm = „{ $chemin }“ ist ein Datensatz eines CRM (oder ein Ereignis eines Agenda 12): Er bleibt im Ordner seines CRM
erreurs-racine-fixe = Der Arbeitsbereich selbst kann weder umbenannt noch verschoben werden
erreurs-racine-pas-a-la-corbeille = Der Arbeitsbereich selbst kann nicht in den Papierkorb gelegt werden
erreurs-piece-jointe-refusee = „{ $type }“ kann nicht an eine Notiz angehängt werden: nur Bilder (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) und PDFs
erreurs-piece-jointe-trop-grande = Die Datei ist größer als { $limite } MB: Sie kann nicht an eine Notiz angehängt werden
erreurs-piece-jointe-existe = Ein Anhang „{ $nom }“ existiert bereits
erreurs-piece-jointe-introuvable = Der Anhang „{ $nom }“ wurde nicht gefunden
erreurs-pas-une-piece-jointe = „{ $lien }“ ist kein Anhang der Notiz
erreurs-piece-jointe-incomplete = Die anzuhängende Datei wurde nicht vollständig empfangen
erreurs-image-incomplete = Das zu sichernde Bild wurde nicht vollständig empfangen
erreurs-version-disparue = Die Version vom { $version } existiert nicht mehr
erreurs-stockage-indisponible = Speicher nicht verfügbar: { $raison }
erreurs-index-non-ouvert = Der Suchindex dieses Arbeitsbereichs konnte nicht geöffnet werden (Datenbank belegt, Zugriff verweigert oder Datenträgerfehler). Es wurde nichts gelöscht und deine Notizen sind unverändert; der Arbeitsbereich ist nicht geöffnet. Versuche es in einem Moment erneut, indem du ihn noch einmal öffnest.

## Espaces de travail
erreurs-espace-nom-vide = Der Name des Arbeitsbereichs ist leer
erreurs-espace-introuvable = Kein Arbeitsbereich heißt „{ $nom }“
erreurs-espace-nom-pris = Ein Arbeitsbereich heißt bereits „{ $nom }“
erreurs-espace-dossier-pris = Dieser Ordner ist bereits der Arbeitsbereich „{ $nom }“
erreurs-espace-ouvert-a-garder = Der Arbeitsbereich „{ $nom }“ ist geöffnet: Wechsle zu einem anderen, bevor du ihn entfernst

## Types de contenu
erreurs-pas-une-carte-mentale = Diese Notiz ist keine Mindmap
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = Diese Datei ist kein Canvas
erreurs-canvas-invalide = Diese Datei ist kein gültiges Canvas: { $detail }
erreurs-pas-un-crm = Diese Notiz ist kein CRM
erreurs-entree-pas-un-cahier = Diese Notiz ist kein Forschungsheft
erreurs-entree-vide = Der Eintrag ist leer

## CRM
erreurs-fiche-disparue = Dieser Datensatz existiert nicht mehr.
erreurs-reference-invalide = „{ $reference }“ ist kein gültiger Verweis
erreurs-couleur-inconnue = „{ $couleur }“ ist keine Farbe der Palette
erreurs-canal-inconnu = „{ $canal }“ ist kein Kanal
erreurs-colonne-inconnue = „{ $colonne }“ ist keine Spalte dieses CRM
erreurs-nom-vide = Der Name ist leer.
erreurs-nom-sur-une-ligne = Der Name muss in eine einzige Zeile passen.
erreurs-nom-de-fiche-pris = Ein anderer Datensatz trägt bereits diesen Namen.
erreurs-texte-vide = Der Text ist leer.
erreurs-texte-sur-une-ligne = Der Text muss in eine einzige Zeile passen.
erreurs-liste-a-cocher-disparue = Diese Checkliste existiert nicht mehr.
erreurs-element-disparu = Dieses Element existiert nicht mehr.
erreurs-commentaire-disparu = Dieser Kommentar existiert nicht mehr.
erreurs-etape-vide = Der Name der Phase ist leer.
erreurs-etape-sur-une-ligne = Der Name der Phase muss in eine einzige Zeile passen.
erreurs-etape-trop-longue = Der Name der Phase darf höchstens { $maximum } Zeichen lang sein.
erreurs-etape-nom-fixe = „{ $todo }“, „{ $done }“ und „{ $cancel }“ sind bereits Spalten.
erreurs-etape-prise = Eine andere Phase trägt bereits diesen Namen.
erreurs-etape-inconnue = Diese Phase existiert nicht.

## Favoris
erreurs-favoris-aucune-note = Es ist keine Notiz der Favoriten gewählt.
erreurs-favoris-pas-une-note-simple = Nur eine einfache Notiz kann die Notiz der Favoriten sein.
erreurs-favoris-note-pas-favorite = Die Notiz der Favoriten kann sich nicht selbst zum Favoriten machen.
erreurs-favoris-fiche-sans-etoile = Ein CRM-Datensatz hat keinen Stern: Nur das ganze CRM kann zum Favoriten werden.
erreurs-favoris-evenement-sans-etoile = Eine Veranstaltung einer Agenda 12 hat keinen Stern: Nur die ganze Agenda 12 kann zum Favoriten werden.

## Agenda 12
erreurs-pas-un-agenda-12 = Diese Notiz ist keine Agenda 12
erreurs-pas-un-evenement-d-agenda-12 = Diese Notiz ist keine Veranstaltung einer Agenda 12
erreurs-mois-inconnu = „{ $mois }“ ist kein Monat: Erwartet wird eine Zahl von 1 (Januar) bis 12 (Dezember).
erreurs-pays-inconnu = „{ $pays }“ ist kein bekanntes Land: Erwartet wird ein Code aus zwei Buchstaben (FR, DE, US…).
erreurs-colonnes-inconnues = „{ $colonnes }“ Spalten: Das Raster hat 3, 4 oder 6 Spalten.
erreurs-evenement-disparu = Diese Veranstaltung existiert nicht mehr.
erreurs-evenement-deja-clos = Diese Veranstaltung ist bereits abgeschlossen.
erreurs-evenement-pas-clos = Diese Veranstaltung ist nicht abgeschlossen.
erreurs-evenement-pas-un-evenement = Diese Datei ist keine Veranstaltung einer Agenda 12.
erreurs-evenement-sans-titre = Diese Veranstaltung hat keinen Titel.
erreurs-evenement-sans-mois = Diese Veranstaltung hat keinen lesbaren Monat.
erreurs-titre-vide = Der Titel ist leer.
erreurs-titre-sur-une-ligne = Der Titel muss in eine einzige Zeile passen.
erreurs-annee-hors-limites = Das Jahr muss zwischen 1 und 9999 liegen.
erreurs-jour-inexistant = Diesen Tag gibt es in diesem Monat nicht.
erreurs-fin-sans-debut = Für ein Ende ist ein erster Tag nötig.
erreurs-fin-avant-debut = Das Ende liegt vor dem Beginn.

## IN/OUT
erreurs-in-out-pas-active = IN/OUT ist in diesem Arbeitsbereich nicht aktiviert.
erreurs-in-out-mois-futur = Ein zukünftiger Monat wird abgelehnt.
erreurs-in-out-mois-trop-ancien = Ein Monat vor { $annee } wird abgelehnt.
erreurs-in-out-mois-invalide = Der Monat geht von 1 bis 12 und das Jahr wird mit vier Ziffern geschrieben.
erreurs-in-out-pas-un-in-ou-out = Diese Notiz ist weder ein IN noch ein OUT.
erreurs-in-out-disparu = Dieses IN oder OUT existiert nicht mehr.

## Inbox
erreurs-inbox-pas-activee = Die Inbox ist in diesem Arbeitsbereich nicht aktiviert.
erreurs-inbox-texte-vide = Der Text ist leer.
erreurs-inbox-fichier-refuse = „{ $nom }“ wird abgelehnt: nur Bilder (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), PDFs sowie .txt- und .md-Dateien.
erreurs-inbox-pas-un-element = Diese Notiz ist kein Element der Inbox.
erreurs-inbox-disparu = Dieses Element ist nicht mehr in der Inbox.
erreurs-inbox-pas-un-texte = Dieses Element ist kein Text.
erreurs-inbox-collage-refuse = Dieses Element lässt sich hier nicht einfügen: Es bleibt in der Inbox. Ein Bild oder ein PDF wird in eine Notiz eingefügt.

## Aide à l'écriture
erreurs-selection-trop-longue = Die Auswahl ist länger als { $limite } Zeichen: Wähle eine kürzere Passage
erreurs-assistant-refus = Das Modell von Apple hat sich geweigert, diesen Text zu verarbeiten
erreurs-assistant-echec = Der Schreibassistent ist fehlgeschlagen: { $raison }
erreurs-apple-intelligence-materiel = Dieser Mac kann Apple Intelligence nicht verwenden
erreurs-apple-intelligence-systeme-trop-ancien = Apple Intelligence erfordert macOS 26 oder neuer
erreurs-apple-intelligence-desactive = Apple Intelligence ist nicht aktiviert: Systemeinstellungen, „Apple Intelligence & Siri“
erreurs-apple-intelligence-pas-pret = Das Modell von Apple Intelligence ist noch nicht bereit (Download läuft?): Versuche es später erneut
erreurs-assistant-introuvable = Der Schreibassistent wurde nicht gefunden: Installiere die App neu

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Spracheingabe: mindestens macOS 26
erreurs-saisie-vocale-moteur-introuvable = Die Engine der Spracheingabe wurde nicht gefunden: Installiere die App neu.
erreurs-saisie-vocale-acces-refuse = Die Spracheingabe braucht das Mikrofon und die Spracherkennung.
erreurs-saisie-vocale-pas-de-micro = Kein Mikrofon verfügbar.
erreurs-saisie-vocale-arretee = Die Spracheingabe wurde beendet.
erreurs-saisie-vocale-langue-non-prise-en-charge = Diese Sprache wird von der Spracheingabe nicht unterstützt.
erreurs-saisie-vocale-telechargement-de-langue = Das Modell der Sprache konnte nicht heruntergeladen werden: Prüfe die Verbindung und versuche es erneut.
erreurs-saisie-vocale-deja-en-cours = Die Spracheingabe läuft bereits.
erreurs-saisie-vocale-langue-verrouillee = Beende die Spracheingabe, bevor du die Sprache wechselst.
erreurs-raccourci-sans-ctrl-ni-cmd = Diese Taste schreibt Text: Füge Ctrl oder Cmd hinzu (auf Wunsch mit Wahltaste oder Umschalt). Nur eine Sondertaste (Cmd, Wahltaste, Ctrl, Umschalt) und F1 bis F12 funktionieren allein.
erreurs-raccourci-sans-touche = Ein Kurzbefehl braucht zusätzlich zu den Sondertasten eine Taste: einen Buchstaben, eine Ziffer oder F1 bis F12. Eine Sondertaste funktioniert allein, mit ihrer Seite (links oder rechts).
erreurs-raccourci-touche-inconnue = Diese Taste kann nicht als Kurzbefehl dienen: Wähle eine einzelne Sondertaste, F1 bis F12 oder Ctrl oder Cmd mit einem Buchstaben, einer Ziffer oder F1 bis F12.
erreurs-raccourci-trop-de-touches = Ein Kurzbefehl hat zusätzlich zu den Sondertasten nur eine Taste.
erreurs-raccourci-touche-fn = Die Fn-Taste kann nicht als Kurzbefehl dienen: Die App sieht sie nicht. Wähle eine andere Taste.

## Claude Code
erreurs-claude-introuvable = Claude Code wurde nicht gefunden: Installiere es und öffne dann die Claude-Code-Spalte erneut
erreurs-claude-occupe = Claude antwortet bereits: Warte, bis die Antwort fertig ist, oder stoppe sie
erreurs-claude-arrete = Die Antwort von Claude wurde gestoppt
erreurs-claude-sans-reponse = Claude Code wurde ohne Antwort beendet: { $raison }
erreurs-claude-deconnexion-echouee = Die Abmeldung ist fehlgeschlagen: Versuche es erneut oder gib „claude auth logout“ im Terminal ein
erreurs-claude-connexion-echouee = Die Anmeldung ist fehlgeschlagen: Versuche es erneut oder gib „claude auth login“ im Terminal ein
erreurs-claude-pret = Claude Code ist bereit und bei deinem Claude-Abo angemeldet
erreurs-claude-pas-installe = Claude Code ist auf diesem Mac nicht installiert: Installiere es, gib „claude auth login“ im Terminal ein und öffne dann die Claude-Code-Spalte erneut
erreurs-claude-pas-connecte = Claude Code ist nicht bei deinem Claude-Abo angemeldet: Klicke auf „Anmelden“ oder gib „claude auth login“ im Terminal ein und öffne dann die Claude-Code-Spalte erneut
erreurs-claude-incompatible = Claude Code kennt { $option } nicht: Aktualisiere es (gib „claude update“ im Terminal ein) und öffne dann die Claude-Code-Spalte erneut
erreurs-claude-statut-inconnu = Claude Code konnte nicht sagen, ob es angemeldet ist: Gib „claude auth status“ im Terminal ein, um zu sehen, was nicht stimmt
erreurs-codex-introuvable = Codex wurde nicht gefunden: Installiere es und öffne dann die Codex-Spalte erneut
erreurs-codex-occupe = Codex antwortet bereits: Warte das Ende seiner Antwort ab oder stoppe sie
erreurs-codex-arrete = die Antwort von Codex wurde gestoppt
erreurs-codex-sans-reponse = Codex hat ohne Antwort aufgehört: { $raison }
erreurs-codex-deconnexion-echouee = die Abmeldung hat nicht geklappt: Versuche es erneut oder gib „codex logout“ im Terminal ein
erreurs-codex-connexion-echouee = die Anmeldung hat nicht geklappt: Versuche es erneut oder gib „codex login“ im Terminal ein
erreurs-codex-pret = Codex ist bereit und mit deinem ChatGPT-Konto angemeldet
erreurs-codex-pas-installe = Codex ist auf diesem Mac nicht installiert: Installiere die ChatGPT- oder Codex-App, gib „codex login“ im Terminal ein und öffne dann die Codex-Spalte erneut
erreurs-codex-pas-connecte = Codex ist nicht mit deinem ChatGPT-Konto angemeldet: Klicke auf „Anmelden“ oder gib „codex login“ im Terminal ein und öffne dann die Codex-Spalte erneut
erreurs-codex-statut-inconnu = Codex konnte nicht sagen, ob es angemeldet ist: Aktualisiere es oder gib „codex login status“ im Terminal ein, um zu sehen, was nicht stimmt

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = Claude Code ist auf diesem Mac nicht installiert: Sieh in der Claude-Code-Spalte nach und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-claude-deconnecte = Claude Code ist nicht bei deinem Claude-Abo angemeldet: Melde es in der Claude-Code-Spalte an und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-claude-muet = Claude Code antwortet nicht wie erwartet: Sieh in der Claude-Code-Spalte nach und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-liste-echec = Claude Code hat die Liste seiner MCP-Server nicht geliefert: { $raison }. Klicke auf „Aktualisieren“.
erreurs-serveurs-mcp-codex-absent = Codex ist auf diesem Mac nicht installiert: Sieh in der Codex-Spalte nach und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-codex-deconnecte = Codex ist nicht mit deinem ChatGPT-Konto angemeldet: Melde es in der Codex-Spalte an und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-codex-muet = Codex antwortet nicht wie erwartet: Sieh in der Codex-Spalte nach und klicke dann auf „Aktualisieren“.
erreurs-serveurs-mcp-codex-liste-echec = Codex hat die Liste seiner MCP-Server nicht geliefert: { $raison }. Klicke auf „Aktualisieren“.
erreurs-conversation-inconnue = Die fortzusetzende Unterhaltung ist unbekannt: Beginne eine neue
erreurs-modele-codex-inconnu = Dieses Codex-Modell ist unbekannt: Wähle ein anderes
erreurs-nom-de-serveur-invalide = „{ $nom }“ ist kein MCP-Servername
erreurs-branchement-indisponible = KI verbinden ist nicht verfügbar

## Recherche par le sens
erreurs-question-vide = Die Frage ist leer: Schreibe, was du suchst
erreurs-index-indisponible = Der Bedeutungsindex ist nicht verfügbar ({ $raison }): Baue ihn in den Einstellungen neu auf
erreurs-index-dimensions = Ein Vektor mit { $trouvees } Dimensionen stammt nicht vom Modell „{ $modele }“ ({ $attendues } Dimensionen)
erreurs-modele-absent = Das Modell „{ $modele }“ ist nicht heruntergeladen: Lade es in den Einstellungen herunter
erreurs-modele-telechargement-echoue = Der Download des Modells „{ $modele }“ ist fehlgeschlagen ({ $raison }): Prüfe die Internetverbindung und den freien Speicherplatz und versuche es erneut
erreurs-modele-telechargement-interrompu = Der Download des Modells „{ $modele }“ wurde unterbrochen: Starte ihn wieder, wann du willst
erreurs-modele-fichier-refuse = Die Datei „{ $fichier }“ des Modells „{ $modele }“ wurde abgelehnt (falsche Größe oder Prüfsumme): Starte den Download neu
erreurs-modele-suppression-echouee = Das Löschen des Modells „{ $modele }“ ist fehlgeschlagen ({ $raison }): Prüfe die Rechte für den Ordner der Modelle
erreurs-modele-calcul-echoue = Die Berechnung der Bedeutung ist fehlgeschlagen ({ $raison }): Lösche das Modell in den Einstellungen und lade es erneut herunter
erreurs-modele-de-sens-inconnu = Unbekanntes Bedeutungsmodell: „{ $nom }“; vorhanden sind: „e5-small“, „e5-large“
erreurs-langue-inconnue = Unbekannte Sprache der Oberfläche: „{ $nom }“
erreurs-telechargement-deja-en-cours = Der Download des Modells „{ $modele }“ läuft bereits: Warte, bis er beendet ist, oder brich ihn ab
erreurs-suppression-pendant-telechargement = Das Modell „{ $modele }“ wird gerade heruntergeladen: Brich den Download ab, bevor du es löschst
erreurs-sens-modele-absent = Das Modell „{ $modele }“ ist nicht heruntergeladen: Lade es in den Einstellungen herunter; bis dahin antwortet nur die Suche nach Wörtern
erreurs-sens-pas-calcule = Die Bedeutung der Notizen ist mit dem Modell „{ $modele }“ noch nicht berechnet: Gedulde dich einen Moment; bis dahin antwortet nur die Suche nach Wörtern
erreurs-sens-echec = Die Suche nach Bedeutung ist fehlgeschlagen ({ $cause }); bis dahin antwortet nur die Suche nach Wörtern

## Export, impression, fenêtre, système
erreurs-export-indisponible = Der Export ist nicht verfügbar
erreurs-export-non-choisi = Der Speicherort „{ $emplacement }“ wurde nicht im Speichern-Fenster gewählt: Es wird nichts geschrieben
erreurs-presse-papiers-indisponible = Die Zwischenablage ist nicht verfügbar
erreurs-pdf-echec = Das PDF konnte nicht geschrieben werden: { $raison }
erreurs-impression-echec = Der Druck konnte nicht beginnen: { $raison }
erreurs-menu-echec = Die Menüleiste konnte nicht aufgebaut werden: { $raison }
erreurs-pas-une-adresse-web = „{ $texte }“ ist keine Webadresse
erreurs-reglages-macos-pas-ouverts = Die Systemeinstellungen wurden nicht geöffnet: { $raison }
erreurs-interne = Interner Fehler: { $raison }
erreurs-journal-technique-indisponible = Das technische Protokoll ist nicht verfügbar
