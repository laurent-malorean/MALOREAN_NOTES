# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = Nome di cartella non valido: “{ $nom }”
erreurs-nom-de-dossier-illisible = Il nome della cartella “{ $chemin }” non è leggibile
erreurs-emplacement-d-export-invalide = Posizione di esportazione non valida: “{ $emplacement }”
erreurs-empreinte-invalide = Impronta della nota non valida: “{ $empreinte }”
erreurs-nom-de-note-invalide = Nome di nota non valido: “{ $nom }”
erreurs-aucun-numero-libre = Nessun numero libero per “{ $nom }”: i numeri da 2 a { $dernier } sono tutti occupati
erreurs-version-invalide = Versione non valida: “{ $version }”
erreurs-jour-invalide = Giorno non valido: “{ $jour }” (atteso: AAAA-MM-GG)
erreurs-emplacement-vide = La posizione dello spazio di lavoro è vuota

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = Nessuno spazio di lavoro è aperto
erreurs-note-introuvable = La nota “{ $chemin }” non esiste
erreurs-nom-pris = Il nome “{ $chemin }” è già in uso
erreurs-renommage-titre-vide = Il titolo è vuoto
erreurs-fiche-renommee-dans-son-ecran = Il nome di un record del CRM si cambia nella sua schermata
erreurs-note-illisible = La nota “{ $chemin }” non è un testo leggibile (UTF-8): non viene aperta, per non rovinarla
erreurs-dossier-introuvable = La cartella “{ $chemin }” non esiste
erreurs-dossier-existe = Esiste già una cartella “{ $chemin }”
erreurs-dossier-dans-lui-meme = La cartella “{ $chemin }” non può essere spostata in sé stessa né in una delle sue sottocartelle
erreurs-dossier-fiches-protege = La cartella “{ $chemin }” contiene i record di un CRM (o gli eventi di un’agenda 12): segue il suo CRM, che la porta con sé quando viene rinominato, spostato o messo nel cestino
erreurs-dossier-fiches-reserve = La cartella “{ $chemin }” è riservata ai record del suo CRM (o agli eventi della sua agenda 12): nessun’altra nota né cartella vi entra
erreurs-dossier-deja-rempli-crm = Una cartella “{ $nom }” contiene già delle note: scegli un altro nome per il CRM
erreurs-dossier-deja-rempli-agenda = Una cartella “{ $nom }” contiene già delle note: scegli un altro nome per l'agenda 12
erreurs-fiche-reste-avec-son-crm = “{ $chemin }” è un record di un CRM (o un evento di un’agenda 12): resta nella cartella del suo CRM
erreurs-racine-fixe = Lo spazio di lavoro stesso non può essere né rinominato né spostato
erreurs-racine-pas-a-la-corbeille = Lo spazio di lavoro stesso non può essere spostato nel Cestino
erreurs-piece-jointe-refusee = “{ $type }” non può essere allegato a una nota: solo le immagini (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) e i PDF
erreurs-piece-jointe-trop-grande = Il file supera { $limite } MB: non può essere allegato a una nota
erreurs-piece-jointe-existe = Esiste già un allegato “{ $nom }”
erreurs-piece-jointe-introuvable = L’allegato “{ $nom }” non è stato trovato
erreurs-pas-une-piece-jointe = “{ $lien }” non è un allegato della nota
erreurs-piece-jointe-incomplete = Il file da allegare non è stato ricevuto per intero
erreurs-image-incomplete = L’immagine da salvare non è stata ricevuta per intero
erreurs-version-disparue = La versione del { $version } non esiste più
erreurs-stockage-indisponible = Archiviazione non disponibile: { $raison }
erreurs-index-non-ouvert = Non è stato possibile aprire l’indice di ricerca di questo spazio di lavoro (database occupato, permesso negato o errore del disco). Non è stato eliminato nulla e le tue note sono intatte; lo spazio di lavoro non è aperto. Riprova tra poco aprendolo di nuovo.

