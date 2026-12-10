# 0183 — Relecture de la note sans perte : seul ce qui diffère est remplacé, une lecture dépassée est refaite

- **Date** : 2026-12-10
- **Statut** : acceptée (bug : annoter pendant une relecture de la note perdait l'annotation en attente)
- **Complète** la fiche 0014 (modifications faites hors de l'application).

## Contexte

- Annoter pendant que la note ouverte est relue (changement venu d'une autre application, étiquettes changées, entrée du cahier de recherche, version restaurée) perdait l'annotation en attente et le texte tapé dans sa carte ; validée juste avant la relecture, sa réponse de Rust était abandonnée. Le panneau se vidait le temps de la relecture, et une carte en modification se fermait alors que son annotation était toujours là.
- Deux causes. **La relecture remplaçait tout le texte de l'éditeur** : tout ce qui suit le texte par ses positions (annotation en attente, annotations lues, carte en modification, sélection) tombait dans la zone remplacée et disparaissait, même quand seul le titre avait changé. **Une lecture du disque partie avant un enregistrement et revenue après lui était montrée** : la version d'avant remplaçait l'annotation qu'on venait d'écrire, le temps que la surveillance annonce l'enregistrement.
- C'est la deuxième fois dans cette zone et cette famille (réponse de Rust appliquée sur un état qui a changé pendant qu'elle courait) : le 09/12, un changement venu d'ailleurs calculait les colonnes sur une copie lue avant d'attendre Rust et refermait une note ouverte entre-temps. La règle de `CLAUDE.md` impose de traiter la cause commune.

## Décision

1. **Une seule primitive pour remplacer le texte montré par un autre** : `differingPart` (`ui/src/state/external-change.ts`) rend le seul morceau qui diffère (début et fin communs gardés, jamais un caractère écrit sur deux coupé). La relecture (`editor.reload`) et le suivi d'une autre colonne quand ses changements ne correspondent plus (`follow`) ne remplacent que ce morceau. L'annotation en attente, les annotations lues, la carte en modification et la sélection suivent ce changement comme une frappe ailleurs.
2. **Contrôle automatique** : ESLint refuse, dans `ui/src/`, un changement qui remplace tout le texte (`{ from: 0, to: ….length, insert }`) ; une exception porte son motif (aujourd'hui un seul scénario d'essai, qui pose son texte de départ).
3. **Une lecture dépassée est refaite** : la relecture de la note (`followDisk`, seul chemin de toutes les relectures) retient l'empreinte connue au départ de la lecture ; si un enregistrement l'a changée avant la réponse, la réponse n'est pas montrée et la lecture est refaite.
4. **La carte en attente suit son passage** : quand le texte du passage en attente change (relecture, frappe), l'éditeur le redit et le panneau cite le nouveau passage à sa nouvelle place, sans recréer la carte : le texte tapé et le focus restent.

## Conséquences

- Rien de ce qu'on annote n'est perdu pendant une relecture ; une validation déjà partie est refaite une fois sur le texte relu (règle des gestes en retard, inchangée).
- Les autres gestes qui écrivent la note ouverte pendant qu'une relecture peut arriver (modifier ou supprimer une annotation, étiquettes, entrée du cahier, restauration d'une version, frappe) en profitent sans code propre : tous passent par la même relecture.
- Coût : une comparaison du début et de la fin des deux textes à chaque relecture, linéaire et négligeable pour des notes.
- Preuves : `ui/src/state/external-change.test.ts` (morceau qui diffère, émojis), `ui/src/editor/editor.browser.test.ts` (suivi d'une autre colonne), `ui/src/screens/note-pane-annotations.browser.test.ts` (réponses retardées ou inversées : relecture pendant l'écriture, avant la réponse de Rust, lecture dépassée, carte en modification), `annotations-panel-gestures.browser.test.ts` et `annotation-watch.browser.test.ts` (carte en attente) ; essai de l'application réelle : « Annotations : annoter pendant une relecture de la note, rien de perdu ».
