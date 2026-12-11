# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = nom de dossier invalide : « { $nom } »
erreurs-nom-de-dossier-illisible = le nom du dossier « { $chemin } » est illisible
erreurs-emplacement-d-export-invalide = emplacement d'export invalide : « { $emplacement } »
erreurs-empreinte-invalide = empreinte de note invalide : « { $empreinte } »
erreurs-nom-de-note-invalide = nom de note invalide : « { $nom } »
erreurs-aucun-numero-libre = aucun numéro libre pour « { $nom } » : les numéros de 2 à { $dernier } sont tous pris
erreurs-version-invalide = version invalide : « { $version } »
erreurs-jour-invalide = jour invalide : « { $jour } » (attendu : AAAA-MM-JJ)
erreurs-emplacement-vide = l'emplacement de l'espace de travail est vide

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = aucun espace de travail n'est ouvert
erreurs-note-introuvable = la note « { $chemin } » n'existe pas
erreurs-nom-pris = le nom « { $chemin } » est déjà pris
erreurs-renommage-titre-vide = le titre est vide
erreurs-fiche-renommee-dans-son-ecran = le nom d'une fiche de CRM se change dans son écran
erreurs-note-illisible = la note « { $chemin } » n'est pas un texte lisible (UTF-8) : elle n'est pas ouverte, pour ne pas l'abîmer
erreurs-dossier-introuvable = le dossier « { $chemin } » n'existe pas
erreurs-dossier-existe = un dossier « { $chemin } » existe déjà
erreurs-dossier-dans-lui-meme = le dossier « { $chemin } » ne peut pas aller dans lui-même ni dans l'un de ses sous-dossiers
erreurs-dossier-fiches-protege = le dossier « { $chemin } » est celui des fiches d'un CRM (ou des événements d'un agenda 12) : il suit son CRM, qui l'emmène quand on le renomme, le déplace ou le met à la corbeille
erreurs-dossier-fiches-reserve = le dossier « { $chemin } » est réservé aux fiches de son CRM (ou aux événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre
erreurs-dossier-deja-rempli-crm = un dossier « { $nom } » contient déjà des notes : choisis un autre nom pour le CRM
erreurs-dossier-deja-rempli-agenda = un dossier « { $nom } » contient déjà des notes : choisis un autre nom pour l'agenda 12
erreurs-fiche-reste-avec-son-crm = « { $chemin } » est une fiche d'un CRM (ou un événement d'un agenda 12) : elle reste dans le dossier de son CRM
erreurs-racine-fixe = l'espace de travail lui-même ne peut être ni renommé ni déplacé
erreurs-racine-pas-a-la-corbeille = l'espace de travail lui-même ne peut pas aller dans la corbeille
erreurs-piece-jointe-refusee = « { $type } » ne peut pas être joint à une note : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) et les PDF
erreurs-piece-jointe-trop-grande = le fichier fait plus de { $limite } Mo : il ne peut pas être joint à une note
erreurs-piece-jointe-existe = une pièce jointe « { $nom } » existe déjà
erreurs-piece-jointe-introuvable = la pièce jointe « { $nom } » est introuvable
erreurs-pas-une-piece-jointe = « { $lien } » n'est pas une pièce jointe de la note
erreurs-piece-jointe-incomplete = le fichier à joindre n'a pas été reçu en entier
erreurs-image-incomplete = l'image à enregistrer n'a pas été reçue en entier
erreurs-version-disparue = la version du { $version } n'existe plus
erreurs-stockage-indisponible = stockage indisponible : { $raison }
erreurs-index-non-ouvert = l'index de recherche de cet espace de travail n'a pas pu être ouvert (base occupée, droits refusés ou erreur du disque). Rien n'a été effacé et vos notes sont intactes ; l'espace n'est pas ouvert. Réessayez dans un moment en l'ouvrant de nouveau.

