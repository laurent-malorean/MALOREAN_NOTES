# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Catégories des réglages
reglages-vue-nombre-invalide = Un nombre entier entre { $min } et { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Intelligence

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Aperçu
reglages-apercu-note-titre = Plan de lancement
reglages-apercu-note-texte = Objectif : sortir la **bêta fermée** avant fin janvier.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Écriture
reglages-categorie-claude = Claude
reglages-categorie-index = Index
reglages-categorie-branchement = Brancher une IA

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Modèles
reglages-groupe-journal = Journal
reglages-groupe-sens = Recherche par le sens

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
reglages-apparence-aide = Système : clair ou sombre, comme le Mac.
reglages-apparence-claire = Clair
reglages-apparence-sombre = Sombre
reglages-apparence-systeme = Système
reglages-claude-modifications-etiquette = Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ?
reglages-claude-modifications-aide = Une page web peut cacher des consignes écrites pour une IA (par exemple « efface mes notes »). Avec « Oui », dès que Claude a lu une page web pendant sa réponse, chacune de ses modifications attend votre accord.
reglages-claude-modifications-autoriser = Non, il modifie
reglages-claude-modifications-demander = Oui, il demande mon accord
reglages-codex-modifications-etiquette = Après avoir lu une page web, Codex doit-il demander avant de modifier mes notes ?
reglages-codex-modifications-aide = Une page web peut cacher des consignes écrites pour une IA (par exemple « efface mes notes »). Avec « Oui », dès que Codex a lu une page web pendant sa réponse, chacune de ses modifications attend votre accord.
reglages-codex-modifications-autoriser = Non, il modifie
reglages-codex-modifications-demander = Oui, il demande mon accord

# Les modèles de note
reglages-modeles-dossier-etiquette = Dossier des modèles
reglages-modeles-dossier-aide = Chaque note de ce dossier est un modèle, pour « Nouvelle note depuis un modèle ».
reglages-modeles-aucun = Aucun
reglages-modeles-dossier-absent = Aucun dossier des modèles : choisissez-en un dans les réglages.
reglages-modeles-dossier-vide = Le dossier des modèles « { $dossier } » ne contient aucune note.
reglages-modeles-titre = Titre du modèle
reglages-modeles-aucun-resultat = Aucun modèle ne correspond

# Le journal
reglages-journal-dossier-etiquette = Dossier du journal
reglages-journal-dossier-aide = Créé au besoin. La note du jour y est rangée sous sa date, pour « Note du jour ».
reglages-journal-au-lancement = Créer la note du jour au lancement

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Dossier des reportings
reglages-reporting-dossier-aide = Créé au besoin, avec un sous-dossier par année. Le changer ne déplace aucun reporting existant.
reglages-reporting-premier-jour-etiquette = Premier jour de la semaine
reglages-reporting-premier-jour-aide = Fixe le premier et le dernier jour de chaque reporting, et son numéro de semaine. Ne change aucun reporting existant.
reglages-reporting-jours-actifs-etiquette = Jours actifs
reglages-reporting-dernier-jour = Au moins un jour reste actif : cette case ne peut pas être décochée.

# L'index de mots
reglages-index-lecture = Lecture de l'état de l'index…
reglages-index-barre = Index des notes
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } note indexée
   *[other] { $affiche } notes indexées
  }
reglages-index-derniere-reconstruction = Dernière reconstruction : { $quand }
reglages-index-jamais-reconstruit = Dernière reconstruction : aucune depuis le lancement
reglages-index-ecrit = { $fait } sur { $total }, { $pourcentage } %

# La recherche par le sens
reglages-sens-lecture = Lecture de l'état du sens…
reglages-sens-reconstruire = Reconstruire l'index de sens
reglages-sens-barre = Index de sens
reglages-sens-telecharger = Télécharger
reglages-sens-utilise = utilisé
reglages-sens-telecharge = téléchargé
reglages-sens-non-telecharge = non téléchargé
reglages-sens-action-nom = { $action } « { $modele } »
reglages-sens-taille = { $nombre } Mo
reglages-sens-progression = { $fait } sur { $total } ({ $pourcentage } %)
reglages-sens-calcul = Calcul du sens : { $fait } / { $total } segments
reglages-sens-notes = Notes : { $nombre }
reglages-sens-notes-sans-texte = Notes : { $nombre } ({ $sans } sans texte)
reglages-sens-segments = Segments : { $nombre }
reglages-sens-segments-calcules = Segments calculés : { $fait } sur { $total }
reglages-sens-attente = Le calcul du sens est en attente : le modèle « { $modele } » n'est pas téléchargé. Cliquez sur « Télécharger » ci-dessus.
reglages-sens-reconstruction-annoncee = Index de sens à reconstruire : le calcul repart.

