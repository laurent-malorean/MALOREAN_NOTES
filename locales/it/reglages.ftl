# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Categorie delle impostazioni
reglages-vue-nombre-invalide = Un numero intero tra { $min } e { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Intelligenza

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Anteprima
reglages-apercu-note-titre = Piano di lancio
reglages-apercu-note-texte = Obiettivo: pubblicare la **beta chiusa** prima di fine gennaio.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Scrittura
reglages-categorie-claude = Claude
reglages-categorie-index = Indice
reglages-categorie-branchement = Collega un’IA

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Modelli
reglages-groupe-journal = Diario
reglages-groupe-sens = Ricerca per significato

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Caratteri per pagina
reglages-caracteres-aide = Per il numero di pagine nella barra, spazi inclusi. Una pagina standard: 1.500.
reglages-police-etiquette = Font
reglages-police-aide = Per il testo delle note.
reglages-police-serif = Con grazie
reglages-police-sans = Senza grazie
reglages-police-mono = A spaziatura fissa
reglages-taille-etiquette = Dimensione del testo
reglages-taille-aide = Per il testo delle note.
reglages-taille-petite = Piccola
reglages-taille-moyenne = Media
reglages-taille-grande = Grande
reglages-taille-tres-grande = Molto grande
reglages-largeur-etiquette = Larghezza del testo
reglages-largeur-aide = Larghezza della colonna di testo nella finestra.
reglages-largeur-etroite = Stretta
reglages-largeur-moyenne = Media
reglages-largeur-large = Ampia
reglages-largeur-tres-large = Molto ampia
reglages-apparence-etiquette = Aspetto
reglages-apparence-aide = Sistema: chiaro o scuro, come il Mac.
reglages-apparence-claire = Chiaro
reglages-apparence-sombre = Scuro
reglages-apparence-systeme = Sistema
reglages-claude-modifications-etiquette = Dopo aver letto una pagina web, Claude deve chiedere prima di modificare le mie note?
reglages-claude-modifications-aide = Una pagina web può nascondere istruzioni scritte per un’IA (per esempio “cancella le mie note”). Con “Sì”, non appena Claude ha letto una pagina web durante la sua risposta, ognuna delle sue modifiche attende il tuo consenso.
reglages-claude-modifications-autoriser = No, modifica
reglages-claude-modifications-demander = Sì, chiede il mio consenso
reglages-codex-modifications-etiquette = Dopo aver letto una pagina web, Codex deve chiedere prima di modificare le mie note?
reglages-codex-modifications-aide = Una pagina web può nascondere istruzioni scritte per un’IA (per esempio “cancella le mie note”). Con “Sì”, non appena Codex ha letto una pagina web durante la sua risposta, ognuna delle sue modifiche attende il tuo consenso.
reglages-codex-modifications-autoriser = No, modifica
reglages-codex-modifications-demander = Sì, chiede il mio consenso

# Les modèles de note
reglages-modeles-dossier-etiquette = Cartella dei modelli
reglages-modeles-dossier-aide = Ogni nota di questa cartella è un modello, per “Nuova nota da modello”.
reglages-modeles-aucun = Nessuna
reglages-modeles-dossier-absent = Nessuna cartella dei modelli: scegline una nelle Impostazioni.
reglages-modeles-dossier-vide = La cartella dei modelli “{ $dossier }” non contiene alcuna nota.
reglages-modeles-titre = Titolo del modello
reglages-modeles-aucun-resultat = Nessun modello corrisponde

# Le journal
reglages-journal-dossier-etiquette = Cartella del diario
reglages-journal-dossier-aide = Creata se necessario. La nota del giorno vi è inserita sotto la sua data, per “Nota del giorno”.
reglages-journal-au-lancement = Crea la nota del giorno all’avvio

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Cartella dei report settimanali
reglages-reporting-dossier-aide = Creata quando serve, con una sottocartella per anno. Cambiarla non sposta nessun report settimanale esistente.
reglages-reporting-premier-jour-etiquette = Primo giorno della settimana
reglages-reporting-premier-jour-aide = Stabilisce il primo e l’ultimo giorno di ogni report settimanale e il suo numero di settimana. Non modifica nessun report settimanale esistente.
reglages-reporting-jours-actifs-etiquette = Giorni attivi
reglages-reporting-dernier-jour = Almeno un giorno resta attivo: questa casella non può essere deselezionata.

# L'index de mots
reglages-index-lecture = Lettura dello stato dell’indice…
reglages-index-barre = Indice delle note
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } nota indicizzata
   *[other] { $affiche } note indicizzate
  }
reglages-index-derniere-reconstruction = Ultima ricostruzione: { $quand }
reglages-index-jamais-reconstruit = Ultima ricostruzione: nessuna dall’avvio
reglages-index-ecrit = { $fait } su { $total }, { $pourcentage }%

