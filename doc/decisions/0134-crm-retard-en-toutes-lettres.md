# 0134 — Le retard dit en toutes lettres dans l'en-tête d'une colonne du CRM

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécifications** : `doc/specs/crm.md` § 7.1. Reprend la proposition « « 1 en retard » écrit dans l'en-tête de colonne » de la section « 3. CRM » du rapport d'audit de l'interface. Modifie la fiche 0060 sur le seul en-tête de colonne.

## Contexte

L'en-tête d'une colonne du Kanban montrait son nombre de cartes, puis une pastille rouge au simple chiffre (« 1 »). Rien n'y disait que ce chiffre compte des cartes en retard ; seule une infobulle le précisait, invisible au clavier et pour un lecteur d'écran qui lisait « 1 ».

## Décisions

- La pastille rouge écrit ce qu'elle compte : « 1 en retard », « 3 en retard », dans la langue de l'interface, avec l'accord au pluriel du catalogue (Fluent) là où la langue en a un : « 1 atrasada », « 3 atrasadas » en portugais du Brésil et en espagnol ; français, anglais, italien et allemand ne changent pas de forme.
- Elle se place à droite de l'en-tête, sur la même ligne que le nom et le nombre de cartes ; le bouton de retrait d'une étape reste à sa droite.
- Le texte visible est le nom accessible : plus d'infobulle (`title`) qui répète ou contredit le texte.
- Une nouvelle clé du catalogue, `crm-colonne-en-retard`, avec pluriel, dans les six langues. La clé `crm-en-retard` des listes (personnes, entreprises, projets) ne change pas.
- Inchangés : la règle du retard, le nombre de cartes, les filtres, la pastille des cartes, la couleur rouge de la palette (aucune valeur touchée), les compteurs des listes.

## Conséquences

- La capture `doc/specs/captures/crm/kanban.png` montre l'ancienne pastille « 1 » : à refaire.

## Contrôles

Test d'écran de la vue du CRM (texte de la pastille, aucune infobulle, absence sans retard) ; parcours Playwright du CRM ; catalogue de textes (six langues, aucun texte en dur de plus).
