# 0173 : les pièces jointes se comparent comme les notes

- **Date** : 2026-12-04
- **Statut** : acceptée (décision de l'utilisateur, 04/12/2026)
- **Complète** les fiches 0146 (noms de notes) et 0172 (dossiers). Audit : `doc/developpement/audit-regles-metier.md`, « Pièces jointes : le même nom écrit autrement ».

## Constat

Un nom de note se comparait sans la casse ni la forme Unicode (`FileName::comparison_key`), un nom de pièce jointe par la seule casse ASCII (`AttachmentName::same_file_as`). `été.png` puis `ÉTÉ.png`, ou le même nom en forme composée puis décomposée (celle du Finder) : le Mac les confond, l'application ne voyait pas la collision, le second ajout était refusé (« nom déjà utilisé ») au lieu de recevoir un suffixe. Sur un volume qui distingue la casse, le stockage laissait même `mer.png` à côté de `Mer.PNG` (test `a_name_taken_with_another_case_is_never_overwritten`).

## Décision

- **Une seule clé de comparaison** : celle des noms de notes (`comparison_key_of`, domaine). `AttachmentName::comparison_key` l'applique au nom complet, extension comprise ; `same_file_as` la compare. Pas de seconde normalisation, pas de dépendance.
- **Suffixe** : format inchangé (`-2`, `-3`…, avant l'extension). Le nom ajouté garde sa graphie (`ÉTÉ-2.png`) ; le premier suffixe libre est cherché par la même comparaison (`été.png` et `ÉTÉ-2.PNG` présents : `-3`).
- **Une seule voie** : collage, glissement, fichier de l'espace et outil MCP `add_attachment` passent par `AttachFile` ; la règle n'est écrite qu'à cet endroit (l'écran ne la répète pas).
- **Stockage** : `write_attachment` refuse (`AttachmentAlreadyExists`) un nom équivalent à une entrée du dossier, sur un volume qui distingue la casse comme sur celui qui l'ignore ; le lien dur sous le vrai nom reste la protection contre le nom identique. Rien n'est jamais écrasé.
- **Existant** : aucune migration ni renommage ; les pièces jointes présentes gardent leur nom et restent accessibles. La validation propre aux pièces jointes (caractères, longueur) reste distincte.

## Hors périmètre (non fait)

Déduplication par contenu, détection de deux fichiers distincts déjà présents (`Mer.PNG` et `mer.png` côte à côte sur un volume qui distingue la casse), gardien lexical, registre d'invariants. Le contrôle d'équivalence du stockage et l'écriture ne sont pas atomiques entre eux : deux ajouts simultanés de noms équivalents sur un volume qui distingue la casse pourraient coexister (le cas d'usage cherche le suffixe juste avant ; le disque du Mac, lui, refuse).

## Tests

- Domaine : table de comparaison (casse, composé/décomposé, noms et extensions différents), clé identique à celle des notes, suffixes (déjà occupé, plusieurs, noms à plusieurs points, trou dans la suite).
- Contrat du stockage joué sur le faux et sur le disque : un nom équivalent n'écrase jamais.
- Vrais adaptateurs sur un espace temporaire (`crates/infrastructure/tests/adapters/fs_attachment_case.rs`) : contenu de chaque pièce jointe, nombre et noms physiques, lien produit, collage et fichier de l'espace de travail, pièce jointe existante gardée. Joués aussi sur un volume APFS sensible à la casse (image disque temporaire).
- Écran (session) et outil MCP : même suffixe, même lien.