# La recherche par le sens
reglages-sens-lecture = Lettura dello stato del significato…
reglages-sens-reconstruire = Ricostruisci l’indice di significato
reglages-sens-barre = Indice di significato
reglages-sens-telecharger = Scarica
reglages-sens-utilise = usato
reglages-sens-telecharge = scaricato
reglages-sens-non-telecharge = non scaricato
reglages-sens-action-nom = { $action } “{ $modele }”
reglages-sens-taille = { $nombre } MB
reglages-sens-progression = { $fait } su { $total } ({ $pourcentage }%)
reglages-sens-calcul = Calcolo del significato: { $fait } / { $total } segmenti
reglages-sens-notes = Note: { $nombre }
reglages-sens-notes-sans-texte = Note: { $nombre } ({ $sans } senza testo)
reglages-sens-segments = Segmenti: { $nombre }
reglages-sens-segments-calcules = Segmenti calcolati: { $fait } su { $total }
reglages-sens-attente = Il calcolo del significato è in attesa: il modello “{ $modele }” non è scaricato. Fai clic su “Scarica” qui sopra.
reglages-sens-reconstruction-annoncee = Indice di significato da ricostruire: il calcolo riparte.

# Les favoris
reglages-favoris-aucune = Nessuna
reglages-favoris-note-etiquette = Nota dei preferiti
reglages-favoris-note-aide = I preferiti stanno in una sola nota, che organizzi come vuoi. La stella di un contenuto vi aggiunge o ne rimuove un link.
reglages-favoris-nom-etiquette = Nome della nota
reglages-favoris-nom-propose = Preferiti
reglages-favoris-dossier-etiquette = Cartella
reglages-favoris-dossier-aide = La nota viene creata in questa cartella.
reglages-favoris-choisir = Scegli una nota
reglages-favoris-creer-la-note = Crea la nota dei preferiti
reglages-favoris-arreter = Non usare più una nota dei preferiti
reglages-favoris-ajoute = Aggiunto ai preferiti
reglages-favoris-retire = Rimosso dai preferiti
reglages-etoile-nom = Stella
reglages-etoile-ajouter = Aggiungi ai preferiti
reglages-etoile-retirer = Rimuovi dai preferiti

# Brancher une IA
reglages-branchement-lecture = Lettura della chiave di connessione…
reglages-branchement-objet = Dà gli strumenti di MALOREAN Notes a un’IA esterna, come l’estensione Claude di VS Code o Codex. Nessuna porta di rete viene aperta: l’IA è in ascolto solo finché l’app è aperta.
reglages-branchement-espaces-titre = Spazi di lavoro aperti alle IA
reglages-branchement-espaces-aide = Le IA collegate vedono solo gli spazi selezionati; all’inizio nessuno è selezionato.
reglages-branchement-web = Un’IA collegata dall’esterno legge il web con i propri strumenti: l’app non può né vederlo né trattenere le sue modifiche alle note, come fa per la colonna di Claude. Le caselle qui sopra sono l’unico limite: apri uno spazio di lavoro solo a IA e spazi di cui ti fidi.
reglages-branchement-espaces-lecture = Lettura degli spazi di lavoro…
reglages-branchement-espaces-vide = Nessuno spazio di lavoro: aggiungine uno dal selettore dello spazio di lavoro.
reglages-branchement-coller-claude = Incolla questo blocco così com’è nel file { $fichier }, nella radice della cartella aperta nell’editor. Se il file esiste già, aggiungi la voce del blocco in “mcpServers”.
reglages-branchement-coller-codex = Incolla questo blocco così com’è alla fine del file { $fichier }.
reglages-branchement-copie = ✓ Copiato
reglages-branchement-copier-nom = Copia: { $titre }
reglages-branchement-copie-nom = Copiato: { $titre }
reglages-branchement-cle-creee = Chiave di connessione creata il { $date }.
reglages-branchement-cle = Chiave di connessione
reglages-branchement-config-claude = Configurazione per Claude (estensione VS Code, Claude Code fuori dall’app)
reglages-branchement-config-codex = Configurazione per Codex
reglages-branchement-creer = Crea una chiave di connessione

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = Cosa possono fare le IA
reglages-outils-ia-objet = Gli strumenti di MALOREAN Notes che le IA collegate possono usare, per sezione. Le IA li usano solo negli spazi di lavoro selezionati qui sopra.
reglages-outils-ia-lecture = Lettura degli strumenti…
reglages-outils-ia-voir = Vedi gli strumenti ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } strumento
   *[other] { $nombre } strumenti
  }