## Espaces de travail
erreurs-espace-nom-vide = le nom de l'espace de travail est vide
erreurs-espace-introuvable = aucun espace de travail ne s'appelle « { $nom } »
erreurs-espace-nom-pris = un espace de travail s'appelle déjà « { $nom } »
erreurs-espace-dossier-pris = ce dossier est déjà l'espace de travail « { $nom } »
erreurs-espace-ouvert-a-garder = l'espace de travail « { $nom } » est ouvert : passez à un autre avant de le retirer

## Types de contenu
erreurs-pas-une-carte-mentale = cette note n'est pas une carte mentale
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = ce fichier n'est pas un canvas
erreurs-canvas-invalide = ce fichier n'est pas un canvas valide : { $detail }
erreurs-pas-un-crm = cette note n'est pas un CRM
erreurs-entree-pas-un-cahier = cette note n'est pas un cahier de recherche
erreurs-entree-vide = l'entrée est vide

## CRM
erreurs-fiche-disparue = Cette fiche n'existe plus.
erreurs-reference-invalide = « { $reference } » n'est pas une référence valable
erreurs-couleur-inconnue = « { $couleur } » n'est pas une couleur de la palette
erreurs-canal-inconnu = « { $canal } » n'est pas un canal
erreurs-colonne-inconnue = « { $colonne } » n'est pas une colonne de ce CRM
erreurs-nom-vide = Le nom est vide.
erreurs-nom-sur-une-ligne = Le nom tient sur une seule ligne.
erreurs-nom-de-fiche-pris = Une autre fiche porte déjà ce nom.
erreurs-texte-vide = Le texte est vide.
erreurs-texte-sur-une-ligne = Le texte tient sur une seule ligne.
erreurs-liste-a-cocher-disparue = Cette liste à cocher n'existe plus.
erreurs-element-disparu = Cet élément n'existe plus.
erreurs-commentaire-disparu = Ce commentaire n'existe plus.
erreurs-etape-vide = Le nom de l'étape est vide.
erreurs-etape-sur-une-ligne = Le nom de l'étape tient sur une seule ligne.
erreurs-etape-trop-longue = Le nom de l'étape fait { $maximum } caractères au plus.
erreurs-etape-nom-fixe = « { $todo } », « { $done } » et « { $cancel } » sont déjà des colonnes.
erreurs-etape-prise = Une autre étape porte déjà ce nom.
erreurs-etape-inconnue = Cette étape n'existe pas.

## Favoris
erreurs-favoris-aucune-note = Aucune note des favoris n'est choisie.
erreurs-favoris-pas-une-note-simple = Seule une note simple peut être la note des favoris.
erreurs-favoris-note-pas-favorite = La note des favoris ne se met pas elle-même en favori.
erreurs-favoris-fiche-sans-etoile = Une fiche du CRM n'a pas d'étoile : seul le CRM entier se met en favori.
erreurs-favoris-evenement-sans-etoile = Un événement d'un agenda 12 n'a pas d'étoile : seul l'agenda 12 entier se met en favori.

## Agenda 12
erreurs-pas-un-agenda-12 = cette note n'est pas un agenda 12
erreurs-pas-un-evenement-d-agenda-12 = cette note n'est pas un événement d'un agenda 12
erreurs-mois-inconnu = « { $mois } » n'est pas un mois : un nombre de 1 (janvier) à 12 (décembre) est attendu.
erreurs-pays-inconnu = « { $pays } » n'est pas un pays connu : un code sur deux lettres (FR, DE, US…) est attendu.
erreurs-colonnes-inconnues = « { $colonnes } » colonnes : la grille a 3, 4 ou 6 colonnes.
erreurs-evenement-disparu = Cet événement n'existe plus.
erreurs-evenement-deja-clos = Cet événement est déjà clos.
erreurs-evenement-pas-clos = Cet événement n'est pas clos.
erreurs-evenement-pas-un-evenement = Ce fichier n'est pas un événement d'un agenda 12.
erreurs-evenement-sans-titre = Cet événement n'a pas de titre.
erreurs-evenement-sans-mois = Cet événement n'a pas de mois lisible.
erreurs-titre-vide = Le titre est vide.
erreurs-titre-sur-une-ligne = Le titre tient sur une seule ligne.
erreurs-annee-hors-limites = L'année doit être comprise entre 1 et 9999.
erreurs-jour-inexistant = Ce jour n'existe pas dans ce mois.
erreurs-fin-sans-debut = La fin exige un jour de début.
erreurs-fin-avant-debut = La fin est avant le début.

