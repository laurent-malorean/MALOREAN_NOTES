# Performance : méthode de mesure, lecture des chiffres, suspects

Ce document décrit comment on mesure la performance de MALOREAN Notes, comment lire un rapport, et ce que les mesures disent (section « Chiffres »). Les choix du banc sont dans `doc/decisions/0155-banc-de-mesure-de-performance.md`. Il ne fixe aucun budget : les chiffres d'abord, les cibles ensuite (`doc/developpement/code.md`, section « Performance »).

## Ce que le banc mesure

Le banc est un exemple de la crate `infrastructure` (`crates/infrastructure/examples/mesure_performance/`). Il assemble les mêmes couches que l'ouverture d'un espace de travail dans l'application (fichiers, historique, favoris, index de mots qui tient l'index de sens à jour) avec les vrais adaptateurs, puis appelle les mêmes cas d'usage que les commandes de l'écran.

- Mesuré : ouverture de l'espace ; listes (notes d'un dossier, toutes les notes, comptes par dossier, étiquettes, notes d'une étiquette) ; lecture d'une note ; enregistrement d'une note ; création d'une note ; recherche par les mots (six requêtes : mot fréquent, mot peu fréquent, mot rare, mot absent, deux mots, mot de deux lettres) ; liens entrants d'une note ; menu des liens ; indexation initiale, incrémentale, sans changement, reconstruction ; recherche par le sens (chargement du modèle, calcul d'un lot, segments les plus proches, recherche complète, notes proches).
- Non mesuré : le pont Tauri, la conversion des réponses pour l'écran, la WebView, l'affichage, la mémoire, l'énergie, le GPU, les espaces de 100 000 notes.

## Les espaces de mesure

Deux espaces synthétiques, 1 000 et 10 000 notes, produits par un générateur déterministe (graine fixe). Aucune donnée de l'utilisateur, jamais `data_fake/`. Les notes ont quatre classes de taille (de 200 octets à 120 Ko), des dossiers sur un à trois niveaux, des étiquettes, des liens `[[titre]]` tous valides, quelques pièces jointes et quelques CRM avec leurs fiches. Une empreinte SHA-256 de tous les fichiers est épinglée par un test : si le générateur change, les références sont à refaire. Les espaces vivent dans un dossier dont le nom finit par `.noindex` (Spotlight ne les indexe pas), hors du dépôt, et sont effacés à la fin.

## Comment lancer

- `scripts/mesure-performance.sh --attendre-calme` : attend que la charge de la machine (moyenne sur une minute) passe sous 0,7 par cœur (30 minutes au plus), construit le banc en `release`, mesure 1 000 puis 10 000 notes, écrit le rapport.
- Options utiles, après `--` : `--tailles 1000` (une seule taille), `--passes 10`, `--passes-longues 3`, `--rapport FICHIER`, `--ecrire-reference FICHIER`, `--sens-complet` (calcule vraiment tous les vecteurs de sens avec le vrai modèle : long), `--garder`.
- Jamais dans la barrière de commit ni dans `./scripts/ci.sh --fonction`. À lancer à la demande, avant ou après une évolution qui touche une lecture de masse, sur une machine calme.

## Comment lire un rapport

