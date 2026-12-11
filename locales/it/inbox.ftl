# Inbox: la voce della barra laterale e il suo contatore, la schermata, la finestra di un testo, la vista ingrandita, le impostazioni.
# Chiavi: `inbox-…`. «Inbox» si scrive così in tutte le lingue (`commun-type-inbox`).

# Voce della barra laterale
inbox-entree-aide = Lasciare in fretta un testo, un indirizzo web, un'immagine o un PDF
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 elemento
       *[other] Inbox, { $nombre } elementi
    }

# Schermata
inbox-elements =
    { $nombre ->
        [one] 1 elemento
       *[other] { $nombre } elementi
    }
inbox-ecrire = Scrivere o incollare: un testo, un indirizzo web, un'immagine, un PDF…
inbox-ecrire-nom = Scrivere nella Inbox
inbox-ecrire-aide = Oppure trascina qui immagini, PDF, file .txt o .md.
inbox-ajouter-aide = Aggiungi il testo alla Inbox
inbox-vide = La Inbox è vuota.
inbox-vide-rappel = Scrivi o incolla qui sopra un testo, un indirizzo web, un'immagine o un PDF, oppure trascina dei file su questa schermata.
inbox-semaine = Settimana { $numero }
inbox-cette-semaine = questa settimana
inbox-aujourd-hui = oggi, { $heure }
inbox-hier = ieri, { $heure }
inbox-moment = { $date }, { $heure }

# Scheda di un elemento
inbox-sorte-texte = Testo
inbox-sorte-adresse-web = Indirizzo web
inbox-sorte-image = Immagine
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Anteprima non disponibile: il sito non si è lasciato leggere.
inbox-ouvrir-aide = Apri (Invio)
inbox-supprimer-aide = Elimina (⌫)
inbox-supprime = «{ $nom }» spostato nel cestino

# Taglia e incolla
inbox-couper-aide = Taglia (⌘X)
inbox-coupe = Tagliato: incollalo in una nota (⌘V)
inbox-colle = Incollato dalla Inbox.
inbox-colle-reste =
    { $nombre ->
        [0] Incollato dalla Inbox. La Inbox è vuota.
        [one] Incollato dalla Inbox. Resta 1 elemento.
       *[other] Incollato dalla Inbox. Restano { $nombre } elementi.
    }

# Rilascio di file
inbox-deposer = Rilascia nella Inbox
inbox-deposer-detail =
    { $nombre ->
        [one] 1 file · immagini, PDF, file .txt e .md
       *[other] { $nombre } file · immagini, PDF, file .txt e .md
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] L'altro file è stato aggiunto.
       *[other] Gli altri { $nombre } file sono stati aggiunti.
    }

# Elementi illeggibili
inbox-illisibles =
    { $nombre ->
        [one] 1 elemento illeggibile, lasciato da parte:
       *[other] { $nombre } elementi illeggibili, lasciati da parte:
    }
inbox-raison-kind = tipo assente o sconosciuto
inbox-raison-added = momento di aggiunta assente o errato
inbox-raison-address = indirizzo assente
inbox-raison-file = file assente o di un altro tipo

# Vista ingrandita
inbox-vue-en-grand = { $nom }, ingrandito

# Impostazioni
inbox-activer = Attiva la Inbox
inbox-activer-aide = Lascia in fretta un testo, un indirizzo web, un'immagine o un PDF, poi riponi ogni elemento in una nota tagliandolo e incollandolo. Disattivare la Inbox non elimina alcun elemento.
inbox-dossier = Cartella
inbox-dossier-aide = alla radice dello spazio di lavoro, non modificabile
