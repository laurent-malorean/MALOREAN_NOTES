# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Riprova
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
   *[other] { $jour ->
        [1] 1º
       *[other] { $jour }
     }
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } alle { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Maiusc

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automatico
commun-langue = Lingua

# Boutons et actions : le même mot partout
commun-ajouter = Aggiungi
commun-aide = Aiuto
commun-annuler = Annulla
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Annulla
commun-clore = Concludi
commun-creer = Crea
commun-enregistrer = Salva
commun-fermer = Chiudi
commun-modifier = Modifica
commun-remplacer = Sostituisci
commun-renommer = Rinomina
commun-restaurer = Ripristina
commun-retirer = Rimuovi
commun-supprimer = Elimina
commun-annuler-le-telechargement = Annulla il download
commun-diviser-la-colonne = Dividi la colonna
commun-exporter-en-image = Esporta come immagine
commun-lier-une-note = Collega una nota
commun-revoquer-la-cle = Revoca la chiave

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Incolla
commun-copier = Copia
commun-couper = Taglia
commun-retablir = Ripeti
commun-tout-selectionner = Seleziona tutto
commun-masquer-les-autres = Nascondi altre
commun-placer-dans-le-dock = Tieni nel Dock

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Nota
commun-type-cahier-de-recherche = Quaderno di ricerca
commun-type-carte-mentale = Mappa mentale
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Azienda
commun-type-personne = Persona
commun-type-projet = Progetto
commun-type-action = Azione
commun-type-reporting = Report settimanale
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Impostazioni
commun-corbeille = Cestino
commun-placer-dans-la-corbeille = Sposta nel Cestino
commun-recentes = Recenti
commun-etiquettes = Etichette
commun-liens-entrants = Link in entrata
commun-notes-proches = Note correlate
commun-imprimer-ellipse = Stampa…
commun-exporter-ellipse = Esporta…
commun-historique-ellipse = Cronologia…
commun-plein-ecran = Schermo intero
commun-nouveau-dossier = Nuova cartella
commun-dossiers = Cartelle
commun-toutes-les-notes = Tutte le note
commun-nouvelle-note = Nuova nota
commun-nouveau-crm = Nuovo CRM
commun-nouvel-agenda-12 = Nuova Agenda 12
commun-nouvelle-carte-mentale = Nuova mappa mentale
commun-nouveau-cahier-de-recherche = Nuovo quaderno di ricerca
commun-nouvelle-note-depuis-un-modele = Nuova nota da modello
commun-changer-d-espace-de-travail = Cambia spazio di lavoro
commun-retirer-un-espace-de-travail = Rimuovi uno spazio di lavoro
commun-renommer-l-espace-de-travail-ellipse = Rinomina spazio di lavoro…
commun-ajouter-un-espace-de-travail-ellipse = Aggiungi spazio di lavoro…
commun-plan-de-la-note = Struttura della nota
commun-rechercher-dans-toutes-les-notes = Cerca nelle note
commun-a-propos = Informazioni su MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Chiudi scheda
commun-copier-en-markdown = Copia come Markdown
commun-copier-en-texte-mis-en-forme = Copia come testo formattato
commun-trier-par = Ordina per
commun-trier-la-liste = Ordina l’elenco
commun-reconstruire-l-index = Ricostruisci l’indice
commun-saisie-vocale = Input vocale
commun-aucune-note-ne-correspond = Nessuna nota corrisponde
commun-titre-de-la-note = Titolo della nota
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = Server MCP
commun-racine = Radice
commun-exportee-dans = “{ $titre }” esportata in { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Oggi
commun-mois-precedent = Mese precedente
commun-mois-suivant = Mese successivo
commun-date = Data
commun-titre = Titolo
commun-couleur = Colore
commun-sans-couleur = Senza colore
commun-affichage = Visualizzazione
commun-favoris = Preferiti

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = Controlli della vista
commun-zoom-arriere = Riduci zoom
commun-zoom-avant = Aumenta zoom
commun-niveau-de-zoom = Livello di zoom
commun-tout-afficher = Mostra tutto
commun-mois = Mese
commun-mois-annee = { $mois } { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin }: { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Trascina per cambiare l’altezza; doppio clic: altezza predefinita
