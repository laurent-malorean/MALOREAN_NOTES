# Inbox: the side entry and its counter, the screen, the text window, the full view, the settings.
# Keys: `inbox-…`. "Inbox" is written this way in every language (`commun-type-inbox`).

# Side entry
inbox-entree-aide = Quickly drop a text, a web address, an image or a PDF
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 item
       *[other] Inbox, { $nombre } items
    }

# Screen
inbox-elements =
    { $nombre ->
        [one] 1 item
       *[other] { $nombre } items
    }
inbox-ecrire = Write or paste: a text, a web address, an image, a PDF…
inbox-ecrire-nom = Write in the Inbox
inbox-ecrire-aide = Or drop images, PDFs, .txt or .md files here.
inbox-ajouter-aide = Add the text to the Inbox
inbox-vide = The Inbox is empty.
inbox-vide-rappel = Write or paste a text, a web address, an image or a PDF above, or drop files on this screen.
inbox-semaine = Week { $numero }
inbox-cette-semaine = this week
inbox-aujourd-hui = today, { $heure }
inbox-hier = yesterday, { $heure }
inbox-moment = { $date }, { $heure }

# Item card
inbox-sorte-texte = Text
inbox-sorte-adresse-web = Web address
inbox-sorte-image = Image
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Preview unavailable: the site could not be read.
inbox-ouvrir-aide = Open (Return)
inbox-supprimer-aide = Delete (⌫)
inbox-supprime = “{ $nom }” moved to the trash

# Cut and paste
inbox-couper-aide = Cut (⌘X)
inbox-coupe = Cut: paste it into a note (⌘V)
inbox-colle = Pasted from the Inbox.
inbox-colle-reste =
    { $nombre ->
        [0] Pasted from the Inbox. The Inbox is empty.
        [one] Pasted from the Inbox. 1 item left.
       *[other] Pasted from the Inbox. { $nombre } items left.
    }

# File drop
inbox-deposer = Drop into the Inbox
inbox-deposer-detail =
    { $nombre ->
        [one] 1 file · images, PDFs, .txt and .md files
       *[other] { $nombre } files · images, PDFs, .txt and .md files
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] The other file is added.
       *[other] The { $nombre } other files are added.
    }

# Unreadable items
inbox-illisibles =
    { $nombre ->
        [one] 1 unreadable item, left aside:
       *[other] { $nombre } unreadable items, left aside:
    }
inbox-raison-kind = kind missing or unknown
inbox-raison-added = time added missing or wrong
inbox-raison-address = address missing
inbox-raison-file = file missing or of another kind

# Full view
inbox-vue-en-grand = { $nom }, full size

# Settings
inbox-activer = Turn on the Inbox
inbox-activer-aide = Quickly drop a text, a web address, an image or a PDF, then file each item into a note by cutting and pasting it. Turning the Inbox off deletes no item.
inbox-dossier = Folder
inbox-dossier-aide = at the root of the workspace, cannot be changed