## Espaces de travail
erreurs-espace-nom-vide = Il nome dello spazio di lavoro è vuoto
erreurs-espace-introuvable = Nessuno spazio di lavoro si chiama “{ $nom }”
erreurs-espace-nom-pris = Esiste già uno spazio di lavoro chiamato “{ $nom }”
erreurs-espace-dossier-pris = Questa cartella è già lo spazio di lavoro “{ $nom }”
erreurs-espace-ouvert-a-garder = Lo spazio di lavoro “{ $nom }” è aperto: passa a un altro prima di rimuoverlo

## Types de contenu
erreurs-pas-une-carte-mentale = Questa nota non è una mappa mentale
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = Questo file non è un canvas
erreurs-canvas-invalide = Questo file non è un canvas valido: { $detail }
erreurs-pas-un-crm = Questa nota non è un CRM
erreurs-entree-pas-un-cahier = Questa nota non è un quaderno di ricerca
erreurs-entree-vide = La voce è vuota

## CRM
erreurs-fiche-disparue = Questo record non esiste più.
erreurs-reference-invalide = “{ $reference }” non è un riferimento valido
erreurs-couleur-inconnue = “{ $couleur }” non è un colore della tavolozza
erreurs-canal-inconnu = “{ $canal }” non è un canale
erreurs-colonne-inconnue = “{ $colonne }” non è una colonna di questo CRM
erreurs-nom-vide = Il nome è vuoto.
erreurs-nom-sur-une-ligne = Il nome sta su una sola riga.
erreurs-nom-de-fiche-pris = Un altro record ha già questo nome.
erreurs-texte-vide = Il testo è vuoto.
erreurs-texte-sur-une-ligne = Il testo sta su una sola riga.
erreurs-liste-a-cocher-disparue = Questa checklist non esiste più.
erreurs-element-disparu = Questo elemento non esiste più.
erreurs-commentaire-disparu = Questo commento non esiste più.
erreurs-etape-vide = Il nome della fase è vuoto.
erreurs-etape-sur-une-ligne = Il nome della fase sta su una sola riga.
erreurs-etape-trop-longue = Il nome della fase può avere al massimo { $maximum } caratteri.
erreurs-etape-nom-fixe = “{ $todo }”, “{ $done }” e “{ $cancel }” sono già colonne.
erreurs-etape-prise = Un’altra fase ha già questo nome.
erreurs-etape-inconnue = Questa fase non esiste.

## Favoris
erreurs-favoris-aucune-note = Nessuna nota dei preferiti è stata scelta.
erreurs-favoris-pas-une-note-simple = Solo una nota semplice può essere la nota dei preferiti.
erreurs-favoris-note-pas-favorite = La nota dei preferiti non si mette da sola tra i preferiti.
erreurs-favoris-fiche-sans-etoile = Un record del CRM non ha la stella: solo l’intero CRM si mette tra i preferiti.
erreurs-favoris-evenement-sans-etoile = Un evento di un’Agenda 12 non ha la stella: solo l’intera Agenda 12 si mette tra i preferiti.

## Agenda 12
erreurs-pas-un-agenda-12 = Questa nota non è un’Agenda 12
erreurs-pas-un-evenement-d-agenda-12 = Questa nota non è un evento di un’Agenda 12
erreurs-mois-inconnu = “{ $mois }” non è un mese: è atteso un numero da 1 (gennaio) a 12 (dicembre).
erreurs-pays-inconnu = “{ $pays }” non è un paese noto: è atteso un codice di due lettere (FR, DE, US…).
erreurs-colonnes-inconnues = “{ $colonnes }” colonne: la griglia ha 3, 4 o 6 colonne.
erreurs-evenement-disparu = Questo evento non esiste più.
erreurs-evenement-deja-clos = Questo evento è già concluso.
erreurs-evenement-pas-clos = Questo evento non è concluso.
erreurs-evenement-pas-un-evenement = Questo file non è un evento di un’Agenda 12.
erreurs-evenement-sans-titre = Questo evento non ha un titolo.
erreurs-evenement-sans-mois = Questo evento non ha un mese leggibile.
erreurs-titre-vide = Il titolo è vuoto.
erreurs-titre-sur-une-ligne = Il titolo sta su una sola riga.
erreurs-annee-hors-limites = L’anno deve essere compreso tra 1 e 9999.
erreurs-jour-inexistant = Questo giorno non esiste in questo mese.
erreurs-fin-sans-debut = La fine richiede un giorno di inizio.
erreurs-fin-avant-debut = La fine è precedente all’inizio.

