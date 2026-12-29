# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Nascondi la colonna Claude Code
claude-nouvelle-conversation = Nuova conversazione
claude-nouvelle-conversation-aide = Nuova conversazione: apre una scheda di conversazione vuota; le altre conversazioni restano nelle loro schede
claude-message-placeholder = Il tuo messaggio per Claude
claude-message-etiquette = Messaggio per Claude
claude-saisie-hauteur = Altezza del campo del messaggio
claude-arreter = Interrompi
claude-arreter-aide = Interrompi la risposta
claude-envoyer = Invia
claude-envoyer-aide = Invia (Invio)
claude-verification = Verifica di Claude Code…
claude-travaille = Claude sta lavorando…
claude-reponse-arretee = Risposta interrotta
claude-autre-onglet-repond = Claude sta rispondendo in un’altra scheda di conversazione: attendi la fine della sua risposta, oppure interrompila da questa scheda, per inviare un messaggio qui.
claude-vide = Chiedi a Claude di leggere, creare o modificare le note di questo spazio di lavoro.
claude-echec = Claude non ha potuto rispondere: { $raison }
claude-notes-jointes-message = Note allegate: { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Note allegate (percorsi a partire dallo spazio di lavoro):
claude-consigne-autoriser-modifications = Autorizzo le modifiche trattenute dopo la lettura del web, solo per questa risposta: eseguile adesso.
claude-note-modifiee = Nota modificata:{ " " }
claude-note-ouvrir = Apri la nota
claude-garde-fou-web = Claude ha letto il web durante questa risposta: le sue modifiche alle note sono state trattenute, nel caso in cui una pagina web gli abbia passato di nascosto delle istruzioni. Autorizzare le sue modifiche?
claude-garde-fou-autoriser = Autorizza le sue modifiche
claude-garde-fou-autoriser-aide = Claude rifà le modifiche trattenute, solo per questa risposta

## Les onglets de conversation
claude-onglets-etiquette = Schede di conversazione
claude-onglets-defiler-gauche = Scorri le schede verso sinistra
claude-onglets-defiler-droite = Scorri le schede verso destra
claude-onglet-repond = Claude risponde
claude-onglet-titre-repond = { $titre } · Claude risponde
claude-onglet-fermer-arreter-aide = Interrompi la risposta e chiudi la scheda di conversazione
claude-onglet-fermer-aide = Chiudi la scheda di conversazione
claude-onglet-fermer-nomme = Chiudi la scheda di conversazione “{ $titre }”

## Le compte Claude
claude-compte-titre-verification = Account Claude · verifica…
claude-compte-titre-non-connecte = Account Claude · accesso non effettuato
claude-compte-titre-connecte = Account Claude · accesso effettuato
claude-compte-titre-nom = Account Claude · { $nom }
claude-compte-partout = L’account vale per tutto il Mac: cambiarlo qui lo cambia anche per Claude Code nel Terminale e in VS Code.
claude-compte-connecte = Accesso effettuato: Claude Code usa questo account, anche nel Terminale e in VS Code.
claude-compte-deconnecte = Uscita effettuata: Claude Code non ha più un account, nemmeno nel Terminale e in VS Code.
claude-compte-connexion-annulee = Accesso annullato.
claude-compte-deconnexion-en-cours = Uscita da Claude Code in corso…
claude-compte-changement-navigateur = Cambio di account: accedi al nuovo account nel browser che si è appena aperto…
claude-compte-connexion-navigateur = Accesso: completalo nel browser che si è appena aperto…
claude-compte-changement-en-cours = Cambio dell’account Claude in corso…
claude-compte-pendant-tour = Impossibile mentre Claude risponde
claude-compte-changer = Cambia account
claude-compte-changer-aide = Esci, poi accedi a un altro account Claude
claude-compte-deconnecter = Esci
claude-compte-deconnecter-aide = Esci da questo account Claude in Claude Code
claude-compte-connecter = Accedi
claude-compte-connecter-aide = Accedi a un account Claude in Claude Code, nel browser
claude-compte-menu-aide = Account Claude: cambia account, esci o accedi
claude-compte-navigateur-ferme = Il browser non si è aperto? Apri questo indirizzo:
claude-compte-copier-lien = Copia il link
claude-compte-annuler = Annulla l’accesso

## La carte des agents
claude-carte-agents-titre = Mappa degli agenti
claude-carte-agents-vide = Nessun sottoagente avviato in questa conversazione.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } sottoagente
       *[other] { $nombre } sottoagenti
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } sottoagente
       *[other] { $nombre } sottoagenti
    } · { $actifs } in corso
