# Le reporting de la semaine

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur. **Première étape : la base** (le dossier, le fichier de chaque semaine, ses réglages) ; le remplissage automatique viendra ensuite (§ 8). Ce document se lit seul. Le format du fichier est décrit dans `doc/format/reporting.md`, seule référence sur ce point.

## 1. Besoin

Garder, chaque semaine, un compte rendu de ce qu'on a fait : un fichier par semaine, rangé par année, dans un dossier choisi pour chaque espace de travail.

## 2. Réglages (par espace de travail)

Dans les Réglages, une section « Reporting », propre à l'espace de travail ouvert :

- **Dossier des reportings** : un dossier de l'espace de travail, choisi dans la même liste déroulante en arborescence que le dossier du journal. **Par défaut : `agenda52`** (décidé par l'utilisateur le 30/11). Il est créé au premier besoin, avec les dossiers qui le contiennent.
- **Premier jour de la semaine** : lundi, mardi, mercredi, jeudi, vendredi, samedi ou dimanche. **Par défaut : lundi.**
- **Jours actifs** : sept cases à cocher, une par jour de la semaine, présentées à partir du premier jour. **Par défaut : lundi à vendredi cochés**, samedi et dimanche décochés. Au moins un jour reste coché : la dernière case cochée ne se décoche pas (elle est grisée, avec sa raison).
- Changer un réglage ne renomme, ne déplace et ne réécrit aucun reporting existant : seuls les reportings créés ensuite le suivent.

## 3. Rangement

- Un **sous-dossier par année**, nommé par l'année sur 4 chiffres (`2026`), créé au premier reporting de l'année.
- Dans le sous-dossier, **un fichier par semaine**, nommé `NN-JJMmm-JJMmm.md` : le numéro de la semaine sur 2 chiffres, le **premier jour actif**, le **dernier jour actif**. Exemple, avec les réglages par défaut : `49-30Nov-04Dec.md` pour la semaine du lundi 30 novembre au vendredi 4 décembre 2026, rangée dans `agenda52/2026/`.
- Le jour s'écrit sur 2 chiffres ; le mois sur 3 lettres, avec une majuscule, **sans accent** (nom de fichier) : `Jan Fev Mar Avr Mai Jun Jul Aou Sep Oct Nov Dec` en français. Ces abréviations viennent du catalogue de textes de la langue de l'interface, comme les noms par défaut des fichiers (`doc/decisions/0119`).
- La semaine dure toujours 7 jours à partir du premier jour de la semaine ; les jours actifs sont pris dans ces 7 jours, dans l'ordre. Si un seul jour est actif, le nom répète ce jour (`49-30Nov-30Nov.md`).

## 4. Numéro de semaine et année

- L'**année d'une semaine** est celle de son **quatrième jour** (jeudi pour une semaine qui commence le lundi : c'est la règle ISO). La **semaine 1** est celle dont le quatrième jour tombe du 1er au 7 janvier ; les numéros avancent d'une semaine à la suivante, jusqu'à 52 ou 53.
- Une semaine à cheval sur deux années va donc dans le dossier de l'année qui a la majorité de ses jours : `49-…` du 29 décembre 2025 au 4 janvier 2026 est la semaine `01` du dossier `2026`, nommée `01-29Dec-04Jan.md`.
- **Une semaine existe déjà** si le dossier de son année contient un fichier dont le nom commence par son numéro et un tiret (`49-`), quelle que soit la langue des abréviations ou le premier jour en vigueur à sa création : on ne crée jamais un second fichier pour la même semaine.

## 5. Ouvrir le reporting de la semaine

- La commande **« Reporting de la semaine »** (palette, menu Fichier) ouvre le reporting de la semaine qui contient **aujourd'hui**, dans la colonne active, même si aujourd'hui est un jour inactif (un samedi ouvre le reporting de la semaine qui finit).
- **Le fichier se crée à ce moment-là, s'il n'existe pas** : jamais à l'avance, jamais pour une semaine qu'on n'a pas ouverte. S'il existe, il s'ouvre sans être lu ni réécrit.
- Un reporting est une **note éditable** comme les autres (aucune zone de saisie à part).

## 6. Contenu d'un reporting neuf

Un titre, puis **une section par jour actif** (les jours inactifs n'ont pas de section), dans l'ordre à partir du premier jour de la semaine. Avec les réglages par défaut :

```markdown
# Semaine 49 : du 30 novembre au 4 décembre 2026

## Lundi 30 novembre

## Mardi 1er décembre

…

## Vendredi 4 décembre
```

Les noms de jours et de mois sont dans la langue de l'interface ; le premier du mois s'écrit « 1er » en français (comme le titre de la note du jour). Le titre dit le premier et le dernier jour actifs. Le nom du fichier, lui, ne change pas quand on modifie le titre (comme la note du jour).

## 7. Aspect

- Dans la liste des notes, un reporting porte le **repère de type turquoise** : la couleur de l'Agenda 12, prise dans la palette (aucune couleur nouvelle ; la palette est inchangée). `doc/specs/repere-de-type.md` en tient la liste.
- Tous les textes (section des réglages, commande, noms de jours et de mois, titre) viennent du catalogue de textes.

## 8. Hors périmètre de cette étape

- Le remplissage automatique du reporting (à partir de l'activité de la semaine) : l'utilisateur a plusieurs idées ; elles seront décrites à part, une par une.
- Un outil MCP pour qu'une IA retrouve ou crée le reporting d'une semaine (à ajouter avec le remplissage, `doc/mcp/`).
- Ouvrir le reporting d'une autre semaine par une commande : les fichiers sont des notes, on les ouvre depuis la liste.
- Un gabarit de contenu choisi par l'utilisateur.
