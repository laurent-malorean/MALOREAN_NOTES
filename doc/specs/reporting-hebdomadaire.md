# Le reporting de la semaine

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur. **Première étape : la base** (le dossier, le fichier de chaque semaine, ses réglages, l'outil des IA) ; le remplissage automatique viendra ensuite (§ 9). Ce document se lit seul. Le format du fichier est décrit dans `doc/format/reporting.md`, seule référence sur ce point.

## 1. Besoin

Garder, chaque semaine, un compte rendu de ce qu'on a fait : un fichier par semaine, rangé par année, dans un dossier choisi pour chaque espace de travail.

## 2. Réglages (par espace de travail)

Dans les Réglages, une section « Reporting », propre à l'espace de travail ouvert :

- **Dossier des reportings** : un dossier de l'espace de travail, choisi dans la même liste déroulante en arborescence que le dossier du journal. **Par défaut : `agenda52`** (décidé par l'utilisateur le 30/11). Il est créé au premier besoin, avec les dossiers qui le contiennent.
- **Premier jour de la semaine** : lundi, mardi, mercredi, jeudi, vendredi, samedi ou dimanche. **Par défaut : lundi.**
- **Jours actifs** : sept cases à cocher, une par jour de la semaine, présentées à partir du premier jour. **Par défaut : lundi à vendredi cochés**, samedi et dimanche décochés. Au moins un jour reste coché : la dernière case cochée ne se décoche pas (elle est grisée, avec sa raison).
- Changer un réglage ne renomme, ne déplace et ne réécrit aucun reporting existant : seuls les reportings créés ensuite le suivent.
- **Les réglages sont gardés par l'application, pour chaque espace de travail** (avec ses autres préférences, comme le dossier des modèles), et non par l'écran : la commande, l'écran et l'outil des IA (§ 8) lisent les mêmes. Un espace qu'on n'a jamais réglé a les valeurs par défaut. Le dossier choisi dans la liste est toujours un vrai dossier de l'espace (« Nouveau dossier… » en crée un).

## 3. Rangement

