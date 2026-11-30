# Reporting

Deux outils : retrouver ou créer le reporting d'une semaine, et y ajouter une ligne. Le premier fait ce que fait la commande « Reporting de la semaine » de l'application, avec la même implémentation (le second s'en sert aussi) (spécification : [`doc/specs/reporting-hebdomadaire.md`](../specs/reporting-hebdomadaire.md), format de fichiers : [`doc/format/reporting.md`](../format/reporting.md), décision : [0128](../decisions/0128-reporting-hebdomadaire.md)).

Un reporting est une note (`type: reporting`), un fichier par semaine, rangé par année dans le dossier des reportings de l'espace de travail : `agenda52/2026/49-30Nov-06Dec.md`. `find_or_create_reporting` ne rend que le chemin du fichier : **il ne remplit rien**. L'IA lit ensuite le reporting avec [`read_note`](notes.md#read_note) et y écrit avec [`replace_in_note`](notes.md#replace_in_note) : un reporting est une note simple pour ces deux outils. `search_notes` le trouve avec `content_type` `reporting` (réponse : `type` vaut `reporting`).

Règles communes :

- **Les réglages sont ceux de l'espace de travail visé** et ne se changent pas par l'outil : le dossier des reportings (`agenda52` par défaut, créé avec le dossier de l'année s'il manque), le premier jour de la semaine (lundi par défaut) et les jours actifs (lundi à vendredi par défaut), choisis par l'utilisateur dans les Réglages, partie « Reporting » de la catégorie « Écriture ».
- **La semaine** d'un jour est celle qui le contient. Son année est celle de son quatrième jour ; la semaine 1 est celle dont le quatrième jour tombe du 1er au 7 janvier : les derniers jours de décembre peuvent être la semaine 1 de l'année suivante (`01-29Dec-04Jan.md`, rangé dans le dossier `2026`), les premiers jours de janvier la semaine 52 ou 53 de l'année d'avant. Une semaine dure toujours sept jours.
- **Le fichier est créé seulement s'il n'existe pas** : une semaine qui a déjà un fichier dans le dossier de son année (un nom qui commence par son numéro et un tiret, quelle que soit la langue des abréviations ou le premier jour en vigueur à sa création) n'en reçoit jamais un second, et ce fichier n'est ni lu ni réécrit. Les jours actifs ne changent pas le nom.
- **Un reporting neuf** a l'en-tête `type: reporting`, le titre `# Semaine 49 : du 30 novembre au 6 décembre 2026` et une section `##` par jour actif, dans la langue de l'interface du moment.
- **Le nom du fichier ne change jamais** : changer le titre (`replace_in_note`, `rename_note`) ne change que sa ligne `#`.
- **L'historique** : chaque changement du texte garde la version d'avant ([`historique.md`](historique.md)), y compris l'ajout d'une ligne.
- `find_or_create_reporting` et `add_reporting_entry` créent ou changent un fichier : ils sont **retenus par le garde-fou du web**.
- Les messages d'erreur sont ceux de l'interface, en français (sauf ceux qui parlent à l'IA, en anglais, comme les refus de `replace_in_note`) ; un appel refusé ne crée rien.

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

## `add_reporting_entry`

Ajoute une ligne de reporting à la fin de la section d'un jour. Le reporting de la semaine qui contient ce jour est retrouvé ou créé par la même implémentation que `find_or_create_reporting` (mêmes réglages, même nom de fichier, jamais un second fichier pour la même semaine) : l'IA n'a pas à l'appeler avant.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | oui | Le contenu de la ligne, sans la puce. Plusieurs lignes permises. Ni vide ni fait de blancs. |
| `date` | texte | non | Le jour de la ligne, écrit `AAAA-MM-JJ` (`2026-12-02`). Sans lui : aujourd'hui. |
| `workspace` | texte | non | L'espace de travail visé. |

**Ce que l'outil écrit** :

- la ligne est un élément de liste `- texte`, placé juste après le dernier contenu de la section du jour (la section qui s'intitule `## <jour et date>`, dans la langue de l'interface du moment, comme dans un reporting neuf : `## Lundi 30 novembre`), avant la section suivante ou la fin du fichier ; une ligne vide reste avant la section suivante ;
- **un texte sur plusieurs lignes est un seul élément** : chaque ligne suivante est en retrait de deux espaces sous la puce, une ligne vide du texte reste vide ; les blancs autour du texte et les fins de ligne `\r\n` ne comptent pas ;
- si la **section du jour n'existe pas** (jour inactif dans les réglages, section supprimée ou renommée à la main), l'outil ajoute à la fin du fichier une section `## <jour et date>` (précédée d'une ligne vide) puis la ligne ; la section est retrouvée par son titre exact, un titre renommé n'est donc pas reconnu ;
- **rien d'autre n'est réécrit** : tout ce que l'utilisateur a tapé reste identique, octet pour octet ; l'outil ne fait qu'insérer ;
- des appels répétés ajoutent les lignes dans l'ordre, à la suite les unes des autres ;
- la version d'avant est gardée dans l'historique ; si la note est ouverte dans l'application, elle se met à jour comme après un `replace_in_note`.

**Rend** :

- `path` : le chemin du reporting depuis la racine de l'espace de travail ;
- `week` : le numéro de la semaine dans son année ;
- `year` : l'année de la semaine, celle du dossier où elle est rangée ;
- `date` : le jour de la ligne, `AAAA-MM-JJ` (aujourd'hui sans `date`) ;
- `created` : `true` si le fichier vient d'être créé, `false` s'il existait déjà ;
- `section_created` : `true` si la section du jour vient d'être ajoutée à la fin du fichier.

**Erreurs** (rien n'est créé ni changé) :

- `text` absent, vide ou fait de blancs : « `text` is missing » (absent) ou « the text of the reporting line is empty: write what was done, nothing was added » ;
- une date qui n'est pas un jour du calendrier écrit `AAAA-MM-JJ` : « jour invalide : « 2026-02-30 » (attendu : AAAA-MM-JJ) » ;
- un espace de travail non autorisé ou introuvable ([règles communes](README.md#règles-communes)) ;
- un dossier ou un fichier qui ne peut pas être créé ou écrit : le message du stockage.

**Garde-fou du web** : retenu.

**Exemples** :

```json
{"name": "add_reporting_entry", "arguments": {"text": "revue du devis Acme"}}
```

Réponse (le lundi 30 novembre 2026, le reporting n'existait pas) :

```json
{"path": "agenda52/2026/49-30Nov-06Dec.md", "week": 49, "year": 2026,
 "date": "2026-11-30", "created": true, "section_created": false}
```

Le fichier contient alors :

```markdown
## Lundi 30 novembre
- revue du devis Acme

## Mardi 1er décembre
```

Un texte sur plusieurs lignes, pour un jour passé :

```json
{"name": "add_reporting_entry", "arguments": {"date": "2026-11-18",
  "text": "appel client\nsuite : envoyer le devis"}}
```

ajoute, sous `## Mercredi 18 novembre` :

```markdown
- appel client
  suite : envoyer le devis
```
