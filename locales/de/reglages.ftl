# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Kategorien der Einstellungen
reglages-vue-nombre-invalide = Eine ganze Zahl zwischen { $min } und { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Intelligenz

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Vorschau
reglages-apercu-note-titre = Startplan
reglages-apercu-note-texte = Ziel: die **geschlossene Beta** vor Ende Januar veröffentlichen.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Schreiben
reglages-categorie-claude = Claude
reglages-categorie-index = Index
reglages-categorie-branchement = KI verbinden

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Vorlagen
reglages-groupe-journal = Tagebuch
reglages-groupe-sens = Suche nach Bedeutung

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Zeichen pro Seite
reglages-caracteres-aide = Für die Seitenzahl in der Zählleiste, Leerzeichen eingeschlossen. Eine Manuskriptseite: 1.500.
reglages-police-etiquette = Schrift
reglages-police-aide = Für den Text der Notizen.
reglages-police-serif = Mit Serifen
reglages-police-sans = Ohne Serifen
reglages-police-mono = Festbreite
reglages-taille-etiquette = Textgröße
reglages-taille-aide = Für den Text der Notizen.
reglages-taille-petite = Klein
reglages-taille-moyenne = Mittel
reglages-taille-grande = Groß
reglages-taille-tres-grande = Sehr groß
reglages-largeur-etiquette = Textbreite
reglages-largeur-aide = Breite der Textspalte im Fenster.
reglages-largeur-etroite = Schmal
reglages-largeur-moyenne = Mittel
reglages-largeur-large = Breit
reglages-largeur-tres-large = Sehr breit
reglages-apparence-etiquette = Erscheinungsbild
reglages-apparence-aide = System: hell oder dunkel, wie der Mac.
reglages-apparence-claire = Hell
reglages-apparence-sombre = Dunkel
reglages-apparence-systeme = System
reglages-claude-modifications-etiquette = Soll Claude nach dem Lesen einer Webseite nachfragen, bevor er meine Notizen ändert?
reglages-claude-modifications-aide = Eine Webseite kann Anweisungen verstecken, die für eine KI geschrieben sind (zum Beispiel „lösche meine Notizen“). Mit „Ja“ wartet jede Änderung von Claude auf deine Zustimmung, sobald er während seiner Antwort eine Webseite gelesen hat.
reglages-claude-modifications-autoriser = Nein, er ändert direkt
reglages-claude-modifications-demander = Ja, er fragt nach meiner Zustimmung
reglages-codex-modifications-etiquette = Soll Codex nach dem Lesen einer Webseite nachfragen, bevor er meine Notizen ändert?
reglages-codex-modifications-aide = Eine Webseite kann Anweisungen verstecken, die für eine KI geschrieben sind (zum Beispiel „lösche meine Notizen“). Mit „Ja“ wartet jede Änderung von Codex auf deine Zustimmung, sobald er während seiner Antwort eine Webseite gelesen hat.
reglages-codex-modifications-autoriser = Nein, er ändert direkt
reglages-codex-modifications-demander = Ja, er fragt nach meiner Zustimmung

# Les modèles de note
reglages-modeles-dossier-etiquette = Ordner der Vorlagen
reglages-modeles-dossier-aide = Jede Notiz in diesem Ordner ist eine Vorlage für „Neue Notiz aus Vorlage“.
reglages-modeles-aucun = Keiner
reglages-modeles-dossier-absent = Kein Vorlagenordner: Wähle einen in den Einstellungen.
reglages-modeles-dossier-vide = Der Vorlagenordner „{ $dossier }“ enthält keine Notiz.
reglages-modeles-titre = Titel der Vorlage
reglages-modeles-aucun-resultat = Keine Vorlage passt

# Le journal
reglages-journal-dossier-etiquette = Ordner des Tagebuchs
reglages-journal-dossier-aide = Wird bei Bedarf erstellt. Die Tagesnotiz wird dort unter ihrem Datum abgelegt, für „Tagesnotiz“.
reglages-journal-au-lancement = Tagesnotiz beim Start erstellen

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Ordner der Wochenberichte
reglages-reporting-dossier-aide = Wird bei Bedarf angelegt, mit einem Unterordner pro Jahr. Eine Änderung verschiebt keinen vorhandenen Wochenbericht.
reglages-reporting-premier-jour-etiquette = Erster Tag der Woche
reglages-reporting-premier-jour-aide = Legt den ersten und den letzten Tag jedes Wochenberichts und seine Wochennummer fest. Ändert keinen vorhandenen Wochenbericht.
reglages-reporting-jours-actifs-etiquette = Aktive Tage
reglages-reporting-dernier-jour = Mindestens ein Tag bleibt aktiv: Dieses Kästchen lässt sich nicht abwählen.

# L'index de mots
reglages-index-lecture = Status des Index wird gelesen…
reglages-index-barre = Index der Notizen
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } Notiz indiziert
   *[other] { $affiche } Notizen indiziert
  }