claude-agent-etat-en-cours = in corso
claude-agent-etat-termine = terminato
claude-agent-etat-en-erreur = in errore
claude-agent-etat-interrompu = interrotto
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } azione
       *[other] { $nombre } azioni
    }
claude-sous-agent = Sottoagente

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Lettura
claude-action-recherche = Ricerca
claude-action-ecriture = Scrittura
claude-action-modification = Modifica
claude-action-recherche-web = Ricerca sul web
claude-action-page-web = Pagina web
claude-action-artifact = Artifact
claude-action-outil-application = Strumento dell’app
claude-action-outil = Strumento
claude-action-etat-en-erreur = in errore
claude-action-etat-refusee = rifiutata
claude-action-etat-retenue = trattenuta

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Spazi di lavoro
claude-outil-search-notes = Ricerca nell’indice
claude-outil-search-by-meaning = Ricerca per significato
claude-outil-list-tags = Etichette
claude-outil-list-folders = Cartelle
claude-outil-linking-notes = Link in entrata
claude-outil-read-note = Lettura di una nota
claude-outil-read-canvas = Lettura di un canvas
claude-outil-list-templates = Modelli
claude-outil-list-versions = Cronologia
claude-outil-read-version = Lettura di una versione
claude-outil-create-note = Nuova nota
claude-outil-create-folder = Nuova cartella
claude-outil-rename-folder = Rinomina di una cartella
claude-outil-move-folder = Spostamento di una cartella
claude-outil-trash-folder = Cartella nel Cestino
claude-outil-create-note-from-template = Nota da modello
claude-outil-trash-note = Spostamento nel Cestino
claude-outil-rename-note = Rinomina
claude-outil-move-note = Spostamento
claude-outil-restore-version = Ripristino di una versione
claude-outil-replace-in-note = Modifica del testo
claude-outil-create-canvas = Creazione di un canvas
claude-outil-add-canvas-card = Nuova card del canvas
claude-outil-change-canvas-card = Modifica di una card del canvas
claude-outil-move-canvas-card = Spostamento di una card del canvas
claude-outil-resize-canvas-card = Ridimensionamento di una card del canvas
claude-outil-remove-canvas-card = Card del canvas rimossa
claude-outil-add-canvas-arrow = Nuova freccia del canvas
claude-outil-change-canvas-arrow = Modifica di una freccia del canvas
claude-outil-remove-canvas-arrow = Freccia del canvas rimossa
claude-outil-add-canvas-group = Nuovo gruppo del canvas
claude-outil-change-canvas-group = Modifica di un gruppo del canvas
claude-outil-add-tags = Aggiunta di etichette
claude-outil-remove-tags = Rimozione di etichette
claude-outil-pin-note = Fissaggio
claude-outil-unpin-note = Rimozione del fissaggio
claude-outil-add-favorite = Aggiunta ai preferiti
claude-outil-remove-favorite = Rimozione dai preferiti
claude-outil-list-favorites = Lettura dei preferiti
claude-outil-add-attachment = Allegato
claude-outil-create-research-notebook = Creazione di un quaderno di ricerca
claude-outil-add-entry = Aggiunta al quaderno
claude-outil-create-mind-map = Creazione di una mappa mentale
claude-outil-read-mind-map = Lettura di una mappa mentale
claude-outil-add-mind-map-child = Aggiunta di un nodo figlio
claude-outil-add-mind-map-sibling = Aggiunta di un nodo fratello
claude-outil-add-mind-map-root = Aggiunta di un nodo radice
claude-outil-edit-mind-map-node = Modifica di un nodo
claude-outil-color-mind-map-node = Colore di un nodo
claude-outil-move-mind-map-node = Spostamento di un nodo
claude-outil-delete-mind-map-node = Eliminazione di un nodo
claude-outil-create-crm = Creazione di un CRM
claude-outil-read-crm = Lettura di un CRM
claude-outil-create-crm-action = Nuova azione del CRM
claude-outil-change-crm-action = Modifica di un’azione del CRM
claude-outil-move-crm-action = Spostamento di un’azione del CRM
claude-outil-delete-crm-action = Azione del CRM nel Cestino
claude-outil-create-crm-person = Nuova persona del CRM
claude-outil-change-crm-person = Modifica di una persona del CRM
claude-outil-delete-crm-person = Persona del CRM nel Cestino
claude-outil-create-crm-company = Nuova azienda del CRM
claude-outil-change-crm-company = Modifica di un’azienda del CRM
claude-outil-delete-crm-company = Azienda del CRM nel Cestino
claude-outil-create-crm-project = Nuovo progetto del CRM
claude-outil-change-crm-project = Modifica di un progetto del CRM
claude-outil-delete-crm-project = Progetto del CRM nel Cestino
claude-outil-change-crm-stages = Modifica delle fasi di un CRM
claude-outil-viewed-note = Nota consultata
claude-outil-show-note = Nota mostrata

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } token
       *[other] { $nombre } token
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Scegli il modello di Claude e il livello di impegno
claude-reglages-defaut = Predefinito
claude-reglages-modele = Modello
claude-reglages-effort = Impegno
claude-modele-defaut = Modello predefinito
claude-modele-haiku = Haiku
claude-modele-sonnet = Sonnet
claude-modele-opus = Opus
claude-modele-fable = Fable
claude-effort-low = Low
claude-effort-medium = Medium
claude-effort-high = High
claude-effort-extra-high = Extra high
claude-effort-max = Max