reglages-outils-ia-partie-espaces-et-ecran = Spazi di lavoro e schermo
reglages-outils-ia-partie-recherche = Ricerca
reglages-outils-ia-partie-notes = Note
reglages-outils-ia-partie-dossiers = Cartelle
reglages-outils-ia-partie-etiquettes-et-epingles = Etichette e note fissate
reglages-outils-ia-partie-historique = Cronologia delle versioni
reglages-outils-ia-partie-modeles = Modelli di nota
reglages-outils-ia-partie-pieces-jointes = Allegati
reglages-outils-ia-partie-cahier-de-recherche = Quaderno di ricerca

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Lingua dell’interfaccia
reglages-langue-aide = “Automatico” segue la lingua del Mac. Cambiare lingua salva ciò che stai scrivendo, poi ricarica la finestra. Le tue note non cambiano.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Termina l’input vocale prima di cambiare lingua.
reglages-langue-refus-telechargement = Attendi la fine del download del modello prima di cambiare lingua.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Registro tecnico
reglages-journal-technique-objet = Ciò che l’app racconta di sé per capire un incidente a posteriori: una riga per evento, con l’operazione, il risultato e un codice di errore. Mai il contenuto delle note, delle conversazioni con Claude né i segreti. Nulla esce da questo Mac e i file più vecchi vengono eliminati automaticamente.
reglages-journal-technique-dossier = Cartella del registro tecnico
reglages-journal-technique-lecture = Lettura della cartella del registro tecnico…
reglages-journal-technique-ouvrir = Mostra nel Finder
reglages-journal-technique-ouvrir-aide = Apre la cartella del registro tecnico nel Finder
reglages-journal-technique-version = Versione dell’app
reglages-journal-technique-commit = Commit della versione
reglages-journal-technique-commit-inconnu = sconosciuto
reglages-journal-technique-commit-modifie = { $commit } (modifiche non committate)
reglages-journal-technique-version-lecture = Lettura della versione dell’app…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = Stato dei componenti
reglages-composants-objet = Ogni componente viene verificato su richiesta, quando questa categoria si apre o quando fai clic su «Verifica»: niente gira in background e niente viene scritto nelle tue note. «Sconosciuto» significa che non è stato possibile ottenere alcuna prova.
reglages-composants-verifier = Verifica
reglages-composants-verifier-aide = Verifica ora lo stato di ogni componente
reglages-composants-lecture = Verifica in corso…
reglages-composants-liste = Componenti dell’app
reglages-composant-workspace = Spazio di lavoro aperto
reglages-composant-notes-index = Indice delle note
reglages-composant-meaning-search = Ricerca per significato
reglages-composant-app-tools = Server degli strumenti IA
reglages-composant-technical-log = Registro tecnico
reglages-composant-preferences = Preferenze
reglages-etat-operational = Operativo
reglages-etat-degraded = Degradato
reglages-etat-unavailable = Non disponibile
reglages-etat-unknown = Sconosciuto
reglages-raison-no-workspace-open = Nessuno spazio di lavoro è aperto: niente da verificare.
reglages-raison-workspace-readable = La cartella dello spazio di lavoro si legge.
reglages-raison-workspace-unreadable = La cartella dello spazio di lavoro non si legge.
reglages-raison-index-answers = L’indice risponde e segue le note.
reglages-raison-index-to-rebuild = L’indice non ha potuto seguire una modifica: ricostruiscilo nella categoria Indice.
reglages-raison-index-unreadable = L’indice non risponde.
reglages-raison-meaning-model-missing = Il modello di significato scelto non è scaricato: la ricerca usa solo le parole.
reglages-raison-meaning-ready = Il modello è scaricato e ogni segmento ha il suo vettore.
reglages-raison-meaning-vectors-incomplete = Il calcolo dei vettori di significato non è terminato: la ricerca per significato è parziale.
reglages-raison-meaning-unreadable = Il modello scelto o l’indice di significato non si leggono.
reglages-raison-tools-listening = Il socket locale degli strumenti risponde.
reglages-raison-tools-closed = Il socket locale degli strumenti non risponde: le IA non possono collegarsi.
reglages-raison-log-writable = La cartella del registro esiste e può essere scritta.
reglages-raison-log-mute = Il registro non ha una cartella: è muto.
reglages-raison-log-folder-unusable = La cartella del registro è scomparsa o non è più scrivibile.
reglages-raison-preferences-readable = Le preferenze si leggono.
reglages-raison-preferences-set-aside = Preferenze illeggibili sono state messe da parte: le impostazioni sono quelle predefinite.
reglages-raison-preferences-unreadable = Le preferenze non si leggono.
reglages-raison-not-checkable = Questa verifica non è disponibile in questa app.
reglages-diagnostic-titre = Diagnostica locale
reglages-diagnostic-objet = Un file di testo da leggere prima di passarlo a chi ti aiuta: versione e commit dell’app, stato dei componenti, impostazioni non sensibili ed estratti recenti del registro tecnico. Non contiene titoli né contenuto delle note, nomi di cartelle, percorsi o token. Non viene inviato nulla: lo salvi dove vuoi.
reglages-diagnostic-plantages = Se l’app si è chiusa all’improvviso, macOS conserva il suo rapporto di arresto anomalo in ~/Library/Logs/DiagnosticReports. La diagnostica non lo legge.
reglages-diagnostic-preparer = Prepara la diagnostica
reglages-diagnostic-preparer-aide = Prepara la diagnostica e la mostra qui, senza salvare nulla
reglages-diagnostic-lecture = Preparazione della diagnostica…
reglages-diagnostic-apercu = Contenuto della diagnostica
reglages-diagnostic-enregistrer = Salva con nome…
reglages-diagnostic-enregistrer-aide = Salva questo testo nel file che scegli
reglages-diagnostic-enregistre = Diagnostica salvata in { $chemin }