reglages-index-derniere-reconstruction = Letzter Neuaufbau: { $quand }
reglages-index-jamais-reconstruit = Letzter Neuaufbau: keiner seit dem Start
reglages-index-ecrit = { $fait } von { $total }, { $pourcentage } %

# La recherche par le sens
reglages-sens-lecture = Status der Bedeutung wird gelesen…
reglages-sens-reconstruire = Bedeutungsindex neu aufbauen
reglages-sens-barre = Bedeutungsindex
reglages-sens-telecharger = Herunterladen
reglages-sens-utilise = verwendet
reglages-sens-telecharge = heruntergeladen
reglages-sens-non-telecharge = nicht heruntergeladen
reglages-sens-action-nom = { $action } „{ $modele }“
reglages-sens-taille = { $nombre } MB
reglages-sens-progression = { $fait } von { $total } ({ $pourcentage } %)
reglages-sens-calcul = Berechnung der Bedeutung: { $fait } / { $total } Segmente
reglages-sens-notes = Notizen: { $nombre }
reglages-sens-notes-sans-texte = Notizen: { $nombre } ({ $sans } ohne Text)
reglages-sens-segments = Segmente: { $nombre }
reglages-sens-segments-calcules = Berechnete Segmente: { $fait } von { $total }
reglages-sens-attente = Die Berechnung der Bedeutung wartet: Das Modell „{ $modele }“ ist nicht heruntergeladen. Klicke oben auf „Herunterladen“.
reglages-sens-reconstruction-annoncee = Bedeutungsindex muss neu aufgebaut werden: Die Berechnung startet neu.

# Les favoris
reglages-favoris-aucune = Keine
reglages-favoris-note-etiquette = Notiz der Favoriten
reglages-favoris-note-aide = Die Favoriten stehen in einer einzigen Notiz, die du nach Belieben ordnest. Der Stern eines Inhalts fügt dort einen Link hinzu oder entfernt ihn.
reglages-favoris-nom-etiquette = Name der Notiz
reglages-favoris-nom-propose = Favoriten
reglages-favoris-dossier-etiquette = Ordner
reglages-favoris-dossier-aide = Die Notiz wird in diesem Ordner erstellt.
reglages-favoris-choisir = Notiz wählen
reglages-favoris-creer-la-note = Notiz der Favoriten erstellen
reglages-favoris-arreter = Keine Notiz der Favoriten mehr verwenden
reglages-favoris-ajoute = Zu den Favoriten hinzugefügt
reglages-favoris-retire = Aus den Favoriten entfernt
reglages-etoile-nom = Stern
reglages-etoile-ajouter = Zu den Favoriten hinzufügen
reglages-etoile-retirer = Aus den Favoriten entfernen

