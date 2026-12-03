# 0130 — Réglages en colonne : catégories, boutons segmentés, curseur, aperçu

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécification** : `doc/specs/reglages-en-colonne.md`. Remplace la présentation en onglets de l'écran de réglages (fiches 0094 et 0122 pour le reste, inchangées).

## Décision

- **Mot** : « catégorie de réglages » remplace « onglet des réglages » (« onglet » reste celui d'une note). Dans le code : `SETTINGS_CATEGORIES`, `placeInCategories`, `categoryMoved`, `openCategory`, `CATEGORY_SHOWN`, `ui/src/state/settings-categories.ts`, clés `reglages-categorie-*`. L'identifiant de chaque catégorie, et la clé de préférence `malorean.settings-tab`, gardent leur valeur : les préférences déjà gardées se retrouvent.
- **Colonne** : la liste des catégories est une liste d'onglets verticale (`role="tablist"`, `aria-orientation="vertical"`) et chaque page un `tabpanel` ; c'est le motif ARIA des colonnes de réglages. Flèches haut et bas, Début, Fin ; mêmes règles de focus qu'avant (fiche 0094). Le titre « Intelligence » est un intertitre de la colonne, hors de l'ordre de lecture des onglets (`role="presentation"`).
- **Fermeture** : plus de bouton « Fermer » en pied ; une croix (icône `close`, nom accessible `commun-fermer`) en haut à droite, placée après le contenu dans l'ordre du DOM pour garder « premier Tab = catégorie ouverte », et Échap. La fermeture reste celle du `dialog` natif (focus rendu à l'élément d'avant).
- **Contrôles** : `ChoiceField` gagne `control` (`list`, `segmented`, `slider`) ; seule la présentation change, les clés, valeurs et `settingChanged` sont ceux d'avant. Bouton segmenté = groupe de boutons radio natifs (`radiogroup`), curseur = `input type=range` à pas entiers sur l'indice du choix, `aria-valuetext` = nom du choix.
- **Aperçu** : un extrait de note dont la police, la taille et la largeur viennent des variables du thème que l'application pose déjà sur la racine (`--text-font`, `--text-size`, `--text-width`) : aucune règle de thème de plus, aucune couleur nouvelle. Le mot en gras du texte d'exemple s'écrit `**mot**` dans le catalogue.
- **Choix écartés** : un panneau « liste de liens + page » sans rôles d'onglets (perd le motif ARIA connu) ; copier les règles `data-font`/`data-text-size` du thème pour l'aperçu (doublon du thème).
- **Titre de la page** : le nom de la catégorie est un `h3` ; l'intertitre d'une partie qui porte le même nom est masqué (il restait dans le DOM : les tests et les lecteurs d'écran n'ont rien de plus ni de moins).
- **Icônes** : le jeu de l'application (`components/base/icon.ts`) gagne `palette`, `microphone` (repris de la barre de mise en forme), `star`, `claude` (les rayons de l'icône de Claude), `search` et `plug`.
