# Reporting

Un outil : retrouver ou créer le reporting d'une semaine. Il fait ce que fait la commande « Reporting de la semaine » de l'application, avec la même implémentation (spécification : [`doc/specs/reporting-hebdomadaire.md`](../specs/reporting-hebdomadaire.md), format de fichiers : [`doc/format/reporting.md`](../format/reporting.md), décision : [0128](../decisions/0128-reporting-hebdomadaire.md)).

Un reporting est une note (`type: reporting`), un fichier par semaine, rangé par année dans le dossier des reportings de l'espace de travail : `agenda52/2026/49-30Nov-06Dec.md`. L'outil ne rend que le chemin du fichier : **il ne remplit rien**. L'IA lit ensuite le reporting avec [`read_note`](notes.md#read_note) et y écrit avec [`replace_in_note`](notes.md#replace_in_note) : un reporting est une note simple pour ces deux outils. `search_notes` le trouve avec `content_type` `reporting` (réponse : `type` vaut `reporting`).

Règles communes :

- **Les réglages sont ceux de l'espace de travail visé** et ne se changent pas par l'outil : le dossier des reportings (`agenda52` par défaut, créé avec le dossier de l'année s'il manque), le premier jour de la semaine (lundi par défaut) et les jours actifs (lundi à vendredi par défaut), choisis par l'utilisateur dans les Réglages, partie « Reporting » de l'onglet « Écriture ».
- **La semaine** d'un jour est celle qui le contient. Son année est celle de son quatrième jour ; la semaine 1 est celle dont le quatrième jour tombe du 1er au 7 janvier : les derniers jours de décembre peuvent être la semaine 1 de l'année suivante (`01-29Dec-04Jan.md`, rangé dans le dossier `2026`), les premiers jours de janvier la semaine 52 ou 53 de l'année d'avant. Une semaine dure toujours sept jours.
- **Le fichier est créé seulement s'il n'existe pas** : une semaine qui a déjà un fichier dans le dossier de son année (un nom qui commence par son numéro et un tiret, quelle que soit la langue des abréviations ou le premier jour en vigueur à sa création) n'en reçoit jamais un second, et ce fichier n'est ni lu ni réécrit. Les jours actifs ne changent pas le nom.
- **Un reporting neuf** a l'en-tête `type: reporting`, le titre `# Semaine 49 : du 30 novembre au 6 décembre 2026` et une section `##` par jour actif, dans la langue de l'interface du moment.
- **Le nom du fichier ne change jamais** : changer le titre (`replace_in_note`, `rename_note`) ne change que sa ligne `#`.
- **L'historique** : chaque changement du texte garde la version d'avant ([`historique.md`](historique.md)).
- `find_or_create_reporting` crée un fichier : il est **retenu par le garde-fou du web**.
- Les messages d'erreur sont ceux de l'interface, en français ; un appel refusé ne crée rien.

Tous les outils de cette page acceptent le paramètre facultatif `workspace` ([règles communes](README.md#règles-communes)).

## `find_or_create_reporting`

Retrouve le reporting de la semaine qui contient un jour, ou le crée s'il n'existe pas.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `date` | texte | non | Un jour de la semaine voulue, écrit `AAAA-MM-JJ` (`2026-12-02`). Sans lui : la semaine qui contient aujourd'hui. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** :

- `path` : le chemin du fichier depuis la racine de l'espace de travail ;
- `week` : le numéro de la semaine dans son année ;
- `year` : l'année de la semaine, celle du dossier où elle est rangée ;
- `first_day` et `last_day` : le premier et le dernier jour de la semaine, `AAAA-MM-JJ` ;
- `created` : `true` si le fichier vient d'être créé, `false` s'il existait déjà.

**Erreurs** (rien n'est créé) :

- une date qui n'est pas un jour du calendrier écrit `AAAA-MM-JJ` : « jour invalide : « 2026-02-30 » (attendu : AAAA-MM-JJ) » ;
- un espace de travail non autorisé ou introuvable ([règles communes](README.md#règles-communes)) ;
- un dossier qui ne peut pas être créé ou écrit : le message du stockage.

**Garde-fou du web** : retenu.

**Exemples** :

```json
{"name": "find_or_create_reporting", "arguments": {}}
```

Réponse (le lundi 30 novembre 2026, rien n'existait) :

```json
{"path": "agenda52/2026/49-30Nov-06Dec.md", "week": 49, "year": 2026,
 "first_day": "2026-11-30", "last_day": "2026-12-06", "created": true}
```

La semaine d'un jour passé, déjà présente :

```json
{"name": "find_or_create_reporting", "arguments": {"date": "2026-11-18"}}
```

```json
{"path": "agenda52/2026/47-16Nov-22Nov.md", "week": 47, "year": 2026,
 "first_day": "2026-11-16", "last_day": "2026-11-22", "created": false}
```

Puis, pour ajouter une ligne sous le jour de la veille :

```json
{"name": "replace_in_note", "arguments": {"path": "agenda52/2026/47-16Nov-22Nov.md",
  "old_text": "## Mardi 17 novembre\n", "new_text": "## Mardi 17 novembre\n- revue du devis\n"}}
```
