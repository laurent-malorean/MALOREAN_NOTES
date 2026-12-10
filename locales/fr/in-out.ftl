# IN/OUT : l'entrée de la barre latérale, l'écran, la fenêtre d'ajout et de modification, les réglages. Clés : `in-out-…`.
# « IN/OUT », « IN », « OUT », « SMALL », « MEDIUM » et « LARGE » s'écrivent ainsi dans toutes les langues.

# Entrée de la barre latérale
in-out-entree-aide = Équilibrer ce qu'on apprend et ce qu'on produit

# Bande de l'écran
in-out-periode = Période
in-out-annee = Année
in-out-mois-glissants = { $nombre } mois
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Ajouter un IN (ce qu'on apprend)
in-out-ajouter-out-aide = Ajouter un OUT (ce qu'on produit)
in-out-plage-annee = Janvier à décembre { $annee }
in-out-plage-mois = { $debut } à { $fin } (mois en cours compris)

# Chiffres
in-out-points-in = Points IN
in-out-points-out = Points OUT
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Équilibre de la période
in-out-part-in = { $pourcent } % IN
in-out-part-out = { $pourcent } % OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } pt
       *[other] { $nombre } pts
    }

# Graphiques
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN et % OUT, mois par mois
in-out-barres-titre = Points IN et points OUT, mois par mois
in-out-courbe-vide = Mois sans IN ni OUT : aucun point
in-out-barres-vide = Mois sans IN ni OUT : aucune barre
in-out-bulle = { $mois } : { $valeur }

# Liste
in-out-liste-titre = Les IN et les OUT de la période
in-out-filtre = Filtre de la liste
in-out-filtre-tous = Tous
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in } % · { $out } %
in-out-a-un-lien = A un lien vers une note
in-out-vide = Aucun IN ni OUT sur cette période.
in-out-vide-rappel = Un IN, c'est ce qu'on apprend ; un OUT, ce qu'on produit.

# Fichiers illisibles
in-out-illisibles =
    { $nombre ->
        [one] 1 fichier illisible
       *[other] { $nombre } fichiers illisibles
    }, laissés de côté dans les chiffres :
in-out-illisible = { $chemin } : { $raison }
in-out-raison-title = titre absent
in-out-raison-size = taille absente ou invalide
in-out-raison-month = mois absent ou invalide
in-out-raison-year = année absente ou invalide
in-out-raison-future = mois futur

# Fenêtre d'ajout et de modification
in-out-titre-ajouter-in = Ajouter un IN
in-out-titre-ajouter-out = Ajouter un OUT
in-out-titre-modifier-in = Modifier un IN
in-out-titre-modifier-out = Modifier un OUT
in-out-sorte = IN ou OUT
in-out-sorte-in = ce qu'on apprend
in-out-sorte-out = ce qu'on produit
in-out-titre-exemple-in = Lire…
in-out-titre-exemple-out = Réaliser…, Écrire…, Sortir…
in-out-titre-obligatoire = Le titre est obligatoire.
in-out-taille = Taille
in-out-exemples-in = SMALL : un article · MEDIUM : une partie de livre · LARGE : un livre
in-out-exemples-out = SMALL : un article · MEDIUM : une fonction · LARGE : une application
in-out-mois-aide = Le mois en cours ou un mois passé ; les mois à venir ne sont pas proposés.
in-out-lien = Lien vers une note
in-out-facultatif = (facultatif)
in-out-aucune-note = Aucune note
in-out-choisir-une-note = Choisir une note…
in-out-retirer-le-lien = Retirer le lien
in-out-texte = Texte
in-out-supprime = « { $titre } » mis à la corbeille

# Réglages
in-out-activer = Activer l'IN/OUT
in-out-activer-aide = Ajoute l'écran IN/OUT à cet espace de travail. Le désactiver ne supprime aucun IN ni OUT.
in-out-poids = Poids de { $taille }
in-out-poids-aide = Les points d'un IN ou d'un OUT de cette taille. Le changer recalcule tout, passé compris.
in-out-poids-invalide = Un nombre entier de 1 à 100.
