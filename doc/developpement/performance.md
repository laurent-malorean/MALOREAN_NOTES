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

Voir la section ci-dessous (remplie avec la première série valide) et `doc/developpement/performance-reference.json`.