## IN/OUT
erreurs-in-out-pas-active = IN/OUT non è attivato in questo spazio di lavoro.
erreurs-in-out-mois-futur = Un mese futuro è rifiutato.
erreurs-in-out-mois-trop-ancien = Un mese precedente al { $annee } è rifiutato.
erreurs-in-out-mois-invalide = Il mese va da 1 a 12 e l'anno si scrive con quattro cifre.
erreurs-in-out-pas-un-in-ou-out = Questa nota non è né un IN né un OUT.
erreurs-in-out-disparu = Questo IN o OUT non esiste più.

## Inbox
erreurs-inbox-pas-activee = La Inbox non è attivata in questo spazio di lavoro.
erreurs-inbox-texte-vide = Il testo è vuoto.
erreurs-inbox-fichier-refuse = «{ $nom }» è rifiutato: solo immagini (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), PDF e file .txt e .md.
erreurs-inbox-pas-un-element = Questa nota non è un elemento della Inbox.
erreurs-inbox-disparu = Questo elemento non è più nella Inbox.
erreurs-inbox-pas-un-texte = Questo elemento non è un testo.
erreurs-inbox-collage-refuse = Questo elemento non si può incollare qui: resta nella Inbox. Un'immagine o un PDF si incolla in una nota.

## Aide à l'écriture
erreurs-selection-trop-longue = La selezione supera { $limite } caratteri: scegli un passaggio più breve
erreurs-assistant-refus = Il modello di Apple ha rifiutato di elaborare questo testo
erreurs-assistant-echec = L’assistente di scrittura non è riuscito: { $raison }
erreurs-apple-intelligence-materiel = Questo Mac non può usare Apple Intelligence
erreurs-apple-intelligence-systeme-trop-ancien = Apple Intelligence richiede macOS 26 o successivo
erreurs-apple-intelligence-desactive = Apple Intelligence non è attivata: Impostazioni di Sistema, “Apple Intelligence e Siri”
erreurs-apple-intelligence-pas-pret = Il modello di Apple Intelligence non è ancora pronto (download in corso?): riprova più tardi
erreurs-assistant-introuvable = L’assistente di scrittura non è stato trovato: reinstalla l’app

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Input vocale: macOS 26 minimo
erreurs-saisie-vocale-moteur-introuvable = Il motore dell’input vocale non è stato trovato: reinstalla l’app.
erreurs-saisie-vocale-acces-refuse = L’input vocale ha bisogno del microfono e del riconoscimento vocale.
erreurs-saisie-vocale-pas-de-micro = Nessun microfono disponibile.
erreurs-saisie-vocale-arretee = L’input vocale si è interrotto.
erreurs-saisie-vocale-langue-non-prise-en-charge = Questa lingua non è supportata dall’input vocale.
erreurs-saisie-vocale-telechargement-de-langue = Non è stato possibile scaricare il modello della lingua: controlla la connessione, poi riprova.
erreurs-saisie-vocale-deja-en-cours = L’input vocale è già in corso.
erreurs-saisie-vocale-langue-verrouillee = Interrompi l’input vocale prima di cambiare lingua.
erreurs-raccourci-sans-ctrl-ni-cmd = Questo tasto digita testo: aggiungi Ctrl o Cmd (con Opzione o Maiusc, se vuoi). Solo un tasto modificatore (Cmd, Opzione, Ctrl, Maiusc) e da F1 a F12 funzionano da soli.
erreurs-raccourci-sans-touche = Una scorciatoia richiede un tasto in più oltre ai modificatori: una lettera, un numero o da F1 a F12. Un tasto modificatore si sceglie da solo, con il suo lato (sinistro o destro).
erreurs-raccourci-touche-inconnue = Questo tasto non può essere usato come scorciatoia: scegli un tasto modificatore da solo, da F1 a F12, oppure Ctrl o Cmd con una lettera, un numero o da F1 a F12.
erreurs-raccourci-trop-de-touches = Una scorciatoia ha un solo tasto oltre ai modificatori.
erreurs-raccourci-touche-fn = Il tasto Fn non può essere usato come scorciatoia: l’app non lo vede. Scegli un altro tasto.

