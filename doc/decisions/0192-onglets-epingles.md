# 0192 — Onglets épinglés, et une seule fonction pour fermer plusieurs onglets

- **Date** : 2026-12-28
- **Statut** : acceptée
- **Spécification** : `doc/specs/epingler-les-onglets.md`. Complète les fiches 0017 et 0129 (dont elle remplace « pas de notion d'onglet épinglé »).

## Décision

- **`Tab.pinned`**, dans l'état pur des colonnes (`ui/src/state/columns.ts`) : l'épingle est celle de l'onglet, jamais de la note, donc rien n'est écrit dans le fichier et Rust n'en sait rien.
- **La règle est dans l'état, pas dans l'écran** : `tabClosed` refuse un onglet épinglé, donc la croix, Cmd+W et le menu la suivent tous. `tabRemoved` retire un onglet même épinglé : un onglet glissé, ou une note disparue au relancement.
- **`tabsClosed(columns, tabId, group)`** remplace `otherTabsClosed` et `columnTabsClosed` : `group` vaut `right`, `left`, `others` ou `all`. `closableTabs` donne les onglets visés ; le menu s'en sert pour griser un choix, la fermeture pour fermer : une seule règle.
- **Un onglet épinglé garde sa note** : sans cela, un lien suivi la remplacerait, ce qui revient à la fermer. L'autre note s'ouvre par `noteOpened`.
- **Disposition gardée** : chaque colonne garde les places de ses onglets épinglés (`pinned`). La version reste 1 : une disposition d'avant se lit sans épingle, et des épingles illisibles sont ignorées sans perdre la disposition.
- **Pas de regroupement à gauche** des onglets épinglés : ils gardent leur place, l'utilisateur les glisse où il veut.