## La barre de saisie : pastilles
claude-agents-pastille =
    { $nombre ->
        [one] ● { $nombre } agente
       *[other] ● { $nombre } agenti
    }
claude-agents-carte-montrer = Mostra la mappa degli agenti
claude-duree-reponse = Durata della risposta
claude-joindre-note = Allega una nota
claude-note-jointe-etiquette = Nota allegata:{ " " }
claude-note-retirer = Rimuovi “{ $titre }” dal messaggio

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Contesto { $pourcent }%
claude-contexte-bulle =
    Contesto della conversazione pieno al { $pourcent }%: { $utilise } token su { $taille } alla fine dell’ultima risposta.
    Più è pieno, più ogni messaggio consuma il limite di utilizzo; “Nuova conversazione” riparte da un contesto vuoto.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } g { $heures } h
claude-limite-expliquee = Limite di utilizzo del tuo abbonamento Claude, comunicato da Claude Code a ogni risposta.
claude-limite-proche = Limite vicino: oltre, Claude non risponde più fino all’azzeramento.
claude-limite-atteinte-aide = Limite raggiunto: Claude non risponde più fino all’azzeramento.
claude-limite-atteinte = Limite raggiunto
claude-limite-atteinte-delai = Limite raggiunto · { $delai }
claude-limite-session = Sessione { $pourcent }%
claude-limite-session-delai = Sessione { $pourcent }% · { $delai }
claude-limite-semaine = Settimana { $pourcent }%
claude-limite-semaine-delai = Settimana { $pourcent }% · { $delai }
claude-limite-session-remise = Sessione (5 ore): azzeramento avvenuto dall’ultima risposta.
claude-limite-session-utilisee = Sessione (5 ore): { $pourcent }% utilizzato, azzeramento tra { $delai }.
claude-limite-semaine-remise = Settimana (7 giorni): azzeramento avvenuto dall’ultima risposta.
claude-limite-semaine-utilisee = Settimana (7 giorni): { $pourcent }% utilizzato, azzeramento tra { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = I servizi che Claude può usare nella colonna Claude Code, oltre agli strumenti dell’app. Solo i server selezionati gli sono aperti.
claude-serveurs-lecture = Lettura dei server di Claude Code…
claude-serveurs-actualiser = Aggiorna
claude-serveurs-vide = Claude Code non conosce alcun server MCP esterno.
claude-serveurs-case-aide = Claude potrà usare tutti gli strumenti di questo server, compresi quelli che scrivono nel servizio (inviare un messaggio Slack, creare una pagina Notion…), senza chiedere nulla.
claude-serveurs-etat-connecte = Collegato
claude-serveurs-etat-a-connecter = Non collegato
claude-serveurs-etat-en-echec = Non riuscito
claude-serveurs-etat-introuvable = Non trovato
claude-serveurs-groupe-connectes = Collegati
claude-serveurs-groupe-a-connecter = Non collegati
claude-serveurs-groupe-en-echec = Non riusciti
claude-serveurs-groupe-introuvables = Non trovati
claude-serveurs-aide-connecteurs = Collegali nelle impostazioni dei connettori di claude.ai, poi fai clic su “Aggiorna”.
claude-serveurs-aide-terminal = Collegali nel Terminale: digita { $claude }, poi { $mcp }, poi fai clic su “Aggiorna”.
claude-serveurs-nombre =
    { $nombre ->
        [1] { $nombre } server
       *[other] { $nombre } server
    }
claude-serveurs-deplier =
    { $nombre ->
        [1] Mostra il server non selezionato
       *[other] Mostra i { $nombre } server non selezionati
    }
claude-serveurs-replier = Nascondi i server non selezionati

## Réglages : clé de branchement
claude-revocation-question = Revocare la chiave di connessione? Le IA collegate vengono scollegate subito; una nuova chiave non avrà nulla a che vedere con questa.