## IN/OUT
erreurs-in-out-pas-active = L'IN/OUT n'est pas activé dans cet espace de travail.
erreurs-in-out-mois-futur = Un mois futur est refusé.
erreurs-in-out-mois-trop-ancien = Un mois d'avant { $annee } est refusé.
erreurs-in-out-mois-invalide = Le mois va de 1 à 12 et l'année s'écrit sur quatre chiffres.
erreurs-in-out-pas-un-in-ou-out = Cette note n'est ni un IN ni un OUT.
erreurs-in-out-disparu = Cet IN ou cet OUT n'existe plus.

## Inbox
erreurs-inbox-pas-activee = L'Inbox n'est pas activée dans cet espace de travail.
erreurs-inbox-texte-vide = Le texte est vide.
erreurs-inbox-fichier-refuse = « { $nom } » est refusé : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), les PDF et les fichiers .txt et .md.
erreurs-inbox-pas-un-element = Cette note n'est pas un élément de l'Inbox.
erreurs-inbox-disparu = Cet élément n'est plus dans l'Inbox.
erreurs-inbox-pas-un-texte = Cet élément n'est pas un texte.
erreurs-inbox-collage-refuse = Cet élément ne se colle pas ici : il reste dans l'Inbox. Une image ou un PDF se colle dans une note.

## Aide à l'écriture
erreurs-selection-trop-longue = la sélection dépasse { $limite } caractères : choisissez un passage plus court
erreurs-assistant-refus = le modèle d'Apple a refusé de traiter ce texte
erreurs-assistant-echec = l'aide à l'écriture a échoué : { $raison }
erreurs-apple-intelligence-materiel = ce Mac ne peut pas utiliser Apple Intelligence
erreurs-apple-intelligence-systeme-trop-ancien = Apple Intelligence demande macOS 26 ou plus récent
erreurs-apple-intelligence-desactive = Apple Intelligence n'est pas activé : Réglages Système, « Apple Intelligence et Siri »
erreurs-apple-intelligence-pas-pret = le modèle d'Apple Intelligence n'est pas encore prêt (téléchargement en cours ?) : réessayez plus tard
erreurs-assistant-introuvable = l'assistant d'écriture est introuvable : réinstallez l'application

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Saisie vocale : macOS 26 minimum
erreurs-saisie-vocale-moteur-introuvable = Le moteur de la saisie vocale est introuvable : réinstallez l'application.
erreurs-saisie-vocale-acces-refuse = La saisie vocale a besoin du micro et de la reconnaissance vocale.
erreurs-saisie-vocale-pas-de-micro = Aucun micro disponible.
erreurs-saisie-vocale-arretee = La saisie vocale s'est arrêtée.
erreurs-saisie-vocale-langue-non-prise-en-charge = Cette langue n'est pas prise en charge par la saisie vocale.
erreurs-saisie-vocale-telechargement-de-langue = Le modèle de la langue n'a pas pu être téléchargé : vérifiez la connexion, puis réessayez.
erreurs-saisie-vocale-deja-en-cours = La saisie vocale est déjà en cours.
erreurs-saisie-vocale-langue-verrouillee = Arrêtez la saisie vocale avant de changer de langue.
erreurs-raccourci-sans-ctrl-ni-cmd = Cette touche tape du texte : ajoutez Ctrl ou Cmd (avec Option ou Maj si vous voulez). Seules une touche de modificateur (Cmd, Option, Ctrl, Maj) et F1 à F12 servent seules.
erreurs-raccourci-sans-touche = Un raccourci demande une touche en plus des modificateurs : une lettre, un chiffre ou F1 à F12. Une touche de modificateur se prend seule, avec son côté (gauche ou droite).
erreurs-raccourci-touche-inconnue = Cette touche ne peut pas servir de raccourci : choisissez une touche de modificateur seule, F1 à F12, ou Ctrl ou Cmd avec une lettre, un chiffre ou F1 à F12.
erreurs-raccourci-trop-de-touches = Un raccourci ne porte qu'une touche en plus des modificateurs.
erreurs-raccourci-touche-fn = La touche Fn ne peut pas servir de raccourci : l'application ne la voit pas. Choisissez une autre touche.