## Claude Code
erreurs-claude-introuvable = Claude Code non è stato trovato: installalo, poi riapri la colonna Claude Code
erreurs-claude-occupe = Claude sta già rispondendo: attendi la fine della sua risposta o interrompila
erreurs-claude-arrete = La risposta di Claude è stata interrotta
erreurs-claude-sans-reponse = Claude Code si è fermato senza rispondere: { $raison }
erreurs-claude-deconnexion-echouee = L’uscita non è riuscita: riprova, oppure digita “claude auth logout” nel Terminale
erreurs-claude-connexion-echouee = L’accesso non è riuscito: riprova, oppure digita “claude auth login” nel Terminale
erreurs-claude-pret = Claude Code è pronto, collegato al tuo abbonamento Claude
erreurs-claude-pas-installe = Claude Code non è installato su questo Mac: installalo, digita “claude auth login” nel Terminale, poi riapri la colonna Claude Code
erreurs-claude-pas-connecte = Claude Code non è collegato al tuo abbonamento Claude: fai clic su “Accedi”, oppure digita “claude auth login” nel Terminale, poi riapri la colonna Claude Code
erreurs-claude-incompatible = Claude Code non conosce { $option }: aggiornalo (digita “claude update” nel Terminale), poi riapri la colonna Claude Code
erreurs-claude-statut-inconnu = Claude Code non ha potuto dire se ha effettuato l’accesso: digita “claude auth status” nel Terminale per vedere cosa non va
erreurs-codex-introuvable = Codex non si trova: installalo, poi riapri la colonna Codex
erreurs-codex-occupe = Codex sta già rispondendo: attendi la fine della risposta o interrompila
erreurs-codex-arrete = la risposta di Codex è stata interrotta
erreurs-codex-sans-reponse = Codex si è fermato senza rispondere: { $raison }
erreurs-codex-deconnexion-echouee = la disconnessione non è riuscita: riprova, o digita “codex logout” nel Terminale
erreurs-codex-connexion-echouee = l’accesso non è riuscito: riprova, o digita “codex login” nel Terminale
erreurs-codex-pret = Codex è pronto, collegato al tuo account ChatGPT
erreurs-codex-pas-installe = Codex non è installato su questo Mac: installa l’app ChatGPT o Codex, digita “codex login” nel Terminale, poi riapri la colonna Codex
erreurs-codex-pas-connecte = Codex non è collegato al tuo account ChatGPT: fai clic su “Accedi”, o digita “codex login” nel Terminale, poi riapri la colonna Codex
erreurs-codex-statut-inconnu = Codex non ha potuto dire se ha effettuato l’accesso: aggiornalo, o digita “codex login status” nel Terminale per vedere cosa non va

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = Claude Code non è installato su questo Mac: vedi la colonna Claude Code, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-claude-deconnecte = Claude Code non è collegato al tuo abbonamento Claude: collegalo nella colonna Claude Code, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-claude-muet = Claude Code non risponde come previsto: vedi la colonna Claude Code, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-liste-echec = Claude Code non ha fornito l’elenco dei suoi server MCP: { $raison }. Fai clic su “Aggiorna”.
erreurs-serveurs-mcp-codex-absent = Codex non è installato su questo Mac: vedi la colonna Codex, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-codex-deconnecte = Codex non è collegato al tuo account ChatGPT: collegalo nella colonna Codex, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-codex-muet = Codex non risponde come previsto: vedi la colonna Codex, poi fai clic su “Aggiorna”.
erreurs-serveurs-mcp-codex-liste-echec = Codex non ha fornito l’elenco dei suoi server MCP: { $raison }. Fai clic su “Aggiorna”.
erreurs-conversation-inconnue = La conversazione da continuare è sconosciuta: iniziane una nuova
erreurs-modele-codex-inconnu = Questo modello di Codex è sconosciuto: scegline un altro
erreurs-nom-de-serveur-invalide = “{ $nom }” non è un nome di server MCP
erreurs-branchement-indisponible = Collegare un’IA non è disponibile

