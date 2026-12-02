# 0159 — Les liens entrants viennent de l'index : chaque note y garde les liens qu'elle écrit

- **Date** : 2026-12-02
- **Statut** : acceptée (accord de l'utilisateur le 02/12)
- **Remplace** la phrase « chaque demande relit toutes les notes » de la fiche 0016 pour les liens entrants (la résolution d'un lien par le titre et le reste de la fiche 0016 sont inchangés). Complète les fiches 0028 (index SQLite) et 0155 (banc de mesure).
- **Spécification** : `doc/format/espace-de-travail.md` (§ « Ce qui n'est pas dans l'espace de travail »), `doc/developpement/architecture.md`.

## Constat

L'écran demande les liens entrants d'une note à chaque ouverture et à chaque enregistrement. Le cas d'usage `NoteLinks` relisait toutes les notes de l'espace de travail à chaque demande : le banc de mesure (fiche 0155) a trouvé 29,6 ms à 1 000 notes, contre 0,1 ms pour ouvrir la note elle-même ; le coût est proportionnel au nombre de notes.

## Décision

1. **L'index garde les liens que chaque note écrit** (table `links` de l'index SQLite) : pour chaque note, ses cibles telles qu'écrites (`Courses`, `Vieux/Courses`, `Levures#0007`, `Plan.canvas`), chacune avec la **clé** de son nom. La règle de ce que « lie » un contenu est écrite une fois, dans le domaine (`written_targets` : tout le texte d'une note ; pour une action du CRM, ses notes liées, sa description et ses commentaires, spécification du CRM § 12) ; les deux adaptateurs de l'index (SQLite et mémoire) ne font que ranger ce que `indexed_links` leur donne.
2. **L'index ne garde jamais ce qu'un lien désigne.** Un lien désigne une note par son titre ; ce qu'il désigne change quand une autre note est créée, renommée, retitrée ou jetée (deux notes de même titre rendent le lien ambigu, qui ne désigne alors aucune des deux), sans que la note qui l'écrit ne change. Garder le résultat de la résolution demanderait de le recalculer pour tout l'espace à chaque changement de titre : l'index garde donc la cible écrite, et la résolution se fait à la demande.
3. **La clé** d'un nom : ses mots sans majuscule ni accent, séparés par une espace, précédés de `canvas:` pour un canvas. Un lien qui désigne un contenu porte toujours la clé de son nom (`link_keys` : le nom, le texte entier quand un titre contient un `/`, le cahier d'un lien vers une entrée). Deux contenus de même nom ont la même clé : la clé trouve les candidats, elle ne tranche pas. Un test affirme que tout lien qui désigne un contenu porte sa clé.
4. **Une demande de liens entrants** (`NoteLinks::backlinks(store, index)`) : (a) la note existe (`NoteStore::read`, mêmes erreurs qu'avant) ; (b) les résumés de toutes les notes viennent de l'index, d'où le titre et le type de chacune, et servent à bâtir le `LinkIndex` du domaine (la même résolution que le menu des liens et que l'écran) ; (c) `NoteIndex::links_by_key(clé de la note)` donne les seuls liens qui peuvent la désigner ; (d) chacune de ces cibles (une fois chacune) est résolue par `LinkIndex::resolve(...).designated()`, la note elle-même est écartée ; (e) le résultat est dans l'ordre de `sort_by_recent` (la plus récente d'abord, à date égale par chemin). Aucun fichier n'est relu, aucun texte de note n'est lu dans l'index.
5. **Format de l'index 10, migré sur place.** Le format passe de 9 à 10 (table `links`, index par clé et par note). Un index du format 9 n'est pas reconstruit : sa table des liens est créée et remplie, dans une transaction, d'après le texte que l'index garde de chaque note (aucun fichier relu) ; les notes, les segments et **les vecteurs de sens restent** (les recalculer coûte 193 s à 1 000 notes, environ 36 minutes à 10 000, fiche 0155). Une migration interrompue laisse la base au format 9. Un index d'un format plus ancien, d'un autre format ou sans l'une de ses tables est remplacé par un index vide que la mise à jour remplit, comme avant (fiche 0028).
6. **L'index suit les liens par les mêmes chemins que le reste de l'index**, sans code de plus : enregistrer, créer, renommer, déplacer (note ou dossier), jeter, restaurer, modification hors de l'application (surveillance) et « Reconstruire l'index » passent tous par `put` et `remove` de l'index, qui remplacent ou effacent d'un coup tout ce qu'il savait de la note, liens compris (la table `links` est liée à sa note et suit sa suppression). Chaque cas a son test dans `use_cases/note_links_follow_tests.rs`, y compris les deux effets indirects : une note de même titre qui apparaît rend ambigus les liens écrits par des notes qui n'ont pas changé, et un lien vers une note supprimée redevient valide à sa recréation.

## Ce qui ne change pas pour l'utilisateur

Résultats, tri, libellés (« Action · titre »), résolution par titre, par chemin, par nom de canvas et par numéro d'entrée, liens ambigus, actions du CRM : les tests de caractérisation écrits avant le changement passent avant et après. Les écritures de l'index restent celles de `put` et `remove` (une transaction SQLite chacune) ; aucune écriture de fichier de note n'est ajoutée (`scripts/controle-ecritures-de-notes.sh`, fiche 0150).

## Ce qui change (dit)

- **À date de modification égale**, l'ordre est celui des chemins (l'ordre de toutes les autres listes de l'application, `sort_by_recent`), et non plus celui du parcours des dossiers. Dates identiques à la seconde près : peu probable sur de vrais fichiers.
- **Une modification faite hors de l'application** n'est vue qu'une fois que la surveillance du dossier l'a relue dans l'index (comme la liste des notes et la recherche, avant d'être annoncée à l'écran), et non plus à la demande suivante. Si l'index n'a pas pu suivre, l'avertissement « index à reconstruire » le dit (fiche 0153).
- Les liens entrants d'une note que l'index ne connaît pas encore sont vides, sans erreur.

## Hors de cette fiche

La recherche d'un mot fréquent et le calcul des vecteurs de sens (fiche 0155) : aucune évolution décidée.

## Mesures

Voir `doc/developpement/performance.md` (section « Liens entrants : avant et après »).