## Claude Code
erreurs-claude-introuvable = Claude Code est introuvable : installez-le, puis rouvrez la colonne Claude Code
erreurs-claude-occupe = Claude répond déjà : attendez la fin de sa réponse ou arrêtez-la
erreurs-claude-arrete = la réponse de Claude a été arrêtée
erreurs-claude-sans-reponse = Claude Code s'est arrêté sans répondre : { $raison }
erreurs-claude-deconnexion-echouee = la déconnexion n'a pas abouti : réessayez, ou tapez « claude auth logout » dans le Terminal
erreurs-claude-connexion-echouee = la connexion n'a pas abouti : réessayez, ou tapez « claude auth login » dans le Terminal
erreurs-claude-pret = Claude Code est prêt, connecté à votre abonnement Claude
erreurs-claude-pas-installe = Claude Code n'est pas installé sur ce Mac : installez-le, tapez « claude auth login » dans le Terminal, puis rouvrez la colonne Claude Code
erreurs-claude-pas-connecte = Claude Code n'est pas connecté à votre abonnement Claude : cliquez sur « Se connecter », ou tapez « claude auth login » dans le Terminal puis rouvrez la colonne Claude Code
erreurs-claude-incompatible = Claude Code ne connaît pas { $option } : mettez-le à jour (tapez « claude update » dans le Terminal), puis rouvrez la colonne Claude Code
erreurs-claude-statut-inconnu = Claude Code n'a pas pu dire s'il est connecté : tapez « claude auth status » dans le Terminal pour voir ce qui ne va pas
erreurs-codex-introuvable = Codex est introuvable : installez-le, puis rouvrez la colonne Codex
erreurs-codex-occupe = Codex répond déjà : attendez la fin de sa réponse ou arrêtez-la
erreurs-codex-arrete = la réponse de Codex a été arrêtée
erreurs-codex-sans-reponse = Codex s'est arrêté sans répondre : { $raison }
erreurs-codex-deconnexion-echouee = la déconnexion n'a pas abouti : réessayez, ou tapez « codex logout » dans le Terminal
erreurs-codex-connexion-echouee = la connexion n'a pas abouti : réessayez, ou tapez « codex login » dans le Terminal
erreurs-codex-pret = Codex est prêt, connecté à votre compte ChatGPT
erreurs-codex-pas-installe = Codex n'est pas installé sur ce Mac : installez l'application ChatGPT ou Codex, tapez « codex login » dans le Terminal, puis rouvrez la colonne Codex
erreurs-codex-pas-connecte = Codex n'est pas connecté à votre compte ChatGPT : cliquez sur « Se connecter », ou tapez « codex login » dans le Terminal puis rouvrez la colonne Codex
erreurs-codex-statut-inconnu = Codex n'a pas pu dire s'il est connecté : mettez-le à jour, ou tapez « codex login status » dans le Terminal pour voir ce qui ne va pas

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = Claude Code n'est pas installé sur ce Mac : voyez la colonne Claude Code, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-claude-deconnecte = Claude Code n'est pas connecté à votre abonnement Claude : connectez-le dans la colonne Claude Code, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-claude-muet = Claude Code ne répond pas comme prévu : voyez la colonne Claude Code, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-liste-echec = Claude Code n'a pas donné la liste de ses serveurs MCP : { $raison }. Cliquez sur « Actualiser ».
erreurs-serveurs-mcp-codex-absent = Codex n'est pas installé sur ce Mac : voyez la colonne Codex, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-codex-deconnecte = Codex n'est pas connecté à votre compte ChatGPT : connectez-le dans la colonne Codex, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-codex-muet = Codex ne répond pas comme prévu : voyez la colonne Codex, puis cliquez sur « Actualiser ».
erreurs-serveurs-mcp-codex-liste-echec = Codex n'a pas donné la liste de ses serveurs MCP : { $raison }. Cliquez sur « Actualiser ».
erreurs-conversation-inconnue = la conversation à continuer est inconnue : commencez-en une nouvelle
erreurs-modele-codex-inconnu = ce modèle de Codex est inconnu : choisissez-en un autre
erreurs-nom-de-serveur-invalide = « { $nom } » n'est pas un nom de serveur MCP
erreurs-branchement-indisponible = brancher une IA n'est pas disponible

