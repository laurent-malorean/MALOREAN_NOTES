# Les noms par défaut que l'application écrit dans les fichiers de l'utilisateur (fiche 0119). Clés : `fichiers-…`.
# Rust lit ce fichier (embarqué à la compilation, `crates/domain/src/default_names.rs`) : une valeur tient sur une
# seule ligne, sans paramètre ni `{ … }`. Le nom de fichier se déduit du texte (`Sans titre` donne `sans-titre`).
fichiers-sans-titre = Untitled
# Le nom du dossier du journal et celui du modèle dont part sa note du jour (fiche 0119).
fichiers-journal = Journal
# Les textes d'un reporting de la semaine (spécification `doc/specs/reporting-hebdomadaire.md`), écrits une fois dans le
# fichier, dans la langue de travail. Rust les lit comme les autres : une ligne chacun, sans `{ … }`. Les listes sont
# séparées par des espaces (aucun nom de jour ni de mois n'en contient). Les morceaux à remplir s'écrivent `<jour>`,
# `<mois>`, `<annee>`, `<date>`, `<debut>`, `<fin>`, `<semaine>`, `<jour-semaine>`.
# Les sept jours, du lundi au dimanche, et les douze mois, de janvier à décembre.
fichiers-reporting-jours = Monday Tuesday Wednesday Thursday Friday Saturday Sunday
fichiers-reporting-mois = January February March April May June July August September October November December
# Les abréviations des mois dans le nom du fichier : trois lettres, une majuscule, sans accent.
fichiers-reporting-mois-abreges = Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec
# Le premier du mois ; les autres jours s'écrivent en chiffres.
fichiers-reporting-premier = 1
# Une date sans année, une date avec année, le titre du reporting et le titre de la section d'un jour.
fichiers-reporting-date = <mois> <jour>
fichiers-reporting-date-annee = <date>, <annee>
fichiers-reporting-titre = Week <semaine>: from <debut> to <fin>
fichiers-reporting-section = <jour-semaine>, <date>
