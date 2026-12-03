# 0136 — Bulles d'aide

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécifications** : `doc/specs/bulles-d-aide.md`. Reprend la proposition « Icônes sans libellé » de la section « 5. Cohérence d'ensemble » du rapport d'audit de l'interface. Modifie les fiches 0038 (barre de mise en forme), 0064 (bloc d'outils d'affichage), 0085 (bouton des panneaux).

## Contexte

Les boutons-icônes n'avaient pour toute aide que l'attribut `title`, que macOS montre tard, sans mise en forme, et jamais au clavier. Le nom et le raccourci y étaient collés (« Gras (Cmd+B) »), ce qui interdit de les mettre en forme séparément.

## Décisions

- **Un mot : « bulle d'aide »** (`ui/src/components/base/tooltip.ts`). « Info-bulle » et « infobulle » disparaissent des documents et des commentaires.
- **Un seul module, branché une fois** : `connectTooltips(document)` écoute au niveau du document (`pointerover`, `pointerout`, `focusin`, `focusout`, `pointerdown`, `keydown`, `scroll`, `wheel`, en phase de capture). Aucun bouton n'est touché un par un, et un contrôle ajouté plus tard a sa bulle sans rien faire.
- **Convention nom / raccourci** : `title` porte le nom seul ; `data-shortcut` porte le raccourci, déjà écrit en symboles du Mac. L'aide `setHelp(élément, nom, raccourci)` de `tooltip.ts` écrit les deux (et retire `data-shortcut` sans raccourci). Le raccourci est lu dans `shortcutOf` (liste des commandes, `ui/src/state/commands.ts`) et écrit par `macSymbols` (`ui/src/state/voice-shortcut.ts`), les mêmes que la barre des menus et la palette. Rejeté : extraire le raccourci de « Nom (Cmd+B) » par une expression régulière (un nom peut contenir des parenthèses, et les symboles du Mac n'y sont pas) ; un attribut propre au nom (le `title` natif sert de repli sans le mécanisme).
- **Délai et focus** : 400 ms au survol, aucun délai au focus clavier (seulement quand le focus est visible, `:focus-visible` : un clic de souris n'en montre pas) ; un seul élément de bulle, réutilisé. Échap et toute frappe la ferment sans retenir la touche (un dialogue ouvert se ferme encore à Échap).
- **Dans un dialogue modal** (couche du dessus), la bulle est posée dans le dialogue ; ailleurs, dans `body`. Un observateur de mutations la retire si le contrôle est retiré ou caché.
- **`title` natif et nom accessible** : le `title` est retiré dès que le pointeur ou le focus arrive, et rendu à la sortie, pour que macOS ne montre pas sa bulle en double. Si le contrôle n'a ni texte ni `aria-label`, le nom d'aide devient son `aria-label` avant le retrait : le nom accessible ne se perd jamais.
- **Positionnement** : sous le contrôle, au-dessus s'il n'y a pas la place ; décalage horizontal pour rester dans la fenêtre (marge de 8 points), flèche en face du contrôle ; `position: fixed`, `pointer-events: none`.
- **Couleurs** : variables du thème, sans toucher à la palette des dix couleurs. Le fond est celui du texte du thème et le texte celui du fond du thème (bulle claire en sombre, foncée en clair) ; des variables `--tooltip-*` hors palette dans `ui/src/theme.css` (fond, texte, raccourci, écarts, rayon, largeur maximale, taille de la flèche) : la palette des dix couleurs n'est pas touchée.
- **Garde** : tout bouton sans texte visible doit avoir un nom d'aide (parcours qui monte l'interface, ouvre chaque écran et vérifie).
- **Inchangés** : actions, raccourcis, focus, sélection de l'éditeur. Les boutons à texte visible qui ont déjà un `title` complet (« Réglages (Cmd+,) » au catalogue) gardent leur texte : la bulle le montre tel quel, sans raccourci séparé.

- **Boutons-icônes qui n'avaient pas de nom d'aide** : le pli d'une branche de la carte mentale, les pastilles de couleur et le calendrier de la fenêtre d'une action du CRM (par `actionButton`, qui pose le `title` d'un bouton sans texte à lire). Le bouton qui masque la colonne Claude prend son raccourci de la liste des commandes ; sa clé de catalogue `claude-colonne-masquer-aide` (qui recopiait « Ctrl+Cmd+L ») disparaît.

## Conséquences

- Les tests et parcours qui lisaient `title === "Gras (Cmd+B)"` lisent maintenant le nom dans `title` et le raccourci dans `data-shortcut` (« ⌘B »).
- Une nouvelle commande avec raccourci affiche sa bulle en appelant `setHelp` ; un bouton-icône sans nom d'aide fait échouer le parcours d'inventaire.
