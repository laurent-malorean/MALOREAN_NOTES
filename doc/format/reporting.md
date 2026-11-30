# Format de fichiers d'un reporting

Ce document est la seule description du format des reportings de la semaine : leur dossier, leurs sous-dossiers d'année, le nom et le contenu d'un fichier. Il suffit pour lire ou écrire un reporting avec un autre outil (éditeur, script, IA). Ce que l'écran montre est dans `doc/specs/reporting-hebdomadaire.md`.

Les règles communes à toute note (en-tête, titre, liens entre notes, étiquettes, pièces jointes) sont dans `doc/format/note.md`. Un reporting est une note : tout ce qui vaut pour une note vaut pour lui, sauf ce que ce document dit.

## 1. Vue d'ensemble

```
agenda52/                       dossier des reportings (réglage, `agenda52` par défaut)
├── 2025/
│   └── 52-22Dec-26Dec.md       type: reporting
└── 2026/
    ├── 01-29Dec-02Jan.md       type: reporting
    └── 49-30Nov-04Dec.md       type: reporting
```

## 2. Type

- La sorte d'un fichier est donnée par la propriété `type:` de son en-tête. **`reporting`** : un reporting de la semaine.
- Règles de lecture de `type:` : celles du CRM (`doc/format/crm.md`, § 2) ; toute autre valeur fait du fichier une note ordinaire.

## 3. Emplacement et nom

- Un reporting est un fichier `.md` posé **directement** dans un sous-dossier d'année (4 chiffres) du dossier des reportings.
- Nom : `NN-JJMmm-JJMmm.md` : numéro de semaine sur 2 chiffres, premier jour actif, dernier jour actif de la semaine (jour sur 2 chiffres, mois sur 3 lettres avec une majuscule, sans accent). La semaine dure 7 jours à partir du premier jour de la semaine ; les jours actifs (réglage, lundi à vendredi par défaut) sont pris dans ces 7 jours.
- La semaine appartient à l'année de son **quatrième jour** ; la semaine 1 est celle dont le quatrième jour tombe du 1er au 7 janvier (avec le lundi : la règle ISO).
- Le numéro identifie la semaine : un fichier dont le nom commence par `NN-` dans le dossier d'une année **est** le reporting de la semaine `NN` de cette année.
- Le nom est écrit à la création et **ne change jamais** ensuite, ni quand le titre change ni quand les réglages changent.

## 4. Contenu à la création

```markdown
---
type: reporting
---
# Semaine 49 : du 30 novembre au 4 décembre 2026

## Lundi 30 novembre

## Mardi 1er décembre
```

Une section `##` par jour actif, dans l'ordre ; les jours inactifs n'en ont pas.

- Le titre `#` et les titres `##` des jours sont écrits une fois, dans la langue de l'interface du moment ; l'application ne les réécrit jamais ensuite.
- Après la création, le texte est libre : on ajoute, retire ou renomme ce qu'on veut.