## Recherche par le sens
erreurs-question-vide = La domanda è vuota: scrivi ciò che cerchi
erreurs-index-indisponible = L’indice di significato non è disponibile ({ $raison }): ricostruiscilo nelle Impostazioni
erreurs-index-dimensions = Un vettore di { $trouvees } dimensioni non proviene dal modello “{ $modele }” ({ $attendues } dimensioni)
erreurs-modele-absent = Il modello “{ $modele }” non è scaricato: scaricalo nelle Impostazioni
erreurs-modele-telechargement-echoue = Il download del modello “{ $modele }” non è riuscito ({ $raison }): controlla la connessione a Internet e lo spazio libero sul disco, poi riprova
erreurs-modele-telechargement-interrompu = Il download del modello “{ $modele }” è stato interrotto: riavvialo quando vuoi
erreurs-modele-fichier-refuse = Il file “{ $fichier }” del modello “{ $modele }” è rifiutato (dimensione o somma di controllo errata): riavvia il download
erreurs-modele-suppression-echouee = L’eliminazione del modello “{ $modele }” non è riuscita ({ $raison }): controlla i permessi sulla cartella dei modelli
erreurs-modele-calcul-echoue = Il calcolo del significato non è riuscito ({ $raison }): elimina il modello nelle Impostazioni, poi scaricalo di nuovo
erreurs-modele-de-sens-inconnu = Modello di significato sconosciuto: “{ $nom }”; modelli disponibili: “e5-small”, “e5-large”
erreurs-langue-inconnue = Lingua dell’interfaccia sconosciuta: “{ $nom }”
erreurs-telechargement-deja-en-cours = Il download del modello “{ $modele }” è già in corso: attendi che finisca, oppure annullalo
erreurs-suppression-pendant-telechargement = Il modello “{ $modele }” è in fase di download: annulla il download prima di eliminarlo
erreurs-sens-modele-absent = Il modello “{ $modele }” non è scaricato: scaricalo nelle Impostazioni; nel frattempo risponde solo la ricerca per parole
erreurs-sens-pas-calcule = Il significato delle note non è ancora calcolato con il modello “{ $modele }”: attendi qualche istante; nel frattempo risponde solo la ricerca per parole
erreurs-sens-echec = La ricerca per significato non è riuscita ({ $cause }); nel frattempo risponde solo la ricerca per parole

## Export, impression, fenêtre, système
erreurs-export-indisponible = L’esportazione non è disponibile
erreurs-export-non-choisi = La posizione “{ $emplacement }” non è stata scelta nella finestra di salvataggio: non viene scritto nulla
erreurs-presse-papiers-indisponible = Gli appunti non sono disponibili
erreurs-pdf-echec = Non è stato possibile scrivere il PDF: { $raison }
erreurs-impression-echec = Non è stato possibile avviare la stampa: { $raison }
erreurs-menu-echec = Non è stato possibile creare la barra dei menu: { $raison }
erreurs-pas-une-adresse-web = “{ $texte }” non è un indirizzo web
erreurs-reglages-macos-pas-ouverts = Le impostazioni di macOS non si sono aperte: { $raison }
erreurs-interne = Errore interno: { $raison }
erreurs-journal-technique-indisponible = Il registro tecnico non è disponibile