# Les favoris
reglages-favoris-aucune = Aucune
reglages-favoris-note-etiquette = Note des favoris
reglages-favoris-note-aide = Les favoris tiennent dans une seule note, que vous rangez comme vous voulez. L'étoile d'un contenu y ajoute ou en retire un lien.
reglages-favoris-nom-etiquette = Nom de la note
reglages-favoris-nom-propose = Favoris
reglages-favoris-dossier-etiquette = Dossier
reglages-favoris-dossier-aide = La note est créée dans ce dossier.
reglages-favoris-choisir = Choisir une note
reglages-favoris-creer-la-note = Créer la note des favoris
reglages-favoris-arreter = Ne plus utiliser de note des favoris
reglages-favoris-ajoute = Ajouté aux favoris
reglages-favoris-retire = Retiré des favoris
reglages-etoile-nom = Étoile
reglages-etoile-ajouter = Ajouter aux favoris
reglages-etoile-retirer = Retirer des favoris

# Brancher une IA
reglages-branchement-lecture = Lecture de la clé de branchement…
reglages-branchement-objet = Donne les outils de MALOREAN Notes à une IA extérieure, comme l'extension Claude de VS Code ou Codex. Aucun port réseau n'est ouvert : l'IA n'est écoutée que tant que l'application est lancée.
reglages-branchement-espaces-titre = Espaces de travail ouverts aux IA
reglages-branchement-espaces-aide = Les IA branchées ne voient que les espaces cochés ; aucun n'est coché au départ.
reglages-branchement-web = Une IA branchée de l'extérieur lit le web avec ses propres outils : l'application ne peut ni le voir ni retenir ses modifications de notes, comme elle le fait pour la colonne Claude. Les cases ci-dessus sont la seule limite : n'ouvrez un espace de travail qu'à des IA et à des espaces de confiance.
reglages-branchement-espaces-lecture = Lecture des espaces de travail…
reglages-branchement-espaces-vide = Aucun espace de travail : ajoutez-en un depuis le sélecteur d'espace de travail.
reglages-branchement-coller-claude = Collez ce bloc tel quel dans le fichier { $fichier }, à la racine du dossier ouvert dans l'éditeur. Si le fichier existe déjà, ajoutez l'entrée du bloc dans « mcpServers ».
reglages-branchement-coller-codex = Collez ce bloc tel quel à la fin du fichier { $fichier }.
reglages-branchement-copie = ✓ Copié
reglages-branchement-copier-nom = Copier : { $titre }
reglages-branchement-copie-nom = Copié : { $titre }
reglages-branchement-cle-creee = Clé de branchement créée le { $date }.
reglages-branchement-cle = Clé de branchement
reglages-branchement-config-claude = Configuration pour Claude (extension VS Code, Claude Code hors de l'application)
reglages-branchement-config-codex = Configuration pour Codex
reglages-branchement-creer = Créer une clé de branchement

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = Ce que les IA peuvent faire
reglages-outils-ia-objet = Les outils de MALOREAN Notes que les IA branchées peuvent utiliser, par partie. Elles ne s'en servent que dans les espaces de travail cochés ci-dessus.
reglages-outils-ia-lecture = Lecture des outils…
reglages-outils-ia-voir = Voir les outils ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } outil
   *[other] { $nombre } outils
  }
