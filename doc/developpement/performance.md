# Performance : méthode de mesure, lecture des chiffres, suspects

Ce document décrit comment on mesure la performance de MALOREAN Notes, comment lire un rapport, et ce que les mesures disent (section « Chiffres »). Les choix du banc sont dans `doc/decisions/0155-banc-de-mesure-de-performance.md`. Il ne fixe aucun budget : les chiffres d'abord, les cibles ensuite (`doc/developpement/code.md`, section « Performance »).

## Ce que le banc mesure

Le banc est un exemple de la crate `infrastructure` (`crates/infrastructure/examples/mesure_performance/`). Il assemble les mêmes couches que l'ouverture d'un espace de travail dans l'application (fichiers, historique, favoris, index de mots qui tient l'index de sens à jour) avec les vrais adaptateurs, puis appelle les mêmes cas d'usage que les commandes de l'écran.

- Mesuré : ouverture de l'espace ; listes (notes d'un dossier, toutes les notes, comptes par dossier, étiquettes, notes d'une étiquette) ; lecture d'une note ; enregistrement d'une note ; création d'une note ; recherche par les mots (six requêtes : mot fréquent, mot peu fréquent, mot rare, mot absent, deux mots, mot de deux lettres) ; liens entrants d'une note ; menu des liens ; indexation initiale, incrémentale, sans changement, reconstruction ; recherche par le sens (chargement du modèle, calcul d'un lot, segments les plus proches, recherche complète, notes proches).
- Les seuils des opérations lentes du journal technique (fiche 0167 : ouverture d'un espace 10 s, reconstruction de l'index 30 s, recherche par les mots 1 s, enregistrement d'une note 500 ms) sont fixés au-dessus des chiffres de la section « Chiffres » ; si un chiffre de référence monte au-delà d'un seuil, le seuil se revoit (`crates/application/src/slow_operations.rs`).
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

Référence complète, mesurée le 2 décembre 2026 au soir (commit 950e90c4, Apple M4, 10 cœurs, 32 Gio, macOS 26.6.1, `release`, graine 20261202). Elle remplace la première référence du matin (commit 86cc4151), qui était faite sous charge et incomplète à 10 000 notes. Les médianes sont des médianes de passes chaudes (neuf passes, soixante-douze pour les notes, vingt-sept pour le sens ; deux pour l'indexation et la reconstruction). Le froid est « premier passage du processus ».

### Conditions et validité

- Charge de la machine : de 3,1 à 2,9 pendant la série de 1 000 notes, de 2,9 à 3,4 pendant celle de 10 000 notes, sur 10 cœurs. Sous la limite visée (7,0, soit 0,7 par cœur) : le banc n'a émis aucun avertissement, les chiffres sont valides.
- Une première série jouée juste avant, le banc se construisant en même temps, avait commencé à une charge de 14,7 : le banc l'a signalée, elle est écartée et n'est pas citée. Le banc construit, la série a été refaite machine calme, aucune autre CI ni aucun agent en cours.
- `performance-reference.json` contient toutes les mesures de cette série ; il ne sert qu'à l'avertissement imprimé du banc.
- Un seul passage par taille : la dispersion entre séries n'est pas mesurée. Les écarts de quelques pour cent entre deux séries ne signifient rien.

### Espace de 1 000 notes (4,2 Mo de texte)

- Ouverture de l'espace avec index à jour : 5,2 ms (médiane chaude), 6,0 ms à froid.
- Indexation initiale : 398 ms. Reconstruction : 375 ms. Indexation d'une note changée hors de l'application : 4,4 ms. Mise à jour sans aucun changement : 3,5 ms.
- Listes : 0,5 ms pour toutes les notes, les comptes par dossier ou les étiquettes ; 0,02 à 0,06 ms pour la racine, un dossier ou une étiquette.
- Ouverture d'une note : de 0,07 à 0,10 ms, quelle que soit sa taille (de 0,9 Ko à 77 Ko).
- Enregistrement d'une note : 5,0 ms (petite), 5,8 ms (moyenne), 6,5 ms (grande), 10,8 ms (très grande, 77 Ko) ; maximum 20,8 ms.
- Recherche par les mots : « projet » (mot fréquent) 32,2 ms ; deux mots fréquents 41,3 ms ; « du » (deux lettres, balayage du texte) 27,2 ms ; « zinzolin » (une note sur cent) 1,0 ms ; « quasar » (une note sur mille) 0,14 ms ; mot absent 0,03 ms.
- Liens entrants d'une note : 1,5 ms (maximum 1,6 ms), depuis l'index. Menu des liens : 2,5 ms. Création d'une note : 4,8 ms à la racine, 6,7 ms dans le dossier le plus peuplé.
- Sens : chargement du modèle 323 ms (une fois par session) ; vecteur d'une question 6,3 ms ; 200 segments les plus proches 4,4 ms (vecteurs synthétiques) ; recherche par le sens complète 12,3 ms ; notes proches d'une note 6,2 ms.
- Calcul des vecteurs d'un lot de 16 segments avec le vrai modèle : 485 ms (médiane), soit environ 33 segments par seconde. Pour les 4 978 segments de cet espace : 151 s, **calculé** (312 lots) d'après cette médiane, non joué en entier.

### Espace de 10 000 notes (48,6 Mo de texte)

- Ouverture de l'espace avec index à jour : 61 ms. Indexation initiale : 6,2 s. Reconstruction : 6,1 s. Indexation d'une note changée hors de l'application : 53 ms. Mise à jour sans aucun changement : 52 ms.
- Listes : 9,3 ms pour toutes les notes, 9,0 ms pour les comptes par dossier, 8,9 ms pour les étiquettes ; 0,2 à 0,9 ms pour la racine, un dossier ou une étiquette.
- Ouverture d'une note : de 0,13 à 0,15 ms, quelle que soit sa taille.
- Enregistrement d'une note : 5,0 ms (petite), 5,5 ms (moyenne), 6,9 ms (grande), 13,5 ms (très grande) ; maximum 22,4 ms.
- Recherche par les mots : « projet » 79,4 ms ; deux mots fréquents 91,3 ms ; « du » (deux lettres) 94,0 ms ; « zinzolin » 26,3 ms ; « quasar » 1,7 ms ; mot absent 0,04 ms.
- Liens entrants d'une note : 21,1 ms. Menu des liens : 37,3 ms. Création d'une note : 13,9 ms à la racine, 12,9 ms dans le dossier le plus peuplé.
- Sens : chargement du modèle 261 ms ; vecteur d'une question 6,6 ms ; 200 segments les plus proches 50,8 ms (vecteurs synthétiques) ; recherche par le sens complète 68,1 ms ; notes proches d'une note 71,4 ms.
- Calcul des vecteurs d'un lot de 16 segments avec le vrai modèle : 499 ms. Pour les 56 639 segments de cet espace (3 540 lots) : 1 767 s, soit environ 29 minutes et demie, **calculé** et non joué en entier.

### Ce que les chiffres disent des suspects

- **Liens entrants : corrigé** (fiche 0159) : 21 ms à 10 000 notes contre 754 ms avant la correction, 1,5 ms à 1 000 notes contre 26,8 ms.
- **Menu des liens : corrigé** (fiche 0160) : 37 ms à 10 000 notes contre 665 ms avant, 2,5 ms à 1 000 notes.
- **Recherche par les mots, mot fréquent : confirmé, sans gêne.** 32 ms contre 1,0 ms pour un mot peu fréquent à 1 000 notes ; 79 ms contre 26 ms à 10 000 notes. Le mot de deux lettres (balayage du texte) coûte 27 ms à 1 000 notes et 94 ms à 10 000 notes. Décidé le 2 décembre : rien à faire.
- **Indexation initiale et reconstruction : proportionnelles**, 0,4 ms par note à 1 000 notes (398 ms) et 0,6 ms par note à 10 000 notes (6,2 s) : un peu plus que proportionnel, sans dérive forte.
- **Calcul des vecteurs de sens : le plus gros coût mesuré.** 151 s pour 1 000 notes et environ 29 minutes et demie pour 10 000 (calculés), contre quelques secondes pour tout le reste de l'indexation. Il se paie une fois par note modifiée en tâche de fond. Décidé le 2 décembre : rien à faire.
- **Création d'une note** : 4,8 ms à 1 000 notes, 13,9 ms à 10 000 notes, pas de signal. **Enregistrement, ouverture, listes** : tous sous 25 ms à 10 000 notes, aucun signal.
- **Recherche par le sens à 10 000 notes** : 68 ms pour une recherche complète, 71 ms pour les notes proches d'une note ; la recherche des segments proches (51 ms) en est l'essentiel, avec des vecteurs synthétiques.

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

Mesure du 2 décembre 2026 (soir), Apple M4, 10 cœurs, 32 Gio, macOS 26.6.1, `release`, mêmes espaces générés (graine 20261202), 9 passes chaudes. Le « avant » est le banc construit avec le code du domaine du commit 9ca846e1 (liens parcourant tous les contenus), le « après » celui du commit de la fiche 0160. Les deux séries ont été jouées l'une après l'autre, un banc à la fois, aucune CI en cours.

- Charge de la machine : « avant » de 4,7 à 3,5 sur 10 cœurs, « après » de 4,7 à 3,4, sous la limite visée (7,0), aucun avertissement du banc : les chiffres sont valides.
- 1 000 notes. Avant : 6,33 ms à chaud (froid 6,46 ms, 95e centile 6,53 ms). Après : 2,67 ms à chaud (froid 2,74 ms, 95e centile 2,74 ms).
- 10 000 notes. Avant : 665 ms à chaud (froid 663 ms, 95e centile 672 ms). Après : 35,3 ms à chaud (froid 35,9 ms, 95e centile 36,4 ms). Soit 19 fois moins à 10 000 notes.
- Avant, dix fois plus de notes coûtaient 105 fois plus de temps (carré du nombre de contenus) ; après, 13 fois plus pour 10 fois plus de notes : le coût est proportionnel au nombre de contenus.
- Où va le temps après la correction (10 000 notes, mesure ponctuelle avec des chronomètres posés puis retirés, charge de 5,5) : lecture des résumés dans l'index 9,5 ms, construction de la table des noms 9,3 ms, lien à écrire de chaque contenu 14 ms.
- Séries antérieures, polluées (charge de 7,0 à 16,3), gardées pour mémoire : avant 664 ms, après de 44,5 à 55,9 ms à 10 000 notes. La série calme de la fiche 0159 donnait déjà 653 à 669 ms avant.
- Le filtrage de ce qui est tapé se fait côté écran sur la liste reçue : mesuré à 10 000 contenus dans Node (sans la WebView, hors du banc), de 10 ms (rien qui correspond) à 37 ms (plusieurs mots) par lettre. Ni le passage par le pont Tauri (10 000 lignes à convertir) ni l'affichage ne sont mesurés par le banc.
- Les liens entrants, les favoris et la résolution des liens d'une note passent par la même table : ils en profitent, sans nouveau chiffre.

Aucun budget n'est proposé : les cibles se décident ensuite, avec une série machine calme.
