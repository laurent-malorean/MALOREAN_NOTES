# 0151 — Liens entrants « Type · titre », onglets de fiche anciens migrés, filtres du Kanban : « Tous les projets » et boutons enfoncés

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/specs/crm.md` § 7.1 (filtres), § 9 (repli et onglets enregistrés), § 12 (liens entrants). Complète les fiches 0060 (filtres), 0061 (liens entrants) et 0144 (fiche en panneau).

## Contexte

Deux défauts du CRM, notés dans la section « Bugs » du suivi.

1. **Liens entrants.** Rust envoie déjà le type de contenu des fiches du CRM, mais la vue des liens entrants n'en faisait rien : elle montrait le titre et le dossier. Et la fiche 0144 laissait rouvrir « tel quel » (ancien écran de la fiche à la place de l'éditeur) un onglet de fiche enregistré avant elle.
2. **Filtres du Kanban.** Le bouton enfoncé (fond plein à la couleur de la palette du projet) se distinguait mal d'un bouton normal, surtout au départ où tous les boutons de projets sont enfoncés. Il n'avait ni cercle de focus visible, ni focus conservé au clavier (la rangée est redessinée à chaque clic : le bouton activé était remplacé et le focus perdu).

## Décisions

- **Un seul libellé « Type · titre »** : `titleWithType` (`ui/src/state/content-type.ts`) s'appuie sur `placeLabel`, le libellé de la recherche et de ses résultats (même texte du catalogue, `menus-type-et-conteneur`). La vue des liens entrants l'appelle ; une note (sans type envoyé) garde son titre seul.
- **Migration à la lecture des onglets de fiche enregistrés** : au lancement, `CardOpening.restored` cherche, parmi les onglets de la disposition gardée, ceux dont le chemin est une fiche de CRM lisible (même décision que toute ouverture : `cardAt`). Chacun montre alors le CRM de la fiche (`cardTabsConverted`, état pur : un CRM déjà ouvert dans la colonne absorbe l'onglet de la fiche) et le CRM de la colonne dont l'onglet actif était une fiche montre cette fiche dans son panneau. Aucun fichier ni valeur gardée n'est réécrit : la disposition gardée change au premier changement des colonnes, comme toujours. Une fiche non lisible (CRM perdu, simple note) reste un onglet de note, comme avant. Les fiches des onglets non actifs n'ont pas de panneau (un seul panneau par CRM).
- **« Tous les projets » ne remet à zéro que le filtre de projet.** Le code le faisait déjà ; le test affirme maintenant que la recherche, la personne, l'entreprise et les étiquettes gardent leur valeur.
- **Bouton enfoncé** : fond et contour `--accent`, texte `--on-accent`, gras ; inactif : sans fond, contour de la couleur du projet ou de l'étiquette. La couleur du projet ou de l'étiquette passe dans un point devant le nom, cerné de `--on-accent` pour se voir sur l'accent. Aucune valeur de la palette des 10 couleurs n'est touchée. Cercle de focus `--text` de 2 px au clavier. La rangée redessinée rend le focus au bouton ou à la liste qui l'avait (même rang), et ne le prend jamais s'il était ailleurs.

## Tests

- Vitest : libellé des liens entrants (types du CRM, note seule, même libellé que la recherche) ; `titleWithType` ; `cardTabsConverted` (onglet remplacé, titre effacé, doublons absorbés, onglet actif conservé) ; `CardOpening.restored` ; ouverture de l'espace de travail avec une fiche enregistrée ; « Tous les projets » avec les quatre autres filtres ; focus conservé ou non rendu.
- Parcours Playwright : `crm-filter-buttons.spec.ts` (fond et contour d'accent, texte au contraste d'au moins 4,5 et fond au contraste d'au moins 3 sur la page, différence mesurée avec un bouton inactif, thèmes clair et sombre, cercle de focus, focus gardé après Entrée) ; `crm-ouverture.spec.ts` (libellés « Action · titre », « Personne · titre ») ; `saved-layout.spec.ts` (onglet de fiche enregistré avant la fiche 0144 : CRM et panneau).
- Captures du Kanban du guide et de la spécification refaites.
