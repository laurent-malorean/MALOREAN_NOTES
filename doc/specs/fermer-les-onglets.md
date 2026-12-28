# Fermer les autres onglets, fermer tout

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur : ajouter « Fermer les autres » et « Fermer tout » au menu d'un onglet, comme dans Obsidian et VS Code. Ce document se lit seul. **Complété le 28/12/2026** par [`epingler-les-onglets.md`](epingler-les-onglets.md) : fermer à droite, à gauche, et onglets épinglés, qu'aucune fermeture ne touche.

![Le menu d'un onglet : « Fermer », « Fermer les autres », « Fermer tout »](fermer-les-onglets.png)

## 1. Besoin

Fermer d'un geste tous les onglets d'une colonne sauf celui qu'on garde, ou tous, sans cliquer la croix de chacun.

## 2. Comportement

- **Où** : le menu d'un onglet (clic droit sur l'onglet) ; deux choix de plus, juste sous « Fermer », dans cet ordre : « Fermer », « Fermer les autres », « Fermer tout ». Les autres choix et leur ordre ne changent pas, il n'y a pas de séparateur de plus. Le menu d'une note de la liste, celui d'une note trouvée par la recherche n'ont pas ces deux choix : ils visent des notes, pas des onglets. Pas de raccourci clavier.
- **Une colonne à la fois** : les deux choix visent la colonne de l'onglet cliqué. Les onglets des autres colonnes ne sont pas touchés.
- **« Fermer les autres »** ferme tous les onglets de la colonne sauf l'onglet cliqué, qui devient l'onglet actif de sa colonne (même s'il ne l'était pas), et sa colonne devient la colonne active. Une colonne n'est jamais fermée par ce choix. Il est **grisé** quand l'onglet est seul dans sa colonne (il n'y a rien à fermer), comme les choix grisés des autres menus.
- **« Fermer tout »** ferme tous les onglets de la colonne. Ensuite, la colonne se comporte comme après la fermeture de son dernier onglet : elle se ferme, ses voisines se partageant sa largeur (la voisine de droite, sinon de gauche, devient active si elle l'était), sauf si c'est la seule colonne : elle reste, vide, avec son texte d'invite. Il n'est grisé que si tous les onglets de la colonne sont épinglés.
- **Onglets épinglés** : aucun de ces choix ne les ferme (`epingler-les-onglets.md`).
- **Aucune donnée perdue, aucune confirmation** : fermer un onglet n'efface jamais la note. Ce qui est tapé dans la note affichée est enregistré avant qu'elle ne quitte l'écran, exactement comme avec « Fermer ».
- **Rouvrir** : comme après « Fermer », la note se rouvre depuis la liste, la recherche ou l'ouverture rapide.

## 3. Textes

`menus-note-fermer-les-autres` et `menus-note-fermer-tout`, dans les six catalogues : « Fermer les autres » et « Fermer tout » ; « Close Others » et « Close All » ; « Fechar outras » et « Fechar todas » ; « Chiudi le altre » et « Chiudi tutte » ; « Cerrar las demás » et « Cerrar todas » ; « Andere schließen » et « Alle schließen ».

## 4. Vérifié

Tests de l'état des colonnes (`columns-close.test.ts`), du menu d'un onglet (`note-menu.test.ts`, `tabs-view.browser.test.ts`) et parcours `columns-close` (quatre onglets, deux colonnes, colonne seule, saisie en cours avec « Fermer tout » puis avec « Fermer les autres »). Décision : fiche 0129.
