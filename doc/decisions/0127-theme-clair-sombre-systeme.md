# 0127 — Apparence : Clair, Sombre, Système

Date : 30/11/2026. Spécification : `doc/specs/apparence.md`. Adapte le réglage d'apparence existant (`appearance`, onglet « Affichage ») ; ne crée aucun nouveau réglage.

## Décisions

- **Un seul mot, « Apparence »** : l'ontologie réserve « Thème » au fichier de couleurs (`ui/src/theme.css`) ; le réglage reste `appearance` dans le code et « Apparence » sur l'écran. Les trois choix s'appellent Clair, Sombre, Système (valeurs `light`, `dark`, `system`) ; « Automatique » disparaît de ce réglage (il reste pour le choix de la langue).
- **Défaut = Sombre** (`DEFAULT_SETTINGS.appearance`), pour une installation neuve et pour un réglage absent ou illisible.
- **Ancienne valeur gardée `auto` = `system`** : `loadSettings` la relit comme `system` (même sens : suivre le Mac) et la réécrit sous ce nom au lancement suivant. L'ancien défaut était `auto` et l'application gardait tous les réglages à chaque lancement : on ne peut pas distinguer un choix explicite de l'ancien défaut ; l'utilisateur déjà installé garde donc le comportement qu'il avait.
- **Pas de Rust** : l'apparence n'a jamais été dans `preferences.json` ; elle est gardée par le stockage de l'interface (`malorean.settings`), comme les autres réglages d'affichage, et lue avant tout par `entry.ts`.
- **Posé avant le premier affichage** : `entry.ts` charge `theme.css` et pose `data-appearance` (`startAppearance`) avant d'importer l'assemblage, d'après le réglage gardé et l'apparence du Mac ; `connectSettings` prend ensuite le relais et suit le Mac en direct pour « Système ».
- **Couleurs inchangées** : aucune valeur de la palette ni du thème n'est ajoutée ni modifiée. Le thème sombre a toutes les variables du clair, sauf quatre calculées (`color-mix`) à partir des autres, donc déjà sombres.
- **Feuille d'impression** : toujours claire (règle `.print-sheet` de `theme.css`, inchangée).

## Textes

`reglages-apparence-systeme` ajoutée aux six catalogues ; `reglages-apparence-claire` devient « Clair » en français et « Claro » en portugais (accord avec le nom du choix, plus avec « apparence ») ; l'aide du réglage dit « Système : clair ou sombre, comme le Mac. »
