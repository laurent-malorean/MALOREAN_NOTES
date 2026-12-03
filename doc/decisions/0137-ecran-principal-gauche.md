# 0137 — Écran principal, à gauche : la barre latérale et la liste des notes

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécification** : `doc/specs/barre-laterale-et-liste.md`. Reprend les maquettes 1d (barre latérale) et 1e (liste) de la section « 1. Écran principal » du rapport d'audit de l'interface. Modifie les fiches 0125 (repère de type) et 0102 (place de l'entrée « Favoris »).

## Contexte

La barre latérale mélangeait les niveaux (« Récentes » en blanc sans icône, « Étiquettes » en gris, « Favoris » avec une icône mais tout en bas, « Corbeille » et « Réglages » sans icône) et répétait le nom de l'espace de travail quatre fois (en tête, sur la racine, comme titre de la liste, en barre au pied). La liste des notes codait le type par une ligne de couleur que rien n'expliquait, et montrait une date sur chaque élément.

## Décisions

- **Ordre de la barre latérale** : sélecteur d'espace de travail (pastille, nom, ▾), Favoris et Récentes, « Dossiers » (titre et « + »), arbre, « Étiquettes » (titre), liste des étiquettes, pied (Corbeille, Réglages). Mot de l'ontologie : « entrée de la barre latérale » pour Favoris, Récentes, Corbeille et Réglages, qui ont **la même présentation** (icône du jeu `components/base/icon.ts`, nom, même taille et même couleur). Une seule icône ajoutée au jeu : l'engrenage (`settings`) ; étoile, horloge (`history`) et corbeille y étaient.
- **Un seul sélecteur d'espace de travail** : la barre du pied disparaît (son menu s'ouvrait au-dessus d'elle ; l'option correspondante de `connectWorkspaceSwitcher` disparaît aussi). Le nom accessible « Espace de travail : … » passe au sélecteur de tête. La pastille est un pseudo-élément (`data-initial`) : le texte du sélecteur reste le nom seul.
- **La racine s'appelle « Toutes les notes »** (clé `commun-toutes-les-notes`, six langues), dans l'arbre et comme titre de la liste. Elle ne liste que les notes posées à la racine, comme avant : le nom est celui de la maquette, la portée n'a pas changé (point à décider par l'utilisateur, voir la spécification § 5).
- **Compteurs de dossier calculés par Rust** : le cas d'usage `CountNotesByFolder` (couche application) compte, sur l'index, les notes de chaque dossier qui en contient ; commande `count_notes_by_folder` → `FolderCountItem { folder, count }`. L'écran la relit avec la liste des notes (`refreshList`) et à l'ouverture de l'espace de travail ; il garde le résultat dans `counts`. Le compte vaut ce que montre la liste en choisissant le dossier (notes directes, fiches d'un CRM des dossiers cachés comprises dans leur dossier caché, donc jamais montrées). Raison de ne pas tout compter côté interface : `list_all_notes` envoie le titre de chaque note, trop lourd à chaque enregistrement.
- **Étiquettes : pastille de couleur, sans « # »** dans la liste des étiquettes et dans les puces d'une note. Couleur : `tagColor` (la palette existante, somme des codes du nom modulo 10), la même que partout ; aucune couleur nouvelle, la palette est inchangée.
- **Liste des notes** : icône de type (`typeIcon` de `state/content-type.ts`, la même que la fenêtre de recherche), à la couleur de `TYPE_COLORS` ; le titre ; les étiquettes en puces. **La ligne de couleur et la date disparaissent de l'élément.** Le tri « Date de modification » garde son sens : il reste affiché au-dessus de la liste et ordonne toujours la liste (épinglées d'abord) ; on ne lit plus la date sur chaque ligne. Rien n'est ajouté à la place (la maquette n'a ni extrait ni date relative).
- **Mise en page** : une taille de texte commune de 14 px (`--side-row-text-size`) aux dossiers, aux entrées et aux étiquettes ; retraits des lignes de l'arbre un peu resserrés pour que « Toutes les notes » et les compteurs tiennent dans les 200 px de largeur par défaut de la barre latérale (la largeur par défaut ne change pas). Le raccourci de « Réglages » est un texte caché aux lecteurs d'écran : le nom du bouton reste « Réglages ».
- **Poignée de hauteur** : elle sépare l'arbre du seul bloc des étiquettes ; « Récentes » n'est plus dans le bloc du bas.
- **Inchangés** : sélection de dossier, plier et déplier, création, renommage, glisser-déposer, menus du clic droit, corbeille, focus au clavier, comportement de « Favoris » (ouvre la note des favoris), de « Récentes », de la liste (clic, Cmd+clic, glisser, menu, Effacer et Suppr, tri, épingle), noms accessibles.
- **Hors périmètre** : le « + Nouveau » et le tri en texte de la maquette de liste ; la fenêtre de recherche.

## Conséquences

- Captures de la documentation qui montrent l'ancien écran (à refaire par l'utilisateur ou une tâche à part) : celles de `doc/specs/captures/favoris/` (place de « Favoris »), du `README.md` et de tout écran complet pris avant le 30/11/2026.
- Un fichier de plus pour l'API : `FolderCountItem.ts` (type généré) et la commande `count_notes_by_folder` (retenue par aucun garde-fou : elle ne change rien).

## Contrôles

Tests Rust (`CountNotesByFolder`, session, commande avec le nom d'argument de l'interface), tests d'écran (mise en page, arbre et compteurs, liste, étiquettes, icône du jeu, sélecteur, poignée), test d'état (`counts`), parcours Playwright (dossiers, étiquettes, Favoris, Récentes, Corbeille, espaces de travail, poignée), contrôle du catalogue de textes (six langues, aucun texte en dur de plus).