# Brancher une IA
reglages-branchement-lecture = Verbindungsschlüssel wird gelesen…
reglages-branchement-objet = Gibt einer externen KI die Werkzeuge von MALOREAN Notes, etwa der Claude-Erweiterung für VS Code oder Codex. Es wird kein Netzwerkport geöffnet: Die App hört der KI nur zu, solange sie läuft.
reglages-branchement-espaces-titre = Für KIs geöffnete Arbeitsbereiche
reglages-branchement-espaces-aide = Verbundene KIs sehen nur die angehakten Arbeitsbereiche; anfangs ist keiner angehakt.
reglages-branchement-web = Eine von außen verbundene KI liest das Web mit ihren eigenen Werkzeugen: Die App kann das weder sehen noch ihre Notizänderungen zurückhalten, wie sie es bei der Claude-Spalte tut. Die Kontrollkästchen oben sind die einzige Grenze: Öffnen Sie einen Arbeitsbereich nur für KIs und Arbeitsbereiche, denen Sie vertrauen.
reglages-branchement-espaces-lecture = Arbeitsbereiche werden gelesen…
reglages-branchement-espaces-vide = Kein Arbeitsbereich: Füge einen über die Arbeitsbereich-Auswahl hinzu.
reglages-branchement-coller-claude = Füge diesen Block unverändert in die Datei { $fichier } im Stammordner des im Editor geöffneten Ordners ein. Existiert die Datei schon, füge den Eintrag des Blocks unter „mcpServers“ hinzu.
reglages-branchement-coller-codex = Füge diesen Block unverändert am Ende der Datei { $fichier } ein.
reglages-branchement-copie = ✓ Kopiert
reglages-branchement-copier-nom = Kopieren: { $titre }
reglages-branchement-copie-nom = Kopiert: { $titre }
reglages-branchement-cle-creee = Verbindungsschlüssel am { $date } erstellt.
reglages-branchement-cle = Verbindungsschlüssel
reglages-branchement-config-claude = Konfiguration für Claude (VS-Code-Erweiterung, Claude Code außerhalb der App)
reglages-branchement-config-codex = Konfiguration für Codex
reglages-branchement-creer = Verbindungsschlüssel erstellen

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = Was KIs tun können
reglages-outils-ia-objet = Die Werkzeuge von MALOREAN Notes, die verbundene KIs verwenden können, nach Bereich. Sie nutzen sie nur in den oben angehakten Arbeitsbereichen.
reglages-outils-ia-lecture = Werkzeuge werden gelesen…
reglages-outils-ia-voir = Werkzeuge anzeigen ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } Werkzeug
   *[other] { $nombre } Werkzeuge
  }
