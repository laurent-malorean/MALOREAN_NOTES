# Épingler un onglet, fermer à droite ou à gauche

Spécification fonctionnelle (28/12/2026), demandée par l'utilisateur : au clic droit sur un onglet, l'épingler (il ne peut plus être fermé), fermer les onglets à sa droite, à sa gauche, ou tous sauf lui. Ce document se lit seul ; « Fermer les autres » et « Fermer tout » existaient déjà ([`fermer-les-onglets.md`](fermer-les-onglets.md)).

## 1. Besoin

Garder sous la main les notes de référence sans risquer de les fermer, et ranger une colonne d'un geste.

## 2. Comportement

- **Le menu d'un onglet**, dans l'ordre : les trois « Ouvrir… », « Épingler l'onglet », « Fermer », « Fermer les onglets à droite », « Fermer les onglets à gauche », « Fermer les autres », « Fermer tout », puis les choix d'avant. Un choix qui n'a rien à fermer est grisé. Les menus de la liste et de la recherche ne changent pas.
- **Fermer à droite, à gauche** : dans la colonne de l'onglet cliqué seulement. L'onglet actif le reste ; s'il est fermé, l'onglet cliqué devient actif. Ce qui est tapé est enregistré avant.
- **Un onglet épinglé ne se ferme pas** : une épingle remplace sa croix, « Fermer » est grisé, Cmd+W ne fait rien, et les quatre fermetures le laissent en place.
- **Il garde sa note** : une autre note choisie, ou un lien suivi, s'ouvre dans un autre onglet de la colonne. Les flèches « ← » et « → » parcourent toujours les notes que l'onglet a montrées.
- **Désépingler** : un clic sur l'épingle, ou « Désépingler l'onglet » dans le menu.
- **Il garde sa place** dans la barre, et se glisse comme les autres, vers une autre colonne aussi, en restant épinglé. La même note ouverte ailleurs (nouvel onglet, colonne divisée) n'est pas épinglée.
- **Au relancement**, il est toujours épinglé.
- **Exception** : une note mise à la corbeille, ou disparue, ferme son onglet, même épinglé.
- Épingler un onglet ne change rien à la note ; « Épingler » dans la liste des notes est une autre action (la note passe en tête de liste).

## 3. Textes

`menus-onglet-epingler`, `menus-onglet-desepingler`, `menus-onglet-fermer-a-droite`, `menus-onglet-fermer-a-gauche`, dans les six catalogues.

## 4. Vérifié

Tests de l'état (`columns-close.test.ts`, `saved-layout.test.ts`), du menu et de l'onglet (`note-menu.test.ts`, `tabs-view.browser.test.ts`, `columns.browser.test.ts`), parcours `columns-close` et `menu-icons`. Décision : fiche 0192.
