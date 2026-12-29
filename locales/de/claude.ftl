# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Claude-Code-Spalte ausblenden
claude-nouvelle-conversation = Neue Unterhaltung
claude-nouvelle-conversation-aide = Neue Unterhaltung: einen leeren Unterhaltungs-Tab öffnen; die anderen Unterhaltungen bleiben in ihren Tabs
claude-message-placeholder = Deine Nachricht an Claude
claude-message-etiquette = Nachricht an Claude
claude-saisie-hauteur = Höhe des Nachrichtenfelds
claude-arreter = Stoppen
claude-arreter-aide = Antwort stoppen
claude-envoyer = Senden
claude-envoyer-aide = Senden (Return)
claude-verification = Claude Code wird geprüft…
claude-travaille = Claude arbeitet…
claude-reponse-arretee = Antwort gestoppt
claude-autre-onglet-repond = Claude antwortet in einem anderen Unterhaltungs-Tab: Warte, bis die Antwort fertig ist, oder stoppe sie in diesem Tab, um hier eine Nachricht zu senden.
claude-vide = Bitte Claude, die Notizen dieses Arbeitsbereichs zu lesen, zu erstellen oder zu ändern.
claude-echec = Claude konnte nicht antworten: { $raison }
claude-notes-jointes-message = Angehängte Notizen: { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Angehängte Notizen (Pfade ab dem Arbeitsbereich):
claude-consigne-autoriser-modifications = Ich erlaube die Änderungen, die nach dem Lesen des Webs zurückgehalten wurden, nur für diese Antwort: Nimm sie jetzt vor.
claude-note-modifiee = Notiz geändert:{ " " }
claude-note-ouvrir = Notiz öffnen
claude-garde-fou-web = Claude hat während dieser Antwort das Web gelesen: Seine Notizänderungen wurden zurückgehalten, falls ihm eine Webseite Anweisungen untergeschoben hat. Seine Änderungen zulassen?
claude-garde-fou-autoriser = Änderungen zulassen
claude-garde-fou-autoriser-aide = Claude führt die zurückgehaltenen Änderungen erneut aus, nur für diese Antwort

## Les onglets de conversation
claude-onglets-etiquette = Unterhaltungs-Tabs
claude-onglets-defiler-gauche = Tabs nach links scrollen
claude-onglets-defiler-droite = Tabs nach rechts scrollen
claude-onglet-repond = Claude antwortet
claude-onglet-titre-repond = { $titre } · Claude antwortet
claude-onglet-fermer-arreter-aide = Antwort stoppen und den Unterhaltungs-Tab schließen
claude-onglet-fermer-aide = Unterhaltungs-Tab schließen
claude-onglet-fermer-nomme = Unterhaltungs-Tab „{ $titre }“ schließen

## Le compte Claude
claude-compte-titre-verification = Claude-Konto · wird geprüft…
claude-compte-titre-non-connecte = Claude-Konto · nicht angemeldet
claude-compte-titre-connecte = Claude-Konto · angemeldet
claude-compte-titre-nom = Claude-Konto · { $nom }
claude-compte-partout = Das Konto gilt für den ganzen Mac: Ein Wechsel hier ändert es auch für Claude Code im Terminal und in VS Code.
claude-compte-connecte = Angemeldet: Claude Code nutzt dieses Konto, auch im Terminal und in VS Code.
claude-compte-deconnecte = Abgemeldet: Claude Code hat kein Konto mehr, auch im Terminal und in VS Code.
claude-compte-connexion-annulee = Anmeldung abgebrochen.
claude-compte-deconnexion-en-cours = Claude Code wird abgemeldet…
claude-compte-changement-navigateur = Kontowechsel: Melde dich im gerade geöffneten Browser beim neuen Konto an…
claude-compte-connexion-navigateur = Anmeldung: Schließe sie im gerade geöffneten Browser ab…
claude-compte-changement-en-cours = Claude-Konto wird gewechselt…
claude-compte-pendant-tour = Nicht möglich, während Claude antwortet
claude-compte-changer = Konto wechseln
claude-compte-changer-aide = Abmelden und dann bei einem anderen Claude-Konto anmelden
claude-compte-deconnecter = Abmelden
claude-compte-deconnecter-aide = Claude Code von diesem Claude-Konto abmelden
claude-compte-connecter = Anmelden
claude-compte-connecter-aide = Claude Code im Browser bei einem Claude-Konto anmelden
claude-compte-menu-aide = Claude-Konto: Konto wechseln, abmelden oder anmelden
claude-compte-navigateur-ferme = Der Browser hat sich nicht geöffnet? Öffne diese Adresse:
claude-compte-copier-lien = Link kopieren
claude-compte-annuler = Anmeldung abbrechen

## La carte des agents
claude-carte-agents-titre = Agentenkarte
claude-carte-agents-vide = In dieser Unterhaltung wurde kein Subagent gestartet.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } Subagent
       *[other] { $nombre } Subagenten
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } Subagent
       *[other] { $nombre } Subagenten
    } · { $actifs } laufend