- Le rapport Markdown est écrit hors du dépôt. Il commence par les conditions : commit (et modifications non commitées), date, processeur, cœurs, mémoire, système, versions de `rustc` et `cargo`, charge de la machine au départ et cinq processus les plus gourmands.
- Chaque mesure donne le **froid** (première passe du processus ; le cache de fichiers du système n'est pas vidé, il faudrait les droits de l'administrateur) puis le **chaud** (passes suivantes) : médiane, 95e centile au rang le plus proche (avec moins de vingt passes c'est le maximum), maximum, et la charge avant et après. Jamais de moyenne.
- Une mesure faite sous charge est fausse. Le banc l'écrit dans le rapport (charge au-dessus de 0,7 par cœur) : on refait la série plutôt que de citer ses chiffres.
- Le sens : la durée du calcul de tous les vecteurs est **calculée** d'après la médiane d'un lot de seize segments, et le rapport le dit ; la recherche se mesure sur des vecteurs synthétiques de même dimension.
- La référence (`performance-reference.json`) ne sert qu'à un avertissement imprimé : une médiane au-delà d'une fois et demie la référence et de plus de 5 ms. Ce n'est ni un seuil ni un contrôle de régression.

## Suspects de lenteur (à confirmer par les chiffres)

Relevés en lisant le code, pas encore chiffrés au moment de leur écriture :

- **Liens entrants** : confirmé puis corrigé (fiche 0159) : l'écran les demandait à chaque ouverture et à chaque enregistrement d'une note, et le cas d'usage relisait toutes les notes de l'espace. Ils viennent maintenant de l'index (voir « Liens entrants : avant et après »).
- **Recherche par les mots** : pour un mot fréquent, la recherche lit le contenu complet de chaque résultat avant de couper à 100. Les mots de deux lettres passent par un balayage, pas par l'index.
- **Indexation initiale et reconstruction** : coût proportionnel à la taille totale des notes ; l'index de sens ajoute le calcul des vecteurs (lots de seize segments, modèle E5 petit).
- **Menu des liens** : confirmé puis corrigé (fiche 0160) ; il ne relisait aucun fichier, mais le lien à écrire de chaque contenu parcourait tous les contenus (voir « Menu des liens : avant et après »). **Création d'une note** : lit les notes du dossier ; pas de signal.

## Chiffres

Première référence, mesurée le 2 décembre 2026 (commit 86cc4151, Apple M4, 10 cœurs, 32 Gio, macOS 26.6.1, `release`, graine 20261202). Les médianes sont des médianes de passes chaudes (neuf passes, soixante-douze pour les notes ; deux pour l'indexation et la reconstruction). Le froid est « premier passage du processus ».

### Conditions et validité

- La machine est partagée avec d'autres agents et d'autres CI : la charge n'est jamais descendue sous la limite visée (7,0 pour 10 cœurs, soit 0,7 par cœur). Trois séries complètes ont été jouées (14:07, 14:34 et 15:12). Seule la première est exploitable ; la deuxième (charge de 43 à 45, puis de 45 à 13) et la troisième (charge de 41 à 71) sont polluées et ne sont pas citées.
- Espace de 1 000 notes : charge de 7,7 à 8,0 pendant toute la série, soit légèrement au-dessus de la limite. Finder et `mds_stores` tournaient en tâche de fond. Chiffres **indicatifs** à quelques dizaines de pour cent près, valables pour l'ordre de grandeur.
- Espace de 10 000 notes : seules les mesures faites à une charge de 7,8 à 7,9 sont gardées (indexation initiale, ouverture de l'espace, listes, ouverture d'une note, recherche de mots fréquent, peu fréquent et rare). Les autres (recherche de deux mots et de deux lettres, enregistrement, liens entrants, menu des liens, création, indexation incrémentale, reconstruction, sens) ont été faites à une charge de 9,8 à 21 : **aucun chiffre n'est donné**. À refaire machine calme.
- `performance-reference.json` ne contient que les mesures gardées.

### Espace de 1 000 notes (4,2 Mo de texte)

- Ouverture de l'espace avec index à jour : 9 ms (médiane chaude), 10 ms à froid.
- Indexation initiale (ouverture sans index) : 789 ms. Reconstruction : 533 ms. Indexation d'une note changée hors de l'application : 5,6 ms. Mise à jour sans aucun changement : 4,6 ms.
- Listes : 0,6 à 0,7 ms pour toutes les notes, les comptes par dossier ou les étiquettes ; moins de 0,1 ms pour la racine et pour une étiquette.
- Ouverture d'une note : de 0,08 à 0,12 ms, quelle que soit sa taille (de 0,9 Ko à 77 Ko).
- Enregistrement d'une note : 5,6 ms (petite), 6,0 ms (moyenne), 6,7 ms (grande), 11,9 ms (très grande, 77 Ko) ; maximum 24,6 ms.
- Recherche par les mots : « projet » (mot fréquent) 42,5 ms ; deux mots fréquents 50,9 ms ; « du » (deux lettres, balayage du texte) 33,3 ms ; « zinzolin » (une note sur cent) 1,4 ms ; « quasar » (une note sur mille) 0,17 ms ; mot absent 0,03 ms.
- Liens entrants d'une note : 29,6 ms (maximum 34,9 ms). L'écran les demande à chaque ouverture et à chaque enregistrement. C'est 300 fois le coût d'ouverture de la note elle-même.
- Menu des liens : 7,5 ms. Création d'une note : 5,7 ms à la racine, 6,9 ms dans le dossier le plus peuplé.
- Sens : chargement du modèle 486 ms (une fois par session) ; vecteur d'une question 7,8 ms ; 200 segments les plus proches 6,8 ms (vecteurs synthétiques) ; recherche par le sens complète 19,7 ms (maximum 51,6 ms) ; notes proches 9,4 ms (maximum 29,6 ms).
- Calcul des vecteurs d'un lot de 16 segments avec le vrai modèle : 619 ms (médiane), soit environ 26 segments par seconde. Pour les 4 978 segments de cet espace : 193 s, **calculé** (312 lots) d'après cette médiane, non joué en entier.

### Espace de 10 000 notes (48,6 Mo de texte), mesures gardées

- Indexation initiale : 8,0 s. Ouverture de l'espace avec index à jour : 80 ms (117 ms à froid).
- Listes : 17,4 ms pour toutes les notes, 14,7 ms pour les étiquettes, 16,9 ms pour les comptes par dossier ; 0,3 à 1,8 ms pour un dossier ou une étiquette.
- Ouverture d'une note : de 0,21 à 0,24 ms, quelle que soit sa taille.
- Recherche par les mots : « projet » 129,8 ms ; « zinzolin » 46,8 ms ; « quasar » 2,9 ms.
- Sens : 56 639 segments, soit 3 540 lots de seize ; avec la médiane d'un lot mesurée à 1 000 notes (619 ms), le calcul complet prendrait environ 2 190 s (36 minutes), **calculé** et non joué.

### Ce que les chiffres disent des suspects

- **Liens entrants : confirmé** (29,6 ms à 1 000 notes contre 0,1 ms pour ouvrir la note, à chaque ouverture et chaque enregistrement ; 754 ms à 10 000 notes, mesure du 2 décembre en fin de journée, machine calme), **puis corrigé** par la fiche 0159 : 1,3 ms à 1 000 notes, 18 ms à 10 000 notes (section suivante).
- **Recherche par les mots, mot fréquent : confirmé.** 42,5 ms contre 1,4 ms pour un mot peu fréquent à 1 000 notes ; 129,8 ms contre 46,8 ms à 10 000 notes. Le mot de deux lettres (balayage du texte) coûte 33 ms à 1 000 notes ; à 10 000 notes, pas de chiffre valide.
- **Indexation initiale : proportionnelle**, 0,8 ms par note (0,79 s pour 1 000, 8,0 s pour 10 000). Pas de dérive visible.
- **Calcul des vecteurs de sens : le plus gros coût mesuré.** 193 s pour 1 000 notes et environ 36 minutes pour 10 000 (calculés), contre moins d'une seconde pour tout le reste de l'indexation. Il se paie une fois par note modifiée en tâche de fond.
- **Menu des liens et création d'une note** : 7,5 ms et 5,7 ms à 1 000 notes, pas de signal. À 10 000 notes (série du soir, machine calme) : le menu des liens 653 à 669 ms (signal : confirmé puis corrigé par la fiche 0160, voir plus bas), la création d'une note 14 ms.
- **Ouverture, listes, enregistrement à 1 000 notes** : tous sous 25 ms. Rien de lent.

### Liens entrants : avant et après (fiche 0159)

Mesure du 2 décembre 2026 (soir), Apple M4, 10 cœurs, 32 Gio, macOS 26.6.1, `release`, mêmes espaces générés (graine 20261202), même note de départ, 72 passes chaudes. Le « avant » est le binaire du banc construit sur le commit 775b3f8b (liens entrants relus dans tous les fichiers), le « après » celui du commit 60de5c14 (liens lus dans l'index). Les deux séries ont été jouées l'une après l'autre sur la même machine, un banc à la fois, aucune CI en cours. Le rapport du « avant » porte le commit 60de5c14 : le rapport écrit le commit du dépôt au moment de la mesure, pas celui du binaire.

- Charge de la machine : « avant » de 4,2 à 2,8 sur 10 cœurs (1 000 notes : 4,0 ; 10 000 notes : de 3,3 à 2,8) ; « après » de 1,9 à 2,2. Sous la limite visée (7,0) : les chiffres sont valides. Une première série « après », jouée juste après la CI à une charge de 6,2 à 6,4, donnait 1,26 ms (1 000 notes) et 20,6 ms (10 000 notes) : le même ordre de grandeur.
- 1 000 notes. Avant : 26,8 ms à chaud (froid 26,9 ms, 95e centile 27,9 ms, maximum 28,3 ms). Après : 1,32 ms à chaud (froid 1,35 ms, 95e centile 1,40 ms, maximum 1,50 ms).
- 10 000 notes. Avant : 754 ms à chaud (froid 749 ms, 95e centile 830 ms, maximum 877 ms). Après : 18,0 ms à chaud (froid 18,6 ms, 95e centile 20,0 ms, maximum 20,6 ms).
- Pour mémoire, la première référence (charge de 7,7 à 8,0) donnait 29,6 ms à 1 000 notes ; la série « avant » de ce soir, plus calme, 26,8 ms.
- Le coût d'une demande n'est plus proportionnel au nombre de notes lues dans les fichiers : il n'en lit plus aucune. Il reste proportionnel au nombre de notes par la liste des résumés que l'index donne (titres, types) pour résoudre les liens : environ 1,3 ms pour 1 000 notes et 18 ms pour 10 000, soit 55 fois moins à 10 000 notes.
- Ce que la mesure ne dit pas : la note de départ du banc (la première des notes moyennes d'essai) n'a aucun lien entrant (« 0 résultats » avant comme après) ; l'équivalence des résultats est affirmée par les tests de caractérisation, pas par le banc.
- Le suivi des liens à l'écriture ne coûte pas de façon mesurable : enregistrement d'une note moyenne 6,0 ms avant, 6,2 ms après (1 000 notes) ; indexation initiale 398 ms avant, 408 ms après (1 000 notes), 6,06 s avant, 6,27 s après (10 000 notes, soit 3 % de plus) ; reconstruction 396 ms avant, 397 ms après (1 000 notes) ; mise à jour de l'index sans changement 3,8 ms avant et après (1 000 notes), 55 ms avant et après (10 000 notes).
- Nouveau chiffre : le **menu des liens** coûte 653 ms (avant) et 669 ms (après, même code) à 10 000 notes contre 6,4 ms à 1 000 notes : plus que proportionnel. Traité par la fiche 0160 (section suivante).

### Menu des liens : avant et après (fiche 0160)

Mesure du 2 décembre 2026 (soir), Apple M4, 10 cœurs, 32 Gio, macOS 26.6.1, `release`, mêmes espaces générés (graine 20261202), 9 passes chaudes. Le « avant » est le banc construit sur le code de la fiche 0159 (commit 9ca846e1), le « après » le banc construit avec la table des contenus par nom. Un banc à la fois, jamais deux séries en même temps.

- Charge de la machine : « avant » de 10,4 à 16,3 sur 10 cœurs, **au-dessus de la limite visée (7,0)** ; « après » (deuxième série) de 7,0 à 9,4, légèrement au-dessus aussi, autre agent au travail. Les chiffres sont **indicatifs** ; l'ordre de grandeur est sûr. Pour mémoire, la série calme de la fiche 0159 (charge de 2,8 à 3,3) donnait déjà 653 à 669 ms avant, à 10 000 notes.
- 1 000 notes. Avant : 6,33 ms à chaud (froid 6,74 ms, maximum 6,42 ms). Après : 2,65 ms à chaud (froid 2,79 ms, maximum 2,69 ms).
- 10 000 notes. Avant : 664 ms à chaud (froid 662 ms, 95e centile 687 ms). Après : 44,5 ms à chaud (froid 51,8 ms, 95e centile 48,3 ms) ; une première série « après » à charge de 7,5 à 8,6 donnait 55,9 ms ; une mesure détaillée à charge de 5,5 donnait environ 33 ms. Soit 15 fois moins à 10 000 notes.
- Où va le temps après la correction (10 000 notes, charge de 5,5, mesure ponctuelle avec des chronomètres posés puis retirés) : lecture des résumés dans l'index 9,5 ms, construction de la table des noms 9,3 ms, lien à écrire de chaque contenu 14 ms. Le coût est maintenant proportionnel au nombre de contenus : 1 000 notes, 2,65 ms ; 10 000 notes, 44,5 ms (17 fois plus pour 10 fois plus de notes, à la précision de la charge).
- Le filtrage de ce qui est tapé se fait côté écran sur la liste reçue : mesuré à 10 000 contenus dans Node (sans la WebView, hors du banc), de 10 ms (rien qui correspond) à 37 ms (plusieurs mots) par lettre. Ni le passage par le pont Tauri (10 000 lignes à convertir) ni l'affichage ne sont mesurés par le banc.
- Les liens entrants, les favoris et la résolution des liens d'une note passent par la même table : ils en profitent, sans nouveau chiffre.

Aucun budget n'est proposé : les cibles se décident ensuite, avec une série machine calme.
