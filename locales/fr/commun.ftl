# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Réessayer
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
    [one] { $jour }er
   *[other] { $jour }
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } à { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Maj

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automatique
commun-langue = Langue

# Boutons et actions : le même mot partout
commun-ajouter = Ajouter
commun-aide = Aide
commun-annuler = Annuler
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Annuler
commun-clore = Clore
commun-creer = Créer
commun-enregistrer = Enregistrer
commun-fermer = Fermer
commun-modifier = Modifier
commun-remplacer = Remplacer
commun-renommer = Renommer
commun-restaurer = Restaurer
commun-retirer = Retirer
commun-supprimer = Supprimer
commun-annuler-le-telechargement = Annuler le téléchargement
commun-diviser-la-colonne = Diviser la colonne
commun-exporter-en-image = Exporter en image
commun-lier-une-note = Lier une note
commun-revoquer-la-cle = Révoquer la clé

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Coller
commun-copier = Copier
commun-couper = Couper
commun-retablir = Rétablir
commun-tout-selectionner = Tout sélectionner
commun-masquer-les-autres = Masquer les autres
commun-placer-dans-le-dock = Placer dans le Dock

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Note
commun-type-cahier-de-recherche = Cahier de recherche
commun-type-carte-mentale = Carte mentale
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Entreprise
commun-type-personne = Personne
commun-type-projet = Projet
commun-type-action = Action
commun-type-reporting = Reporting
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Réglages
commun-corbeille = Corbeille
commun-placer-dans-la-corbeille = Placer dans la corbeille
commun-recentes = Récentes
commun-etiquettes = Étiquettes
commun-liens-entrants = Liens entrants
commun-notes-proches = Notes proches
commun-imprimer-ellipse = Imprimer…
commun-exporter-ellipse = Exporter…
commun-historique-ellipse = Historique…
commun-plein-ecran = Plein écran
commun-nouveau-dossier = Nouveau dossier
commun-dossiers = Dossiers
commun-toutes-les-notes = Toutes les notes
commun-nouvelle-note = Nouvelle note
commun-nouveau-crm = Nouveau CRM
commun-nouvel-agenda-12 = Nouvel agenda 12
commun-nouvelle-carte-mentale = Nouvelle carte mentale
commun-nouveau-cahier-de-recherche = Nouveau cahier de recherche
commun-nouvelle-note-depuis-un-modele = Nouvelle note depuis un modèle
commun-changer-d-espace-de-travail = Changer d'espace de travail
commun-retirer-un-espace-de-travail = Retirer un espace de travail
commun-renommer-l-espace-de-travail-ellipse = Renommer l'espace de travail…
commun-ajouter-un-espace-de-travail-ellipse = Ajouter un espace de travail…
commun-plan-de-la-note = Plan de la note
commun-rechercher-dans-toutes-les-notes = Rechercher dans toutes les notes
commun-a-propos = À propos de MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Fermer l'onglet
commun-copier-en-markdown = Copier en Markdown
commun-copier-en-texte-mis-en-forme = Copier en texte mis en forme
commun-trier-par = Trier par
commun-trier-la-liste = Trier la liste
commun-reconstruire-l-index = Reconstruire l'index
commun-saisie-vocale = Saisie vocale
commun-aucune-note-ne-correspond = Aucune note ne correspond
commun-titre-de-la-note = Titre de la note
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = Serveurs MCP
commun-racine = Racine
commun-exportee-dans = « { $titre } » exportée dans { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Aujourd'hui
commun-mois-precedent = Mois précédent
commun-mois-suivant = Mois suivant
commun-date = Date
commun-titre = Titre
commun-couleur = Couleur
commun-sans-couleur = Sans couleur
commun-affichage = Affichage
commun-favoris = Favoris

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = Contrôles de la vue
commun-zoom-arriere = Zoom arrière
commun-zoom-avant = Zoom avant
commun-niveau-de-zoom = Niveau de zoom
commun-tout-afficher = Tout afficher
commun-mois = Mois
commun-mois-annee = { $mois } { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin } : { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Tirer pour changer la hauteur ; double-clic : hauteur par défaut