claude-agent-etat-en-cours = laufend
claude-agent-etat-termine = beendet
claude-agent-etat-en-erreur = fehlerhaft
claude-agent-etat-interrompu = unterbrochen
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } Aktion
       *[other] { $nombre } Aktionen
    }
claude-sous-agent = Subagent

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Lesen
claude-action-recherche = Suche
claude-action-ecriture = Schreiben
claude-action-modification = Ändern
claude-action-recherche-web = Websuche
claude-action-page-web = Webseite
claude-action-artifact = Artifact
claude-action-outil-application = App-Werkzeug
claude-action-outil = Werkzeug
claude-action-etat-en-erreur = fehlerhaft
claude-action-etat-refusee = abgelehnt
claude-action-etat-retenue = zurückgehalten

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Arbeitsbereiche
claude-outil-search-notes = Suche im Index
claude-outil-search-by-meaning = Suche nach Bedeutung
claude-outil-list-tags = Tags
claude-outil-list-folders = Ordner
claude-outil-linking-notes = Eingehende Links
claude-outil-read-note = Notiz lesen
claude-outil-read-canvas = Canvas lesen
claude-outil-list-templates = Vorlagen
claude-outil-list-versions = Verlauf
claude-outil-read-version = Version lesen
claude-outil-create-note = Neue Notiz
claude-outil-create-folder = Neuer Ordner
claude-outil-rename-folder = Ordner umbenennen
claude-outil-move-folder = Ordner verschieben
claude-outil-trash-folder = Ordner in den Papierkorb
claude-outil-create-note-from-template = Notiz aus Vorlage
claude-outil-trash-note = In den Papierkorb legen
claude-outil-rename-note = Umbenennen
claude-outil-move-note = Verschieben
claude-outil-restore-version = Version wiederherstellen
claude-outil-replace-in-note = Text ändern
claude-outil-create-canvas = Canvas erstellen
claude-outil-add-canvas-card = Neue Canvas-Karte
claude-outil-change-canvas-card = Canvas-Karte ändern
claude-outil-move-canvas-card = Canvas-Karte verschieben
claude-outil-resize-canvas-card = Größe einer Canvas-Karte ändern
claude-outil-remove-canvas-card = Canvas-Karte entfernt
claude-outil-add-canvas-arrow = Neuer Canvas-Pfeil
claude-outil-change-canvas-arrow = Canvas-Pfeil ändern
claude-outil-remove-canvas-arrow = Canvas-Pfeil entfernt
claude-outil-add-canvas-group = Neue Canvas-Gruppe
claude-outil-change-canvas-group = Canvas-Gruppe ändern
claude-outil-add-tags = Tags hinzufügen
claude-outil-remove-tags = Tags entfernen
claude-outil-pin-note = Anheften
claude-outil-unpin-note = Lösen
claude-outil-add-favorite = Zu den Favoriten hinzufügen
claude-outil-remove-favorite = Aus den Favoriten entfernen
claude-outil-list-favorites = Favoriten lesen
claude-outil-add-attachment = Anhang
claude-outil-create-research-notebook = Forschungsheft erstellen
claude-outil-add-entry = Zum Heft hinzufügen
claude-outil-create-mind-map = Mindmap erstellen
claude-outil-read-mind-map = Mindmap lesen
claude-outil-add-mind-map-child = Kind-Knoten hinzufügen
claude-outil-add-mind-map-sibling = Geschwister-Knoten hinzufügen
claude-outil-add-mind-map-root = Wurzelknoten hinzufügen
claude-outil-edit-mind-map-node = Knoten bearbeiten
claude-outil-color-mind-map-node = Farbe eines Knotens
claude-outil-move-mind-map-node = Knoten verschieben
claude-outil-delete-mind-map-node = Knoten löschen
claude-outil-create-crm = CRM erstellen
claude-outil-read-crm = CRM lesen
claude-outil-create-crm-action = Neue CRM-Aktion
claude-outil-change-crm-action = CRM-Aktion ändern
claude-outil-move-crm-action = CRM-Aktion verschieben
claude-outil-delete-crm-action = CRM-Aktion in den Papierkorb
claude-outil-create-crm-person = Neue CRM-Person
claude-outil-change-crm-person = CRM-Person ändern
claude-outil-delete-crm-person = CRM-Person in den Papierkorb
claude-outil-create-crm-company = Neues CRM-Unternehmen
claude-outil-change-crm-company = CRM-Unternehmen ändern
claude-outil-delete-crm-company = CRM-Unternehmen in den Papierkorb
claude-outil-create-crm-project = Neues CRM-Projekt
claude-outil-change-crm-project = CRM-Projekt ändern
claude-outil-delete-crm-project = CRM-Projekt in den Papierkorb
claude-outil-change-crm-stages = Phasen eines CRM ändern
claude-outil-viewed-note = Angesehene Notiz
claude-outil-show-note = Gezeigte Notiz

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } Token
       *[other] { $nombre } Token
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Modell von Claude und Aufwandsstufe wählen
claude-reglages-defaut = Standard
claude-reglages-modele = Modell
claude-reglages-effort = Aufwand
claude-modele-defaut = Standardmodell
claude-modele-haiku = Haiku
claude-modele-sonnet = Sonnet
claude-modele-opus = Opus
claude-modele-fable = Fable
claude-effort-low = Niedrig
claude-effort-medium = Mittel
claude-effort-high = Hoch
claude-effort-extra-high = Sehr hoch
claude-effort-max = Maximal

