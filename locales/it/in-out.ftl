# IN/OUT: la voce della barra laterale, la schermata, la finestra per aggiungere e modificare, le impostazioni. Chiavi: `in-out-…`.
# «IN/OUT», «IN», «OUT», «SMALL», «MEDIUM» e «LARGE» si scrivono così in tutte le lingue.

# Voce della barra laterale
in-out-entree-aide = Bilanciare ciò che si impara e ciò che si produce

# Banda della schermata
in-out-periode = Periodo
in-out-annee = Anno
in-out-mois-glissants = { $nombre } mesi
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Aggiungi un IN (ciò che si impara)
in-out-ajouter-out-aide = Aggiungi un OUT (ciò che si produce)
in-out-plage-annee = Da gennaio a dicembre { $annee }
in-out-plage-mois = Da { $debut } a { $fin } (mese in corso compreso)

# Cifre
in-out-points-in = Punti IN
in-out-points-out = Punti OUT
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Equilibrio del periodo
in-out-part-in = { $pourcent } % IN
in-out-part-out = { $pourcent } % OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } pt
       *[other] { $nombre } pt
    }

# Grafici
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN e % OUT, mese per mese
in-out-barres-titre = Punti IN e punti OUT, mese per mese
in-out-courbe-vide = Mese senza IN né OUT: nessun punto
in-out-barres-vide = Mese senza IN né OUT: nessuna barra
in-out-bulle = { $mois }: { $valeur }

# Elenco
in-out-liste-titre = Gli IN e gli OUT del periodo
in-out-filtre = Filtro dell'elenco
in-out-filtre-tous = Tutti
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in } % · { $out } %
in-out-a-un-lien = Ha un collegamento a una nota
in-out-vide = Nessun IN né OUT in questo periodo.
in-out-vide-rappel = Un IN è ciò che si impara; un OUT, ciò che si produce.

# File illeggibili
in-out-illisibles =
    { $nombre ->
        [one] 1 file illeggibile
       *[other] { $nombre } file illeggibili
    }, esclusi dalle cifre:
in-out-illisible = { $chemin }: { $raison }
in-out-raison-title = titolo assente
in-out-raison-size = dimensione assente o non valida
in-out-raison-month = mese assente o non valido
in-out-raison-year = anno assente o non valido
in-out-raison-future = mese futuro

# Finestra per aggiungere e modificare
in-out-titre-ajouter-in = Aggiungi un IN
in-out-titre-ajouter-out = Aggiungi un OUT
in-out-titre-modifier-in = Modifica un IN
in-out-titre-modifier-out = Modifica un OUT
in-out-sorte = IN o OUT
in-out-sorte-in = ciò che si impara
in-out-sorte-out = ciò che si produce
in-out-titre-exemple-in = Leggere…
in-out-titre-exemple-out = Realizzare…, Scrivere…, Pubblicare…
in-out-titre-obligatoire = Il titolo è obbligatorio.
in-out-taille = Dimensione
in-out-exemples-in = SMALL: un articolo · MEDIUM: una parte di un libro · LARGE: un libro
in-out-exemples-out = SMALL: un articolo · MEDIUM: una funzione · LARGE: un'applicazione
in-out-mois-aide = Il mese in corso o un mese passato; i mesi futuri non sono proposti.
in-out-lien = Collegamento a una nota
in-out-facultatif = (facoltativo)
in-out-aucune-note = Nessuna nota
in-out-choisir-une-note = Scegli una nota…
in-out-retirer-le-lien = Rimuovi il collegamento
in-out-texte = Testo
in-out-supprime = «{ $titre }» spostato nel cestino

# Impostazioni
in-out-activer = Attiva l'IN/OUT
in-out-activer-aide = Aggiunge la schermata IN/OUT a questo spazio di lavoro. Disattivarlo non elimina alcun IN né OUT.
in-out-poids = Peso di { $taille }
in-out-poids-aide = I punti di un IN o di un OUT di questa dimensione. Cambiarlo ricalcola tutto, passato compreso.
in-out-poids-invalide = Un numero intero da 1 a 100.
