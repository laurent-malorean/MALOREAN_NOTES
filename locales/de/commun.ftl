# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Erneut versuchen
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
   *[other] { $jour }
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } um { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Umschalt

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automatisch
commun-langue = Sprache

# Boutons et actions : le même mot partout
commun-ajouter = Hinzufügen
commun-aide = Hilfe
commun-annuler = Abbrechen
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Widerrufen
commun-clore = Abschließen
commun-creer = Erstellen
commun-enregistrer = Sichern
commun-fermer = Schließen
commun-modifier = Bearbeiten
commun-remplacer = Ersetzen
commun-renommer = Umbenennen
commun-restaurer = Wiederherstellen
commun-retirer = Entfernen
commun-supprimer = Löschen
commun-annuler-le-telechargement = Download abbrechen
commun-diviser-la-colonne = Spalte teilen
commun-exporter-en-image = Als Bild exportieren
commun-lier-une-note = Notiz verlinken
commun-revoquer-la-cle = Schlüssel sperren

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Einsetzen
commun-copier = Kopieren
commun-couper = Ausschneiden
commun-retablir = Wiederholen
commun-tout-selectionner = Alles auswählen
commun-masquer-les-autres = Andere ausblenden
commun-placer-dans-le-dock = Im Dock behalten

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Notiz
commun-type-cahier-de-recherche = Forschungsheft
commun-type-carte-mentale = Mindmap
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Unternehmen
commun-type-personne = Person
commun-type-projet = Projekt
commun-type-action = Aktion
commun-type-reporting = Wochenbericht
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Einstellungen
commun-corbeille = Papierkorb
commun-placer-dans-la-corbeille = In den Papierkorb legen
commun-recentes = Zuletzt
commun-etiquettes = Tags
commun-liens-entrants = Eingehende Links
commun-notes-proches = Verwandte Notizen
commun-imprimer-ellipse = Drucken…
commun-exporter-ellipse = Exportieren…
commun-historique-ellipse = Verlauf…
commun-plein-ecran = Vollbild
commun-nouveau-dossier = Neuer Ordner
commun-dossiers = Ordner
commun-toutes-les-notes = Alle Notizen
commun-nouvelle-note = Neue Notiz
commun-nouveau-crm = Neues CRM
commun-nouvel-agenda-12 = Neue Agenda 12
commun-nouvelle-carte-mentale = Neue Mindmap
commun-nouveau-cahier-de-recherche = Neues Forschungsheft
commun-nouvelle-note-depuis-un-modele = Neue Notiz aus Vorlage
commun-changer-d-espace-de-travail = Arbeitsbereich wechseln
commun-retirer-un-espace-de-travail = Arbeitsbereich entfernen
commun-renommer-l-espace-de-travail-ellipse = Arbeitsbereich umbenennen…
commun-ajouter-un-espace-de-travail-ellipse = Arbeitsbereich hinzufügen…
commun-plan-de-la-note = Gliederung der Notiz
commun-rechercher-dans-toutes-les-notes = Notizen suchen
commun-a-propos = Über MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Tab schließen
commun-copier-en-markdown = Als Markdown kopieren
commun-copier-en-texte-mis-en-forme = Als formatierten Text kopieren
commun-trier-par = Sortieren nach
commun-trier-la-liste = Liste sortieren
commun-reconstruire-l-index = Index neu aufbauen
commun-saisie-vocale = Spracheingabe
commun-aucune-note-ne-correspond = Keine Notiz passt
commun-titre-de-la-note = Titel der Notiz
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = MCP-Server
commun-racine = Stamm
commun-exportee-dans = „{ $titre }“ exportiert nach { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Heute
commun-mois-precedent = Vorheriger Monat
commun-mois-suivant = Nächster Monat
commun-date = Datum
commun-titre = Titel
commun-couleur = Farbe
commun-sans-couleur = Ohne Farbe
commun-affichage = Anzeige
commun-favoris = Favoriten

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = Ansichtssteuerung
commun-zoom-arriere = Herauszoomen
commun-zoom-avant = Hineinzoomen
commun-niveau-de-zoom = Zoomstufe
commun-tout-afficher = Alles zeigen
commun-mois = Monat
commun-mois-annee = { $mois } { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin }: { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Ziehen, um die Höhe zu ändern; Doppelklick: Standardhöhe
