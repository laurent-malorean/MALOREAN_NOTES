# 0138 — Écran principal : la bande du haut réduite, la mise en forme sous les onglets

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécification** : `doc/specs/ecran-principal.md`. Remplace, pour le contenu et la disposition de la bande du haut, les fiches 0072 (deux lignes), 0092 (outils centrés), 0116 (place libre) et la partie « outils » de 0098 ; la fiche 0038 (barre de mise en forme) change de place, pas d'actions. Reprend la première proposition (partie haute) de la section « 1. Écran principal » du rapport d'audit de l'interface.

## Contexte

La bande du haut portait dix-sept boutons-icônes sur trois blocs, plus la recherche, et se pliait en deux ou trois lignes. Elle restait pleine sur une carte mentale, un canvas ou un CRM. La barre des étiquettes occupait une rangée entière, vide ou non, avec un champ et un « + » qui faisaient la même chose. L'onglet actif ne se distinguait que par un fond.

## Décisions

- **La bande ne garde que six contrôles** : panneaux, note précédente et suivante, recherche, Focus, Plein écran, Claude. Une seule ligne : les requêtes de conteneur et les parcours qui mesuraient les lignes (`top-bar-rows`, `top-bar-spacing`, `top-bar-free-width`) disparaissent, remplacés par un parcours court (`top-bar`). La réserve gauche passe de 116 à 184 points (`--window-reserve`) pour loger deux boutons de plus. Aucune indication « ⌘K » : Cmd+K est le raccourci de « Lien ».
- **Précédent et suivant sont les flèches du parcours de l'onglet**, déplacées de l'en-tête de chaque colonne vers la bande (`ui/src/app/column-bars.ts`) : aucun mécanisme nouveau, elles appellent `walk` sur la colonne active. Toujours montrées, grisées sans parcours.
- **Une barre de mise en forme par colonne**, construite avec la colonne (`ui/src/screens/columns-view.ts`), sous ses onglets, montrée par la colonne elle-même quand elle montre une note écrite dans l'éditeur de texte (`Pane.editsNote()`, qui exclut carte mentale, canvas, CRM, fiche, agenda 12, événement, cahier en lecture). Une barre unique déplacée de colonne en colonne décalait le texte au moment du clic qui active une autre colonne ; une barre par colonne ne bouge jamais. Les boutons lancent les mêmes commandes sur la colonne active (un clic dans la barre d'une autre colonne l'active d'abord). `ui/src/app/format-bar.ts` disparaît : il n'y a plus rien à griser.
- **Plan et Machine à écrire perdent leur bouton** : leur état (appuyé ou non) était porté par un bouton unique, que des barres par colonne dupliqueraient ; ils restent au clavier, dans la palette et le menu Présentation. À signaler à l'utilisateur, qui peut demander de les remettre dans la barre de mise en forme.
- **« Enregistré » / « Enregistrement… »** : lecture de l'enregistrement automatique existant, sans nouveau mécanisme d'écriture. `createAutosave` appelle un `onIdle` quand plus rien n'attend ni ne court ; les notes partagées tiennent l'ensemble des enregistrements en attente et annoncent `activity(busy)` ; l'écran pose `data-saving` sur la zone principale, et chaque barre montre le texte qui correspond (CSS seule, aucune mise à jour barre par barre). Une écriture qui échoue reste « Enregistrement… » (l'enregistrement ne se rejoue pas seul) avec le message d'erreur déjà montré.
- **Étiquettes en une ligne** : le champ d'étiquettes (`tagField`) gagne une option `compact`, utilisée par la barre d'étiquettes des colonnes seulement ; la fenêtre d'une action du CRM et les projets du CRM gardent le champ d'avant. En mode compact : pastilles, puis « + étiquette » qui devient un champ au clic ; règles, liste proposée, couleurs et écriture par Rust inchangées. La ligne est plus basse (pastilles de 24 points, sans filet du bas).
- **Onglet actif** : trait d'accent de 2 points en haut (`--accent`), sans toucher à la palette.

## Conséquences

- Mots ajoutés ou changés à `doc/ontology.md` : barre de mise en forme (par colonne, sous les onglets), bande du haut, pilule de la barre, bloc d'outils d'affichage (trois boutons), champ d'étiquettes (mode compact), mention d'enregistrement.
- Clés du catalogue : `ecriture-enregistre`, `ecriture-enregistrement`, `etiquettes-nouvelle` ajoutées dans les six langues ; `ecriture-plan` et `ecriture-machine-a-ecrire` retirées si plus rien ne les utilise.
- Les captures de la documentation qui montrent la bande, la barre d'étiquettes ou les onglets (README, `doc/specs/captures/…`) montrent l'ancien écran : à refaire.

## Contrôles

Tests d'écran de la bande, des barres de mise en forme, des étiquettes, des onglets et de l'enregistrement ; parcours Playwright (`window-bar`, `top-bar`, `format-bar`, `display-tools`, `tag-field`, `tags`, `columns`) ; scénarios de l'essai de l'application réelle ; contrôle du catalogue de textes.