## La barre de saisie : pastilles
claude-agents-pastille =
    { $nombre ->
        [one] ● { $nombre } Agent
       *[other] ● { $nombre } Agenten
    }
claude-agents-carte-montrer = Agentenkarte zeigen
claude-duree-reponse = Dauer der Antwort
claude-joindre-note = Notiz anhängen
claude-note-jointe-etiquette = Angehängte Notiz:{ " " }
claude-note-retirer = „{ $titre }“ aus der Nachricht entfernen

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Kontext { $pourcent } %
claude-contexte-bulle =
    Kontext der Unterhaltung zu { $pourcent } % gefüllt: { $utilise } von { $taille } Token am Ende der letzten Antwort.
    Je voller er ist, desto mehr verbraucht jede Nachricht vom Nutzungslimit; „Neue Unterhaltung“ beginnt mit einem leeren Kontext.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } T { $heures } h
claude-limite-expliquee = Nutzungslimit deines Claude-Abos, von Claude Code bei jeder Antwort gemeldet.
claude-limite-proche = Bald am Limit: Danach antwortet Claude erst nach der Zurücksetzung wieder.
claude-limite-atteinte-aide = Limit erreicht: Claude antwortet erst nach der Zurücksetzung wieder.
claude-limite-atteinte = Limit erreicht
claude-limite-atteinte-delai = Limit erreicht · { $delai }
claude-limite-session = Sitzung { $pourcent } %
claude-limite-session-delai = Sitzung { $pourcent } % · { $delai }
claude-limite-semaine = Woche { $pourcent } %
claude-limite-semaine-delai = Woche { $pourcent } % · { $delai }
claude-limite-session-remise = Sitzung (5 Stunden): seit der letzten Antwort zurückgesetzt.
claude-limite-session-utilisee = Sitzung (5 Stunden): { $pourcent } % verbraucht, Zurücksetzung in { $delai }.
claude-limite-semaine-remise = Woche (7 Tage): seit der letzten Antwort zurückgesetzt.
claude-limite-semaine-utilisee = Woche (7 Tage): { $pourcent } % verbraucht, Zurücksetzung in { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = Die Dienste, die Claude in der Claude-Code-Spalte nutzen kann, zusätzlich zu den App-Werkzeugen. Nur angehakte Server stehen ihm offen.
claude-serveurs-lecture = Server von Claude Code werden gelesen…
claude-serveurs-actualiser = Aktualisieren
claude-serveurs-vide = Claude Code kennt keinen externen MCP-Server.
claude-serveurs-case-aide = Claude kann alle Werkzeuge dieses Servers verwenden, auch die, die in den Dienst schreiben (eine Slack-Nachricht senden, eine Notion-Seite erstellen…), ohne nachzufragen.
claude-serveurs-etat-connecte = Verbunden
claude-serveurs-etat-a-connecter = Nicht verbunden
claude-serveurs-etat-en-echec = Fehlgeschlagen
claude-serveurs-etat-introuvable = Nicht gefunden
claude-serveurs-groupe-connectes = Verbunden
claude-serveurs-groupe-a-connecter = Nicht verbunden
claude-serveurs-groupe-en-echec = Fehlgeschlagen
claude-serveurs-groupe-introuvables = Nicht gefunden
claude-serveurs-aide-connecteurs = Verbinde sie in den Konnektor-Einstellungen von claude.ai und klicke dann auf „Aktualisieren“.
claude-serveurs-aide-terminal = Verbinde sie im Terminal: Gib { $claude } ein, dann { $mcp }, und klicke dann auf „Aktualisieren“.
claude-serveurs-nombre =
    { $nombre ->
        [1] { $nombre } Server
       *[other] { $nombre } Server
    }
claude-serveurs-deplier =
    { $nombre ->
        [1] Nicht angehakten Server anzeigen
       *[other] Die { $nombre } nicht angehakten Server anzeigen
    }
claude-serveurs-replier = Nicht angehakte Server ausblenden

## Réglages : clé de branchement
claude-revocation-question = Verbindungsschlüssel sperren? Verbundene KIs werden sofort getrennt; ein neuer Schlüssel hat nichts mit diesem zu tun.
