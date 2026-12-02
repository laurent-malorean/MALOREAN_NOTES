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

- **Liens entrants** : l'écran les demande à chaque ouverture et à chaque enregistrement d'une note, et le cas d'usage relit toutes les notes de l'espace par le magasin. Coût attendu : proportionnel au nombre de notes, à chaque ouverture.
- **Recherche par les mots** : pour un mot fréquent, la recherche lit le contenu complet de chaque résultat avant de couper à 100. Les mots de deux lettres passent par un balayage, pas par l'index.
- **Indexation initiale et reconstruction** : coût proportionnel à la taille totale des notes ; l'index de sens ajoute le calcul des vecteurs (lots de seize segments, modèle E5 petit).
- **Menu des liens** et **création d'une note** : lisent aussi toutes les notes.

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

- **Liens entrants : confirmé à 1 000 notes** (29,6 ms contre 0,1 ms pour ouvrir la note, à chaque ouverture et chaque enregistrement). À 10 000 notes aucun chiffre valide ; les deux séries polluées donnent toutes deux un ordre de la seconde et non du dixième de seconde, ce qui va dans le sens d'un coût proportionnel au nombre de notes, mais n'est pas une mesure. À confirmer machine calme.
- **Recherche par les mots, mot fréquent : confirmé.** 42,5 ms contre 1,4 ms pour un mot peu fréquent à 1 000 notes ; 129,8 ms contre 46,8 ms à 10 000 notes. Le mot de deux lettres (balayage du texte) coûte 33 ms à 1 000 notes ; à 10 000 notes, pas de chiffre valide.
- **Indexation initiale : proportionnelle**, 0,8 ms par note (0,79 s pour 1 000, 8,0 s pour 10 000). Pas de dérive visible.
- **Calcul des vecteurs de sens : le plus gros coût mesuré.** 193 s pour 1 000 notes et environ 36 minutes pour 10 000 (calculés), contre moins d'une seconde pour tout le reste de l'indexation. Il se paie une fois par note modifiée en tâche de fond.
- **Menu des liens et création d'une note** : 7,5 ms et 5,7 ms à 1 000 notes, pas de signal. À 10 000 notes, pas de chiffre valide.
- **Ouverture, listes, enregistrement à 1 000 notes** : tous sous 25 ms. Rien de lent.

Aucun budget n'est proposé : les cibles se décident ensuite, avec une série machine calme.
