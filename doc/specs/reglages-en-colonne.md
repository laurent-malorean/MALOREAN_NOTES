# Réglages en colonne

Spécification fonctionnelle (30/11/2026), tirée du rapport d'audit de l'utilisateur (section « Réglages »). La maquette du rapport est une proposition d'allure, pas une capture : cette fonction n'ajoute aucun réglage et n'en retire aucun. Vocabulaire : « Catégorie de réglages », « Bouton segmenté », « Aperçu des réglages » (`doc/ontology.md`). Décision : fiche 0130.

## Ce qui change

- **Une colonne de catégories à gauche**, à la place des sept onglets en ligne, chacune avec son icône (le jeu d'icônes de l'application). Dans l'ordre : Affichage, Écriture, Favoris, Saisie vocale ; puis, sous le titre « Intelligence » : Claude, Index, Brancher une IA. Les parties de chaque catégorie sont celles des anciens onglets. Une catégorie de plus s'ajoute à la colonne sans rien déplacer. **Mise à jour du 02/12/2026** : « Journal technique » s'est ajoutée après « Saisie vocale » (fiche 0153, `doc/specs/journal-technique.md`) : la colonne compte huit catégories.
- **Une ligne par réglage** : le nom et l'aide à gauche, le contrôle à droite, un filet entre deux lignes. Les parties plus riches (liste des serveurs MCP, clé de connexion, barres de l'index, choix du raccourci…) gardent leur forme et prennent seulement le cadre de la nouvelle page.
- **Boutons segmentés** pour les choix courts, appliqués au clic : Apparence (Clair, Sombre, Système), Police, Largeur du texte. **Curseur** pour la taille du texte, à quatre crans (Petite, Moyenne, Grande, Très grande), le nom du cran dit à droite du curseur. La langue de l'interface reste une liste déroulante. Les autres réglages gardent leur contrôle d'avant.
- **Aperçu en direct**, en bas de la catégorie Affichage : un court extrait de note (un titre, une phrase avec un mot en gras) écrit dans la police, la taille et la largeur choisies ; il change dès qu'on touche à l'un de ces réglages.
- **Plus de bouton « Fermer »** : on ferme par Échap ou par la petite croix en haut à droite de la fenêtre (nom accessible « Fermer »). Les réglages s'appliquaient déjà tout de suite, rien ne se valide.
- **Le premier intertitre d'une page ne répète plus le nom de la catégorie** : le nom de la catégorie est le titre de la page, les intertitres qui suivent (« Langue », « Modèles »…) séparent les parties.
- **Fenêtre plus large** (56 rem au plus, contre 46) pour la colonne ; elle reste utilisable dans une fenêtre d'application de 900 px de large.

## Ce qui ne change pas

- Les réglages, leurs valeurs, leurs bornes, leur garde et leur effet immédiat.
- La dernière catégorie ouverte se rouvre ; les Favoris, l'index et les autres parties de l'interface ouvrent les Réglages sur leur catégorie.
- Au clavier : le focus est sur la fenêtre à l'ouverture, sans cadre ; le premier Tab va à la catégorie ouverte ; flèches haut et bas, Début et Fin changent de catégorie ; Tab suivant entre dans la page ; Échap ferme et rend le focus à ce qui l'avait avant.
- La fenêtre garde la même boîte sur toutes les catégories ; une page plus haute défile dans sa zone.
- Les couleurs : aucune couleur ni valeur de la palette n'est touchée.

## Parcours

1. Ouvrir les Réglages : la colonne montre sept catégories dont l'ouverte est marquée ; la page montre le nom de la catégorie en titre.
2. Cliquer « Saisie vocale » puis rouvrir les Réglages : on retombe sur « Saisie vocale ».
3. Dans Affichage, cliquer « Sans empattements » : le texte de l'aperçu et des notes change aussitôt ; déplacer le curseur d'un cran : la taille change ; cliquer « Large » : l'aperçu s'élargit.
4. Cliquer « Clair » : l'application passe en clair aussitôt, rien d'autre à valider.
5. Au clavier : Tab, flèche bas, flèche bas : la catégorie suivante est montrée, le focus reste dans la colonne ; Échap ferme.
6. Fenêtre de 900 px : colonne et page restent lisibles, la croix reste visible.

## Textes (six langues)

« Intelligence » (titre du groupe de la colonne), « Aperçu » (titre de l'aperçu), un titre de note et une phrase d'exemple (le mot en gras est entouré de `**`), et le nom accessible de la colonne (« Catégories des réglages »). Le reste vient du catalogue existant (« Fermer », les noms des catégories et des choix).
