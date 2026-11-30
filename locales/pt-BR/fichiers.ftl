# Les noms par défaut que l'application écrit dans les fichiers de l'utilisateur (fiche 0119). Clés : `fichiers-…`.
# Rust lit ce fichier (embarqué à la compilation, `crates/domain/src/default_names.rs`) : une valeur tient sur une
# seule ligne, sans paramètre ni `{ … }`. Le nom de fichier se déduit du texte (`Sans titre` donne `sans-titre`).
fichiers-sans-titre = Sem título
# Le nom du dossier du journal et celui du modèle dont part sa note du jour (fiche 0119).
fichiers-journal = Diário
# Les textes d'un reporting de la semaine (spécification `doc/specs/reporting-hebdomadaire.md`), écrits une fois dans le
# fichier, dans la langue de travail. Rust les lit comme les autres : une ligne chacun, sans `{ … }`. Les listes sont
# séparées par des espaces (aucun nom de jour ni de mois n'en contient). Les morceaux à remplir s'écrivent `<jour>`,
# `<mois>`, `<annee>`, `<date>`, `<debut>`, `<fin>`, `<semaine>`, `<jour-semaine>`.
# Les sept jours, du lundi au dimanche, et les douze mois, de janvier à décembre.
fichiers-reporting-jours = Segunda-feira Terça-feira Quarta-feira Quinta-feira Sexta-feira Sábado Domingo
fichiers-reporting-mois = janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro
# Les abréviations des mois dans le nom du fichier : trois lettres, une majuscule, sans accent.
fichiers-reporting-mois-abreges = Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez
# Le premier du mois ; les autres jours s'écrivent en chiffres.
fichiers-reporting-premier = 1º
# Une date sans année, une date avec année, le titre du reporting et le titre de la section d'un jour.
fichiers-reporting-date = <jour> de <mois>
fichiers-reporting-date-annee = <date> de <annee>
fichiers-reporting-titre = Semana <semaine>: de <debut> a <fin>
fichiers-reporting-section = <jour-semaine>, <date>
