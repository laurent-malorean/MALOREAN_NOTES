# 0196 — Les colonnes Claude Code et Codex s'ouvrent côte à côte

- **Date** : 2026-12-31
- **Statut** : acceptée. Remplace « une seule colonne d'assistant à la fois » de la fiche 0176.

## Contexte

Afficher la colonne Codex masquait la colonne Claude Code, et inversement, parce que les deux ensemble ne laissent pas assez de place à la note dans une fenêtre de 900 ou 1100 de large. Sur un grand écran, la place ne manque pas, et l'utilisateur veut suivre les deux assistants en même temps, comme dans VS Code.

## Décision

- **Chaque colonne s'ouvre et se ferme par son seul bouton** : aucune ne masque l'autre. Claude Code est à gauche, Codex à droite, au bord de la fenêtre.
- **Chacune garde sa largeur**, réglée par son bord gauche, sans changer celle de l'autre.
- **Aucun masquage automatique dans une fenêtre étroite** : c'est à l'utilisateur de choisir ce qu'il ouvre. Quand la place manque, les deux colonnes se resserrent à parts égales ; l'éditeur garde `--editor-beside-assistants-min-width` (16rem, ou 12 % de la fenêtre si c'est moins) et rien ne sort de la fenêtre. La règle est en CSS seul (`--content-tracks` de `.main-area`).

## Conséquences

- Dans une fenêtre où les colonnes sont déjà resserrées, tirer un bord pour élargir n'a pas d'effet : il faut masquer les panneaux latéraux, une colonne, ou agrandir la fenêtre.
- À 900 de large, panneaux latéraux montrés, les deux colonnes ouvertes sont à l'étroit : des textes y sont coupés. Accepté par l'utilisateur.
