# Inbox : l'entrée de la barre latérale et son compteur, l'écran, la fenêtre d'un texte, la vue en grand, les réglages.
# Clés : `inbox-…`. « Inbox » s'écrit ainsi dans toutes les langues (`commun-type-inbox`).

# Entrée de la barre latérale
inbox-entree-aide = Jeter vite un texte, une adresse web, une image ou un PDF
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 élément
       *[other] Inbox, { $nombre } éléments
    }

# Écran
inbox-elements =
    { $nombre ->
        [one] 1 élément
       *[other] { $nombre } éléments
    }
inbox-ecrire = Écrire ou coller : un texte, une adresse web, une image, un PDF…
inbox-ecrire-nom = Écrire dans l'Inbox
inbox-ecrire-aide = Ou glissez ici des images, des PDF, des fichiers .txt ou .md.
inbox-ajouter-aide = Ajouter le texte à l'Inbox
inbox-vide = L'Inbox est vide.
inbox-vide-rappel = Écrivez ou collez ci-dessus un texte, une adresse web, une image ou un PDF, ou glissez des fichiers sur cet écran.
inbox-semaine = Semaine { $numero }
inbox-cette-semaine = cette semaine
inbox-aujourd-hui = aujourd'hui, { $heure }
inbox-hier = hier, { $heure }
inbox-moment = { $date }, { $heure }

# Carte d'un élément
inbox-sorte-texte = Texte
inbox-sorte-adresse-web = Adresse web
inbox-sorte-image = Image
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Aperçu indisponible : le site ne s'est pas laissé lire.
inbox-ouvrir-aide = Ouvrir (Entrée)
inbox-supprimer-aide = Supprimer (⌫)
inbox-supprime = « { $nom } » mis à la corbeille

# Couper puis coller
inbox-couper-aide = Couper (⌘X)
inbox-coupe = Coupé : collez-le dans une note (⌘V)
inbox-colle = Collé depuis l'Inbox.
inbox-colle-reste =
    { $nombre ->
        [0] Collé depuis l'Inbox. L'Inbox est vide.
        [one] Collé depuis l'Inbox. 1 élément reste.
       *[other] Collé depuis l'Inbox. { $nombre } éléments restent.
    }

# Dépôt de fichiers
inbox-deposer = Déposer dans l'Inbox
inbox-deposer-detail =
    { $nombre ->
        [one] 1 fichier · images, PDF, fichiers .txt et .md
       *[other] { $nombre } fichiers · images, PDF, fichiers .txt et .md
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] L'autre fichier est ajouté.
       *[other] Les { $nombre } autres fichiers sont ajoutés.
    }

# Éléments illisibles
inbox-illisibles =
    { $nombre ->
        [one] 1 élément illisible, laissé de côté :
       *[other] { $nombre } éléments illisibles, laissés de côté :
    }
inbox-raison-kind = sorte absente ou inconnue
inbox-raison-added = moment d'ajout absent ou faux
inbox-raison-address = adresse absente
inbox-raison-file = fichier absent ou d'une autre sorte

# Vue en grand
inbox-vue-en-grand = { $nom }, en grand

# Réglages
inbox-activer = Activer l'Inbox
inbox-activer-aide = Jetez vite un texte, une adresse web, une image ou un PDF, puis rangez chaque élément dans une note en le coupant et en le collant. Désactiver l'Inbox ne supprime aucun élément.
inbox-dossier = Dossier
inbox-dossier-aide = à la racine de l'espace de travail, non modifiable
