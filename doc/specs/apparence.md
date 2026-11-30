# Apparence : Clair, Sombre, Système

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur. Vocabulaire : « Apparence » (`doc/ontology.md`) ; « Thème » reste le fichier qui réunit les couleurs, les polices et les tailles de lecture.

## Ce que voit l'utilisateur

- Dans les Réglages, catégorie « Affichage », le réglage « Apparence » propose trois choix, dans cet ordre : **Clair**, **Sombre**, **Système**.
- **Sombre est le choix par défaut** : pour une installation neuve et pour qui n'a encore rien choisi, l'application s'ouvre en sombre, même si le Mac est en clair.
- **Système** suit l'apparence du Mac, et la suit en direct : quand le Mac passe de clair à sombre (ou l'inverse), l'application change tout de suite, sans être rechargée. Clair et Sombre ne suivent pas le Mac.
- Le choix change l'interface aussitôt et se retrouve au lancement suivant.
- Le choix est appliqué avant le premier affichage : aucun éclair de thème clair au démarrage quand le choix est Sombre.
- **La feuille d'impression (impression, export PDF) reste claire** dans tous les cas.
- Les couleurs ne changent pas : la palette des 10 couleurs et les couleurs des deux thèmes sont inchangées.

## Textes

| Langue             | Clair  | Sombre | Système |
| ------------------ | ------ | ------ | ------- |
| Français           | Clair  | Sombre | Système |
| English            | Light  | Dark   | System  |
| Português (Brasil) | Claro  | Escuro | Sistema |
| Italiano           | Chiaro | Scuro  | Sistema |
| Español            | Claro  | Oscuro | Sistema |
| Deutsch            | Hell   | Dunkel | System  |

## Réglage déjà gardé

- Rien de gardé, ou valeur illisible : Sombre.
- Un choix « Clair » ou « Sombre » déjà fait est gardé tel quel.
- L'ancien choix « Automatique » (suivre le Mac) devient « Système » : même sens, nouveau nom. L'application gardait l'apparence à chaque lancement, y compris sans choix de l'utilisateur ; ceux qui l'ont déjà lancée avec l'ancien défaut « Automatique » gardent donc « Système » (leur Mac décide), et seules les installations neuves ou sans réglage gardé s'ouvrent en sombre.
