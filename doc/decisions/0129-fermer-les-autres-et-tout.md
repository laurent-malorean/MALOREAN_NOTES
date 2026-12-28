# 0129 — « Fermer les autres » et « Fermer tout » : deux transitions de l'état des colonnes

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Note (28/12/2026)** : `tabsClosed` remplace les deux fonctions, et un onglet peut être épinglé : voir la fiche 0192.
- **Spécification** : `doc/specs/fermer-les-onglets.md`. Complète la fiche 0017.

## Décision

- **Deux fonctions de l'état pur** (`ui/src/state/columns.ts`), sans rien de plus à l'écran que deux choix de menu : `otherTabsClosed(columns, tabId)` (« Fermer les autres ») et `columnTabsClosed(columns, tabId)` (« Fermer tout »). Elles visent la colonne qui contient l'onglet ; les autres colonnes restent les mêmes objets.
- **« Fermer les autres »** ne garde que l'onglet cliqué, le rend actif et rend sa colonne active (`tabActivated`). Elle ne ferme jamais de colonne. Un onglet seul ou inconnu ne change rien ; le menu grise alors le choix.
- **« Fermer tout » reprend la règle du dernier onglet** (fiche 0017) au lieu d'en inventer une : la colonne se ferme (`columnClosed`, voisines, colonne active), sauf la dernière, qui reste vide.
- **Pas de notion d'onglet épinglé** : elle n'existe pas pour les onglets (« Épingler » est celui des favoris de la liste des notes), donc aucune exception à prévoir.
- **Rien de plus à enregistrer** : l'écran qui suit l'état (`change`) charge déjà la nouvelle note de chaque colonne en enregistrant d'abord celle qui est quittée, comme pour « Fermer ».
- **Le menu** : `noteMenu` reçoit un `closing` facultatif (`others`, `all`, `alone`) que seul le menu d'un onglet fournit ; les menus de la liste et de la recherche ne changent pas. Les deux choix ont l'icône de « Fermer ».
- **Textes** : `menus-note-fermer-les-autres` et `menus-note-fermer-tout`, dans les six catalogues.