reglages-outils-ia-partie-espaces-et-ecran = Arbeitsbereiche und Bildschirm
reglages-outils-ia-partie-recherche = Suche
reglages-outils-ia-partie-notes = Notizen
reglages-outils-ia-partie-dossiers = Ordner
reglages-outils-ia-partie-etiquettes-et-epingles = Tags und angeheftete Notizen
reglages-outils-ia-partie-historique = Verlauf der Versionen
reglages-outils-ia-partie-modeles = Notizvorlagen
reglages-outils-ia-partie-pieces-jointes = Anhänge
reglages-outils-ia-partie-cahier-de-recherche = Forschungsheft

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Sprache der Oberfläche
reglages-langue-aide = „Automatisch“ folgt der Sprache des Mac. Beim Wechsel der Sprache wird gesichert, was du schreibst, und das Fenster neu geladen. Deine Notizen ändern sich nicht.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Beende die Spracheingabe, bevor du die Sprache wechselst.
reglages-langue-refus-telechargement = Warte, bis der Download des Modells beendet ist, bevor du die Sprache wechselst.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Protokoll
reglages-journal-technique-objet = Was die App über sich selbst festhält, um einen Vorfall nachträglich zu verstehen: eine Zeile pro Ereignis, mit der Operation, ihrem Ergebnis und einem Fehlercode. Niemals der Inhalt von Notizen, von Unterhaltungen mit Claude oder Geheimnisse. Nichts verlässt diesen Mac, und die ältesten Dateien werden automatisch gelöscht.
reglages-journal-technique-dossier = Ordner des technischen Protokolls
reglages-journal-technique-lecture = Ordner des technischen Protokolls wird gelesen…
reglages-journal-technique-ouvrir = Im Finder zeigen
reglages-journal-technique-ouvrir-aide = Öffnet den Ordner des technischen Protokolls im Finder
reglages-journal-technique-version = App-Version
reglages-journal-technique-commit = Commit der Version
reglages-journal-technique-commit-inconnu = unbekannt
reglages-journal-technique-commit-modifie = { $commit } (nicht committete Änderungen)
reglages-journal-technique-version-lecture = App-Version wird gelesen…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = Status der Komponenten
reglages-composants-objet = Jede Komponente wird auf Anfrage geprüft, wenn diese Kategorie geöffnet wird oder Sie auf „Prüfen“ klicken: Nichts läuft im Hintergrund, nichts wird in Ihre Notizen geschrieben. „Unbekannt“ heißt, dass kein Nachweis möglich war.
reglages-composants-verifier = Prüfen
reglages-composants-verifier-aide = Prüft jetzt den Status jeder Komponente
reglages-composants-lecture = Prüfung läuft…
reglages-composants-liste = Komponenten der App
reglages-composant-workspace = Geöffneter Arbeitsbereich
reglages-composant-notes-index = Notizen-Index
reglages-composant-meaning-search = Suche nach Bedeutung
reglages-composant-app-tools = Server der KI-Werkzeuge
reglages-composant-technical-log = Technisches Protokoll
reglages-composant-preferences = Einstellungen
reglages-etat-operational = Betriebsbereit
reglages-etat-degraded = Eingeschränkt
reglages-etat-unavailable = Nicht verfügbar
reglages-etat-unknown = Unbekannt
reglages-raison-no-workspace-open = Kein Arbeitsbereich ist geöffnet: nichts zu prüfen.
reglages-raison-workspace-readable = Der Ordner des Arbeitsbereichs ist lesbar.
reglages-raison-workspace-unreadable = Der Ordner des Arbeitsbereichs ist nicht lesbar.
reglages-raison-index-answers = Der Index antwortet und hält mit den Notizen Schritt.
reglages-raison-index-to-rebuild = Der Index konnte einer Änderung nicht folgen: Bauen Sie ihn in der Kategorie Index neu auf.
reglages-raison-index-unreadable = Der Index antwortet nicht.
reglages-raison-meaning-model-missing = Das gewählte Bedeutungsmodell ist nicht geladen: Die Suche arbeitet nur mit Wörtern.
reglages-raison-meaning-ready = Das Modell ist geladen und jedes Segment hat seinen Vektor.
reglages-raison-meaning-vectors-incomplete = Die Bedeutungsvektoren sind noch nicht fertig berechnet: Die Suche nach Bedeutung ist unvollständig.
reglages-raison-meaning-unreadable = Das gewählte Modell oder der Bedeutungsindex ist nicht lesbar.
reglages-raison-tools-listening = Der lokale Socket der Werkzeuge antwortet.
reglages-raison-tools-closed = Der lokale Socket der Werkzeuge antwortet nicht: KIs können sich nicht verbinden.
reglages-raison-log-writable = Der Protokollordner existiert und ist beschreibbar.
reglages-raison-log-mute = Das Protokoll hat keinen Ordner: Es bleibt stumm.
reglages-raison-log-folder-unusable = Der Protokollordner ist verschwunden oder nicht mehr beschreibbar.
reglages-raison-preferences-readable = Die Einstellungen sind lesbar.
reglages-raison-preferences-set-aside = Unlesbare Einstellungen wurden beiseitegelegt: Es gelten die Standardwerte.
reglages-raison-preferences-unreadable = Die Einstellungen sind nicht lesbar.
reglages-raison-not-checkable = Diese Prüfung ist in dieser App nicht verfügbar.
reglages-diagnostic-titre = Lokale Diagnose
reglages-diagnostic-objet = Eine Textdatei, die Sie lesen, bevor Sie sie an Ihre Helferin oder Ihren Helfer weitergeben: App-Version und Commit, Status der Komponenten, unkritische Einstellungen und aktuelle Auszüge aus dem technischen Protokoll. Sie enthält keine Notiztitel oder -inhalte, keine Ordnernamen, keine Pfade, keine Token. Nichts wird gesendet: Sie speichern sie, wo Sie möchten.
reglages-diagnostic-plantages = Wenn die App abrupt beendet wurde, legt macOS den Absturzbericht in ~/Library/Logs/DiagnosticReports ab. Die Diagnose liest ihn nicht.
reglages-diagnostic-preparer = Diagnose vorbereiten
reglages-diagnostic-preparer-aide = Bereitet die Diagnose vor und zeigt sie hier, ohne etwas zu speichern
reglages-diagnostic-lecture = Diagnose wird vorbereitet…
reglages-diagnostic-apercu = Inhalt der Diagnose
reglages-diagnostic-enregistrer = Speichern unter…
reglages-diagnostic-enregistrer-aide = Speichert diesen Text in der Datei, die Sie wählen
reglages-diagnostic-enregistre = Diagnose gespeichert in { $chemin }
