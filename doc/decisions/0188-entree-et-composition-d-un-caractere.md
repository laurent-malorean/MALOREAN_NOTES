# 0188 — Entrée et ⌘Entrée ne valident rien pendant la composition d'un caractère

- **Date** : 2026-12-11
- **Statut** : acceptée (décision de l'agent chargé de la zone de saisie multiligne, dans le cadre de la fiche 0164 sur le design system)

## Contexte

Un accent par touche morte (⌥E puis E donne « é »), une méthode de saisie (japonais, chinois) **composent** un caractère : tant que la composition dure, la touche Entrée la termine. WebKit envoie aussi cette touche au champ. Selon le cas, il la marque `isComposing`, ou la dit hors composition avec un `keyCode` de 229, ou la fait arriver juste après `compositionend`.

Chaque écran gérait cela à sa façon, ou pas du tout. L'annotation regardait `isComposing` et le `keyCode` 229. Le cahier de recherche regardait seulement `isComposing`. Le champ « Écrire » de l'Inbox et la fenêtre d'action (fenêtre d'un IN ou d'un OUT) ne regardaient rien : ⌘Entrée pouvait ajouter ou enregistrer en pleine composition. Les champs à une ligne (titre d'une action du CRM, renommages, étiquettes, sélecteur…) validaient aussi à l'Entrée qui termine un accent. La même cause était donc revenue plusieurs fois, dans la même famille.

## Décision

- **Une seule règle, dans un composant de base** : `ui/src/components/base/composition.ts`.
  - `composingKey(event)` : la touche appartient-elle à une composition, d'après le seul événement (`isComposing` ou `keyCode` 229).
  - `watchComposition(element)` : suit les compositions d'un élément et de ce qu'il contient. Une touche y appartient pendant la composition, et de sa fin au prochain relâchement d'une touche ou à la perte du focus : c'est le cas WebKit où la touche arrive juste après `compositionend`.
- **Une zone de saisie multiligne commune** (`ui/src/components/assembled/multiline-input.ts`), seul point de création d'une zone de texte qui envoie par ⌘Entrée. Elle grandit avec son texte, va à la ligne à l'Entrée, envoie à ⌘Entrée hors composition, n'envoie pas une seconde fois tant que le premier envoi n'est pas fini, annule à Échap et n'envoie rien grisée. L'Inbox, le cahier de recherche, l'annotation et la fenêtre d'un IN ou d'un OUT l'emploient ; leurs logiques propres sont supprimées.
- **La fenêtre d'action** écarte toute touche de composition (`watchComposition` sur la fenêtre) : ni Échap ni ⌘Entrée n'y agissent pendant une composition, quel que soit le champ.
- **Tout champ à une ligne** qui réagit à Entrée écarte la composition par `composingKey`.
- **Contrôle automatique** : `scripts/controle-composition.sh`, dans la barrière, refuse un fichier de `ui/src/` qui réagit à Entrée sans `composingKey(`, `watchComposition(` ni `multilineInput(`. Les tests et les scénarios de l'essai sont exceptés. Les seules exceptions sont écrites avec leur motif dans `scripts/composition-exceptions.txt` (Entrée sur une carte, ou raccourci de CodeMirror, qui ne joue aucun raccourci pendant une composition) ; une exception périmée est refusée. Ses preuves : `scripts/test-controle-composition.sh`.

## Conséquences

- Taper « café » puis ⌘Entrée tout de suite n'ajoute rien si la composition n'est pas finie ; un second ⌘Entrée, après le relâchement de la touche, ajoute.
- Un geste de composition terminé par la perte du focus (clic ailleurs) ne laisse rien en attente.
- Un nouvel écran qui réagit à Entrée sans écarter la composition est refusé par la barrière.