- Un **sous-dossier par année**, nommé par l'année sur 4 chiffres (`2026`), créé au premier reporting de l'année.
- Dans le sous-dossier, **un fichier par semaine**, nommé `NN-JJMmm-JJMmm.md` : le numéro de la semaine sur 2 chiffres, le premier jour, le dernier jour de la semaine. Exemple : `49-30Nov-06Dec.md` pour la semaine du lundi 30 novembre au dimanche 6 décembre 2026, rangée dans `agenda52/2026/`. **Les jours actifs ne changent pas le nom** (décidé par l'utilisateur le 30/11).
- Le jour s'écrit sur 2 chiffres ; le mois sur 3 lettres, avec une majuscule, **sans accent** (nom de fichier) : `Jan Fev Mar Avr Mai Jun Jul Aou Sep Oct Nov Dec` en français. Ces abréviations viennent du catalogue de textes de la langue de l'interface, comme les noms par défaut des fichiers (`doc/decisions/0119`).
- Le dernier jour est toujours le premier jour + 6 : une semaine dure 7 jours, quel que soit le premier jour choisi.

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
# Semaine 49 : du 30 novembre au 6 décembre 2026

## Lundi 30 novembre

## Mardi 1er décembre

…

## Dimanche 6 décembre
```

Les noms de jours et de mois sont dans la langue de l'interface ; le premier du mois s'écrit « 1er » en français (comme le titre de la note du jour). Le titre dit le premier et le dernier jour de la semaine, et le numéro sur 2 chiffres (« Semaine 09 »). **L'année** s'écrit après le dernier jour ; elle s'écrit aussi après le premier jour quand la semaine est à cheval sur deux années : « Semaine 01 : du 29 décembre 2025 au 4 janvier 2026 ». Les langues de l'interface mettent les morceaux dans leur ordre (en anglais : « Week 49: from November 30 to December 6, 2026 »). Le texte vient du catalogue de la langue : le reporting est écrit une fois, dans la langue du moment.

**Le nom du fichier ne change jamais** quand on modifie le titre (comme la note du jour, et comme un événement de l'Agenda 12) : le numéro dit la semaine, y compris quand l'utilisateur ou une IA renomme le titre.

## 7. Aspect

- Dans la liste des notes, un reporting porte l'**icône de l'Agenda 12, turquoise** (le repère de type d'origine est devenu l'icône de type, fiche 0137) : la couleur de l'Agenda 12, prise dans la palette (aucune couleur nouvelle ; la palette est inchangée). `doc/specs/repere-de-type.md` en tient la liste.
- Tous les textes (section des réglages, commande, noms de jours et de mois, titre) viennent du catalogue de textes.

## 8. Outil pour les IA

Une IA branchée (la colonne Claude Code ou une IA extérieure, `doc/mcp/`) retrouve ou crée le reporting d'une semaine par **`find_or_create_reporting`**, et y ajoute une ligne par **`add_reporting_entry`** (§ 8 bis), dans une partie « Reporting » des outils offerts aux IA (75 outils en 15 parties).

- **Sans paramètre** : la semaine qui contient aujourd'hui. **Avec une date** (`AAAA-MM-JJ`, un jour quelconque de la semaine voulue) : la semaine qui contient ce jour, passée ou à venir. Comme tout outil, il accepte le paramètre facultatif `workspace`.
- **Mêmes règles que la commande** (§ 2 à § 6), par la même implémentation : les réglages de l'espace de travail visé (dossier, premier jour, jours actifs), l'année du quatrième jour, le nom du fichier, jamais un second fichier pour la même semaine, **création seulement si la semaine n'a pas déjà un fichier** (un fichier existant n'est ni lu ni réécrit), dossiers créés au besoin, texte neuf dans la langue de l'interface.
- **Il rend** le chemin du fichier, le numéro de la semaine, son année, ses deux jours extrêmes, et si le fichier **vient d'être créé** ou existait déjà. Une date qui n'existe pas (30 février) est refusée sans rien créer.
- **Il ne remplit rien** : l'IA lit ensuite le reporting avec `read_note` et y écrit avec `replace_in_note` ou `add_reporting_entry` (un reporting est une note simple pour `read_note` et `replace_in_note`, et `search_notes` le trouve avec le type de contenu `reporting`).
- Il crée un fichier : le garde-fou du web le retient après une lecture du web, comme tout outil qui crée une note.

## 8 bis. Ajouter une ligne : l'outil `add_reporting_entry`

Demandé par l'utilisateur le 30/11 : une IA branchée ajoute une **ligne de reporting** (ce qui a été fait un jour) sans réécrire la note. L'utilisateur, lui, tape directement dans la note.

- **Paramètres** : `text` (obligatoire, le contenu de la ligne, sans la puce), `date` (`AAAA-MM-JJ`, facultatif : un jour de la semaine voulue, aujourd'hui sans lui) et `workspace` (facultatif, comme tout outil).
- **Le reporting** est celui de la semaine qui contient le jour, retrouvé ou créé par la même implémentation que `find_or_create_reporting` (§ 5 et § 8) : l'IA n'a pas à l'appeler avant ; un reporting inexistant est créé, avec ses sections.
- **La ligne** est un élément de liste `- texte`, ajouté à la **fin de la section du jour**, c'est-à-dire juste après le dernier contenu de la section `## <jour et date>` (écrite dans la langue de l'interface, comme dans un reporting neuf), avant la section suivante ou la fin du fichier ; une ligne vide reste avant la section suivante. Des appels répétés ajoutent les lignes dans l'ordre.
- **Un texte sur plusieurs lignes** est un seul élément de liste : chaque ligne suivante est en retrait de deux espaces sous la puce (une ligne vide du texte reste vide). Les blancs autour du texte ne comptent pas.
- **Un texte vide ou fait de blancs est refusé**, comme une date qui n'existe pas : rien n'est créé ni changé.
- **Section absente** (jour inactif dans les réglages, section supprimée ou renommée à la main) : une section `## <jour et date>` est ajoutée à la fin du fichier, puis la ligne. La section est retrouvée par son titre exact.
- **Rien d'autre n'est réécrit** : tout ce que l'utilisateur a tapé reste identique, octet pour octet. L'ajout garde la version d'avant dans l'historique ; une note ouverte dans l'application se met à jour comme après `replace_in_note`.
- **Il rend** le chemin, le numéro de la semaine, son année, le jour de la ligne, si le fichier **vient d'être créé** et si la **section du jour vient d'être ajoutée**.
- Il crée ou change un fichier : le garde-fou du web le retient.

## 9. Hors périmètre de cette étape

- Le remplissage automatique du reporting (à partir de l'activité de la semaine) : l'utilisateur a plusieurs idées ; elles seront décrites à part, une par une.
- Ouvrir le reporting d'une autre semaine par une commande : les fichiers sont des notes, on les ouvre depuis la liste.
- Un gabarit de contenu choisi par l'utilisateur.
