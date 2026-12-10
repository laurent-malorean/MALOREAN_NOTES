# Format de fichiers de l'IN/OUT

Ce document est la seule description du format de fichiers de l'IN/OUT : son dossier et le fichier d'un IN ou d'un OUT. Il suffit pour lire ou écrire un IN ou un OUT avec un autre outil (Obsidian, un script, une IA) sans lire le code de l'application. Ce que l'application fait des IN et des OUT est dans `doc/specs/in-out.md`.

Format validé par l'utilisateur le 10/12/2026, avec la spécification et ses écrans.

Les règles communes à toute note (forme de l'en-tête, titre, liens entre notes, étiquettes, pièces jointes) sont dans `doc/format/note.md` ; l'espace de travail et la corbeille dans `doc/format/espace-de-travail.md`. Un IN ou un OUT est une note : tout ce qui vaut pour une note vaut pour lui, sauf ce que ce document précise.

## 1. Vue d'ensemble

```
in-out/                                  dossier de l'IN/OUT
├── lire-clean-architecture.md           type: in
└── sortir-malorean-notes.md             type: out
```

- Un **IN** est un fichier `.md` posé directement dans le dossier `in-out/` à la racine de l'espace de travail, dont l'en-tête déclare `type: in` ; un **OUT** de même, avec `type: out`.
- Un fichier rangé plus profond, ou sans l'un de ces deux `type:`, n'est ni un IN ni un OUT.
- Les poids et l'activation sont des réglages de l'espace de travail, gardés dans les préférences de l'application, jamais dans l'espace de travail.
- Les chiffres (points, pourcentages, détail mois par mois) sont calculés à la lecture, jamais écrits.

## 2. Nom de fichier

- Le titre en kebab-case, puis `.md`, avec les règles du CRM (`doc/format/crm.md`, § 3.3) ; nom déjà pris : `-2`, `-3`, etc.
- Le nom ne change jamais après la création : renommer un IN ou un OUT réécrit seulement sa ligne de titre `#`.

## 3. Contenu

```markdown
---
type: in
taille: large
mois: 11
annee: 2026
lien: "[[Clean Architecture]]"
---
# Lire Clean Architecture

Notes libres.
```

- `type` : obligatoire, `in` (un IN) ou `out` (un OUT), en minuscules.
- `taille` : obligatoire, `small`, `medium` ou `large`, en minuscules.
- `mois` : obligatoire, de 1 à 12 ; `annee` : obligatoire, sur 4 chiffres. Nombres écrits nus, comme dans l'agenda 12 (`doc/format/agenda-12.md`, § 4.3). Le mois et l'année ne peuvent pas être après le mois courant.
- `lien` : facultatif, un lien entre notes.
- Le titre est le premier titre `#` de la note ; le texte qui suit est libre.
- Lecture et écriture de l'en-tête : les règles du CRM (`doc/format/crm.md`, §§ 4.2 à 4.4) ; un geste ne change que la clé touchée, les clés inconnues et le texte restent identiques.

## 4. IN ou OUT illisible

Un fichier de type `in` ou `out` sans titre, ou dont `taille`, `mois` ou `annee` est absent, invalide ou dans le futur, est illisible : laissé de côté et signalé, jamais modifié ni effacé par l'application.