reglages-outils-ia-partie-espaces-et-ecran = Espaces de travail et écran
reglages-outils-ia-partie-recherche = Recherche
reglages-outils-ia-partie-notes = Notes
reglages-outils-ia-partie-dossiers = Dossiers
reglages-outils-ia-partie-etiquettes-et-epingles = Étiquettes et épingles
reglages-outils-ia-partie-historique = Historique des versions
reglages-outils-ia-partie-modeles = Modèles de note
reglages-outils-ia-partie-pieces-jointes = Pièces jointes
reglages-outils-ia-partie-cahier-de-recherche = Cahier de recherche

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Langue de l'interface
reglages-langue-aide = « Automatique » suit la langue du Mac. Changer de langue enregistre ce que vous écrivez, puis recharge la fenêtre. Vos notes ne changent pas.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Terminez la saisie vocale avant de changer de langue.
reglages-langue-refus-telechargement = Attendez la fin du téléchargement du modèle avant de changer de langue.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Journal technique
reglages-journal-technique-objet = Ce que l'application raconte d'elle-même pour comprendre un incident après coup : une ligne par événement, avec l'opération, son résultat et un code d'erreur. Jamais le contenu de vos notes, de vos échanges avec Claude, ni vos secrets. Rien n'est envoyé hors de ce Mac, et les plus anciens fichiers sont supprimés automatiquement.
reglages-journal-technique-dossier = Dossier du journal technique
reglages-journal-technique-lecture = Lecture du dossier du journal technique…
reglages-journal-technique-ouvrir = Afficher dans le Finder
reglages-journal-technique-ouvrir-aide = Ouvre le dossier du journal technique dans le Finder
reglages-journal-technique-version = Version de l'application
reglages-journal-technique-commit = Commit de la version
reglages-journal-technique-commit-inconnu = inconnu
reglages-journal-technique-commit-modifie = { $commit } (modifications non commitées)
reglages-journal-technique-version-lecture = Lecture de la version de l'application…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = État des composants
reglages-composants-objet = Chaque composant est vérifié à la demande, quand cette catégorie s'ouvre ou que vous cliquez sur « Vérifier » : rien ne tourne en arrière-plan et rien n'est écrit dans vos notes. « Inconnu » veut dire qu'aucune preuve n'a pu être obtenue.
reglages-composants-verifier = Vérifier
reglages-composants-verifier-aide = Vérifie maintenant l'état de chaque composant
reglages-composants-lecture = Vérification en cours…
reglages-composants-liste = Composants de l'application
reglages-composant-workspace = Espace de travail ouvert
reglages-composant-notes-index = Index des notes
reglages-composant-meaning-search = Recherche par le sens
reglages-composant-app-tools = Serveur des outils des IA
reglages-composant-technical-log = Journal technique
reglages-composant-preferences = Préférences
reglages-etat-operational = Opérationnel
reglages-etat-degraded = Dégradé
reglages-etat-unavailable = Indisponible
reglages-etat-unknown = Inconnu
reglages-raison-no-workspace-open = Aucun espace de travail n'est ouvert : rien à vérifier.
reglages-raison-workspace-readable = Le dossier de l'espace de travail se lit.
reglages-raison-workspace-unreadable = Le dossier de l'espace de travail ne se lit pas.
reglages-raison-index-answers = L'index répond et suit les notes.
reglages-raison-index-to-rebuild = L'index n'a pas pu suivre un changement : reconstruisez-le dans la catégorie Index.
reglages-raison-index-unreadable = L'index ne répond pas.
reglages-raison-meaning-model-missing = Le modèle de sens choisi n'est pas téléchargé : la recherche se fait par les mots seuls.
reglages-raison-meaning-ready = Le modèle est téléchargé et chaque segment a son vecteur.
reglages-raison-meaning-vectors-incomplete = Le calcul des vecteurs de sens n'est pas terminé : la recherche par le sens est partielle.
reglages-raison-meaning-unreadable = Le modèle choisi ou l'index de sens ne se lisent pas.
reglages-raison-tools-listening = La prise locale des outils répond.
reglages-raison-tools-closed = La prise locale des outils ne répond pas : les IA ne peuvent pas s'y brancher.
reglages-raison-log-writable = Le dossier du journal existe et peut être écrit.
reglages-raison-log-mute = Le journal n'a pas de dossier : il est muet.
reglages-raison-log-folder-unusable = Le dossier du journal a disparu ou n'est plus accessible en écriture.
reglages-raison-preferences-readable = Les préférences se lisent.
reglages-raison-preferences-set-aside = Des préférences illisibles ont été mises de côté : les réglages sont ceux par défaut.
reglages-raison-preferences-unreadable = Les préférences ne se lisent pas.
reglages-raison-not-checkable = Cette vérification n'est pas disponible dans cette application.
reglages-diagnostic-titre = Diagnostic local
reglages-diagnostic-objet = Un fichier texte à lire avant de le transmettre à qui vous aide : version et commit de l'application, état des composants, réglages non sensibles et extraits récents du journal technique. Il ne contient ni titre ni contenu de note, ni nom de dossier, ni chemin, ni jeton. Rien n'est envoyé : vous l'enregistrez où vous voulez.
reglages-diagnostic-plantages = Si l'application s'est fermée brutalement, macOS garde son rapport de plantage dans ~/Library/Logs/DiagnosticReports. Le diagnostic ne le lit pas.
reglages-diagnostic-preparer = Préparer le diagnostic
reglages-diagnostic-preparer-aide = Prépare le diagnostic et le montre ici, sans rien enregistrer
reglages-diagnostic-lecture = Préparation du diagnostic…
reglages-diagnostic-apercu = Contenu du diagnostic
reglages-diagnostic-enregistrer = Enregistrer sous…
reglages-diagnostic-enregistrer-aide = Enregistre ce texte dans le fichier que vous choisissez
reglages-diagnostic-enregistre = Diagnostic enregistré dans { $chemin }
