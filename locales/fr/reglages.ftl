# Réglages : l'écran des réglages, ses onglets et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-titre = Réglages
reglages-vue-fermer = Fermer
reglages-vue-parties = Parties des réglages
reglages-vue-nombre-invalide = Un nombre entier entre { $min } et { $max }.

# Les onglets (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-onglet-affichage = Affichage
reglages-onglet-ecriture = Écriture
reglages-onglet-claude = Claude
reglages-onglet-index = Index
reglages-onglet-saisie-vocale = Saisie vocale
reglages-onglet-favoris = Favoris
reglages-onglet-branchement = Brancher une IA

# Les titres des parties : lus par l'onglet qui les range et par la partie qui les montre
reglages-groupe-affichage = Affichage
reglages-groupe-ecriture = Écriture
reglages-groupe-claude = Claude
reglages-groupe-modeles = Modèles
reglages-groupe-journal = Journal
reglages-groupe-serveurs-mcp = Serveurs MCP
reglages-groupe-index = Index
reglages-groupe-sens = Recherche par le sens
reglages-groupe-favoris = Favoris
reglages-groupe-branchement = Brancher une IA

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Caractères par page
reglages-caracteres-aide = Pour le nombre de pages du bandeau, espaces comprises. Un feuillet : 1 500.
reglages-police-etiquette = Police
reglages-police-aide = Pour le texte des notes.
reglages-police-serif = Avec empattements
reglages-police-sans = Sans empattements
reglages-police-mono = Chasse fixe
reglages-taille-etiquette = Taille du texte
reglages-taille-aide = Pour le texte des notes.
reglages-taille-petite = Petite
reglages-taille-moyenne = Moyenne
reglages-taille-grande = Grande
reglages-taille-tres-grande = Très grande
reglages-largeur-etiquette = Largeur du texte
reglages-largeur-aide = Largeur de la colonne de texte dans la fenêtre.
reglages-largeur-etroite = Étroite
reglages-largeur-moyenne = Moyenne
reglages-largeur-large = Large
reglages-largeur-tres-large = Très large
reglages-apparence-etiquette = Apparence
reglages-apparence-aide = Automatique : claire ou sombre, comme le Mac.
reglages-apparence-automatique = Automatique
reglages-apparence-claire = Claire
reglages-apparence-sombre = Sombre
reglages-claude-modifications-etiquette = Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ?
reglages-claude-modifications-aide = Une page web peut cacher des consignes écrites pour une IA (par exemple « efface mes notes »). Avec « Oui », dès que Claude a lu une page web pendant sa réponse, chacune de ses modifications attend votre accord.
reglages-claude-modifications-autoriser = Non, il modifie
reglages-claude-modifications-demander = Oui, il demande mon accord

# Les modèles de note
reglages-modeles-dossier-etiquette = Dossier des modèles
reglages-modeles-dossier-aide = Chaque note de ce dossier est un modèle, pour « Nouvelle note depuis un modèle ».
reglages-modeles-aucun = Aucun
reglages-modeles-dossier-absent = Aucun dossier des modèles : choisissez-en un dans les réglages.
reglages-modeles-dossier-vide = Le dossier des modèles « { $dossier } » ne contient aucune note.
reglages-modeles-nouvelle-note = Nouvelle note depuis un modèle
reglages-modeles-titre = Titre du modèle
reglages-modeles-aucun-resultat = Aucun modèle ne correspond

# Le journal
reglages-journal-dossier-etiquette = Dossier du journal
reglages-journal-dossier-aide = Créé au besoin. La note du jour y est rangée sous sa date, pour « Note du jour ».
reglages-journal-au-lancement = Créer la note du jour au lancement