## Recherche par le sens
erreurs-question-vide = la question est vide : écrivez ce que vous cherchez
erreurs-index-indisponible = l'index de sens est indisponible ({ $raison }) : reconstruisez-le dans les réglages
erreurs-index-dimensions = un vecteur de { $trouvees } dimensions ne vient pas du modèle « { $modele } » ({ $attendues } dimensions)
erreurs-modele-absent = le modèle « { $modele } » n'est pas téléchargé : téléchargez-le dans les réglages
erreurs-modele-telechargement-echoue = le téléchargement du modèle « { $modele } » a échoué ({ $raison }) : vérifiez la connexion à Internet et l'espace libre sur le disque, puis réessayez
erreurs-modele-telechargement-interrompu = le téléchargement du modèle « { $modele } » a été interrompu : relancez-le quand vous voulez
erreurs-modele-fichier-refuse = le fichier « { $fichier } » du modèle « { $modele } » est refusé (taille ou somme de contrôle fausse) : relancez le téléchargement
erreurs-modele-suppression-echouee = la suppression du modèle « { $modele } » a échoué ({ $raison }) : vérifiez les droits sur le dossier des modèles
erreurs-modele-calcul-echoue = le calcul du sens a échoué ({ $raison }) : supprimez le modèle dans les réglages puis téléchargez-le de nouveau
erreurs-modele-de-sens-inconnu = modèle de sens inconnu : « { $nom } » ; ceux qui existent : « e5-small », « e5-large »
erreurs-langue-inconnue = langue de l'interface inconnue : « { $nom } »
erreurs-telechargement-deja-en-cours = le téléchargement du modèle « { $modele } » est déjà en cours : attendez qu'il se termine, ou annulez-le
erreurs-suppression-pendant-telechargement = le modèle « { $modele } » est en cours de téléchargement : annulez le téléchargement avant de le supprimer
erreurs-sens-modele-absent = le modèle « { $modele } » n'est pas téléchargé : téléchargez-le dans les réglages ; en attendant, seule la recherche par mots répond
erreurs-sens-pas-calcule = le sens des notes n'est pas encore calculé avec le modèle « { $modele } » : patientez quelques instants ; en attendant, seule la recherche par mots répond
erreurs-sens-echec = la recherche par le sens a échoué ({ $cause }) ; en attendant, seule la recherche par mots répond

## Export, impression, fenêtre, système
erreurs-export-indisponible = l'export n'est pas disponible
erreurs-export-non-choisi = l'emplacement « { $emplacement } » n'a pas été choisi dans la fenêtre d'enregistrement : rien n'est écrit
erreurs-presse-papiers-indisponible = le presse-papiers n'est pas disponible
erreurs-pdf-echec = le PDF n'a pas pu être écrit : { $raison }
erreurs-impression-echec = l'impression n'a pas pu commencer : { $raison }
erreurs-menu-echec = la barre des menus n'a pas pu être construite : { $raison }
erreurs-pas-une-adresse-web = « { $texte } » n'est pas une adresse web
erreurs-reglages-macos-pas-ouverts = les réglages de macOS ne se sont pas ouverts : { $raison }
erreurs-interne = erreur interne : { $raison }
erreurs-journal-technique-indisponible = le journal technique n'est pas disponible
