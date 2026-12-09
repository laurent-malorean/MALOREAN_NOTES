# Notes

Six outils pour lire, créer, changer, renommer, ranger et jeter une note. Une note simple se lit avec `read_note` et se change avec `replace_in_note` ; les autres contenus (cahier de recherche, carte mentale, canvas, CRM et ses fiches, agenda 12) ont leurs outils, et ces deux outils les refusent en les nommant. Les événements d'un agenda 12 et les reportings de la semaine (`type: reporting`, [`reporting.md`](reporting.md)) sont des notes simples : leur texte se lit et se change avec ces deux outils.

Le format d'une note (en-tête, titre `#`, liens) est décrit dans [`doc/format/note.md`](../format/note.md) ; le nom des fichiers, la corbeille, les pièces jointes et l'historique dans [`doc/format/espace-de-travail.md`](../format/espace-de-travail.md).

Tous les outils de cette page acceptent le paramètre facultatif `workspace` ([règles communes](README.md#règles-communes)).

## `read_note`

Le texte entier d'une note simple, pour le lire ou en recopier un texte exact (l'`old_text` de `replace_in_note`). L'en-tête est rendu à part du corps, tel qu'il est écrit : `header` suivi de `body` redonne le fichier à l'identique.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de la note depuis l'espace de travail : `dossier/nom.md`. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** :

- `path`, `title` ;
- `header` : l'en-tête (les propriétés) tel qu'il est écrit, ses deux lignes `---` comprises ; vide si la note n'en a pas ;
- `body` : tout le reste ;
- `characters` : le nombre de caractères du corps entier ;
- `truncated` : `true` si le corps est coupé ;
- `message` : seulement si le corps est coupé. Au-delà de 60 000 caractères, le corps est coupé à la fin de sa dernière ligne entière et le message dit combien de caractères sont donnés sur combien ; la suite ne se lit pas avec cet outil (`search_notes` en donne des extraits). Jamais de coupure silencieuse.

**Annotations** (`doc/specs/annotations.md`, format dans [`doc/format/note.md`](../format/note.md), « Annotations ») : le corps est rendu tel qu'il est écrit, marques comprises. Un passage annoté se lit `==le devis==[^a-7k2q]` (le passage entre `==`, suivi de son renvoi) et la remarque est une ligne `[^a-7k2q]: texte` en fin de note. L'IA les recopie à l'identique dans l'`old_text` de `replace_in_note` ; changer ou retirer une marque à la main change ou retire l'annotation à l'écran. Le texte d'une annotation est trouvé par `search_notes` et `search_by_meaning`, comme le reste de la note.

**Erreurs** :

- « `path` is missing » ; chemin invalide ; note introuvable (« la note « … » n'existe pas ») ;
- un cahier de recherche : « this note is a research notebook: read_note only reads simple notes; add an entry to it with add_entry, and its entries are found with search_notes or search_by_meaning » ;
- une carte mentale : la phrase renvoie à `read_mind_map` ;
- un canvas : la phrase renvoie à `read_canvas` et aux outils du canvas ;
- un CRM ou une fiche de CRM : la phrase renvoie à `read_crm` et aux outils du CRM (pour une fiche, avec son type) ;
- un agenda 12 : la phrase renvoie à `read_agenda_12`, `add_agenda_12_event` et `close_agenda_12_event` (le texte d'un événement, lui, se lit avec `read_note`) ;
- un fichier qui n'est pas du texte UTF-8 : « la note « … » n'est pas un texte lisible (UTF-8) : elle n'est pas ouverte, pour ne pas l'abîmer ».

**Garde-fou du web** : non retenu.

**Exemple** :

```json
{"name": "read_note", "arguments": {"path": "Projets/budget-2027.md"}}
```

Réponse :

```json
{"path": "Projets/budget-2027.md", "title": "Budget 2027",
 "header": "---\ntags: [budget]\n---\n", "body": "# Budget 2027\n\nMarge visée : 12 %.\n",
 "characters": 36, "truncated": false}
```

## `create_note`

Crée une note selon les règles de l'application : le titre `# title` en tête, `text` dessous, le nom du fichier tiré du titre (en kebab-case ; jamais une note écrasée). Un titre est unique dans son dossier : un titre déjà pris reçoit un numéro (« Plan 2 », « Plan 3 »…, fiche 0117), dans le texte comme dans le nom du fichier (`plan-2.md`) ; le même titre reste permis dans un autre dossier, et `path` dit le nom obtenu. Le dossier est créé avec ses parents s'il n'existe pas. Une note est du Markdown : un canvas se crée avec `create_canvas`, un cahier de recherche avec `create_research_notebook`, une carte mentale avec `create_mind_map`, un CRM avec `create_crm`.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `title` | texte | oui | Le titre de la note. |
| `folder` | texte | non | Le dossier depuis l'espace de travail : `Travail/Projets` ; la racine si absent ; créé avec ses parents s'il manque. |
| `text` | texte | non | Le texte de la note, en Markdown, sous son titre ; une note avec son seul titre si absent. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** : `path`, le chemin de la note créée.

**Erreurs** : « `title` is missing » (titre absent ou vide) ; dossier invalide ou refusé (mêmes règles que [`create_folder`](dossiers.md#create_folder)) ; dossier qui est celui des fiches d'un CRM (ou des événements d'un agenda 12) : « le dossier « … » est réservé aux fiches de son CRM (ou aux événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre » (fiche 0158) ; stockage indisponible.

**Garde-fou du web** : retenu.

**Exemple** :

```json
{"name": "create_note", "arguments": {"title": "Compte rendu du 26 novembre", "folder": "Réunions",
 "text": "## Présents\n\n- Laure\n- Malik\n\n## Décisions\n\n- Budget validé."}}
```

Réponse :

```json
{"path": "Réunions/compte-rendu-du-26-novembre.md"}
```

## `replace_in_note`

Remplace un texte par un autre dans une note simple, avec les règles de la saisie : le texte d'avant est gardé dans l'historique des versions, l'index suit, le reste de la note ne bouge pas.

- `old_text` se recopie à l'identique (majuscules, accents, espaces, retours à la ligne) : jamais un motif. Il est cherché dans tout le fichier, en-tête compris : lire d'abord la note avec `read_note`.
- Pour insérer, remplacer une ligne par elle-même suivie du nouveau texte ; pour supprimer, donner un `new_text` vide.
- Si le remplacement change le titre `# …`, le fichier est renommé d'après le nouveau titre : utiliser ensuite le `path` rendu, et penser aux notes qui la lient (voir `rename_note`).
- Si le texte est remplacé mais que le fichier **ne peut pas être renommé** (stockage occupé, nom pris entre-temps), ce n'est pas une erreur : le texte est écrit, la note garde son ancien `path`, toujours valable, et le résultat porte un champ `warning` qui le dit (« renommage manqué » dans `doc/ontology.md`). Ce que l'IA fait : utiliser le `path` rendu, réessayer `rename_note` plus tard.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de la note : `dossier/nom.md`. |
| `old_text` | texte | oui | Le texte à remplacer, exact, sur une ou plusieurs lignes ; jamais vide. Pris tel quel, espaces compris. |
| `new_text` | texte | oui | Le nouveau texte ; vide permis, pour supprimer `old_text`. Pris tel quel. |
| `replace_all` | booléen | non | `true` pour remplacer toutes les occurrences ; `false` par défaut, qui refuse un texte présent plusieurs fois. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** : `path` (changé si le titre l'est), `title` (le titre après le remplacement) et `replacements` (le nombre de remplacements) ; `warning` (une phrase en anglais) seulement si le fichier n'a pas pu être renommé.

**Erreurs** (rien n'est changé) :

- « `old_text` is missing » ou « `new_text` is missing » (champ absent) ;
- `old_text` vide : « the text to replace (old_text) is empty: copy the text to change identically » ;
- identique à `new_text` : « the new text (new_text) is identical to the text to replace (old_text): nothing to change » ;
- introuvable : « the text to replace (old_text) is not found in the note: copy it identically, with its capitals, accents, spaces and line breaks; nothing was changed » ;
- répété sans `replace_all` : « the text to replace (old_text) appears N times (…): add text around it so that it appears only once, or pass replace_all as true to replace all the occurrences; nothing was changed » ; la parenthèse donne les premières lignes où il commence, 5 au plus ;
- un cahier de recherche : « this note is a research notebook: only entries are added to it (add_entry), its text is never replaced » ;
- une carte mentale, un canvas, un CRM, une fiche de CRM ou un agenda 12 : la phrase nomme les outils à utiliser à la place (un événement d'un agenda 12 et un reporting se changent comme une note simple) ;
- note introuvable.

**Garde-fou du web** : retenu.

**Exemple** :

```json
{"name": "replace_in_note", "arguments": {"path": "Projets/budget-2027.md",
 "old_text": "Marge visée : 12 %.", "new_text": "Marge visée : 14 %, validée le 26 novembre."}}
```

Réponse :

```json
{"path": "Projets/budget-2027.md", "title": "Budget 2027", "replacements": 1}
```

## `rename_note`

Change le titre d'un contenu par le même renommage que le choix « Renommer… » de l'écran (fiche 0090) : le titre `#` est remplacé par `# title` (ou ajouté en tête du corps s'il n'y en a pas), le texte d'avant est gardé dans l'historique des versions, et le fichier prend le nom tiré du nouveau titre (en kebab-case) ; un titre déjà pris par un autre contenu du dossier reçoit un numéro (« Plan 2 », fiche 0117, comme à l'écran), et l'outil rend le titre obtenu ; son dossier de pièces jointes est renommé et ses liens vers ses pièces jointes suivent. L'outil rend aussi les notes dont un lien `[[ancien titre]]` la visait : ces liens ne sont pas réécrits, à reprendre avec `read_note` et `replace_in_note` si besoin.

Selon le contenu :

- une note simple, une carte mentale, un cahier de recherche : le titre `#` change ;
- un canvas : il n'a pas de titre `#`, son fichier prend le nom du titre (« Mon plan » donne `mon-plan.canvas`) et son contenu n'est pas touché ;
- un CRM ou un agenda 12 : le dossier de ses fiches (ou de ses événements) le suit sous son nouveau nom, sans qu'aucune fiche soit réécrite ;
- une fiche de CRM (entreprise, personne, action, projet) : refusée, son nom se change dans son écran ;
- un événement d'un agenda 12 ou un reporting de la semaine : seule sa ligne de titre change, le nom de son fichier ne change jamais.

Un titre vide (ou fait d'espaces) est refusé et rien ne change : l'IA reçoit « `title` is missing » ; un titre pris reçoit un numéro (« Plan 2 »). Un CRM ou un agenda 12 dont le nom de dossier de fiches serait pris reçoit aussi un numéro.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de la note : `dossier/nom.md`. |
| `title` | texte | oui | Le nouveau titre (les espaces autour sont retirés). |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** :

- `path` : le nouveau chemin de la note ;
- `title` : son titre après le renommage (le titre demandé, ou son numéro s'il était pris) ;
- `linking_notes_to_update` : les notes dont un lien visait l'ancien titre, chacune avec `path`, `title`, `folder` et, pour une fiche de CRM, `contentType` et `crm`.

**Erreurs** (rien n'est changé) : « `path` is missing » ou « `title` is missing » (champ absent, vide ou fait d'espaces : le « titre est vide » du cas d'usage n'apparaît que sur l'écran) ; fiche de CRM (« le nom d'une fiche de CRM se change dans son écran ») ; contenu introuvable ; contenu qui n'est pas un texte UTF-8 ; stockage indisponible.

**Garde-fou du web** : retenu.

**Exemple** :

```json
{"name": "rename_note", "arguments": {"path": "Projets/budget-2027.md", "title": "Budget 2027 validé"}}
```

Réponse :

```json
{"path": "Projets/budget-2027-valide.md", "title": "Budget 2027 validé",
 "linking_notes_to_update": [{"path": "Réunions/2026-11-20.md", "title": "Réunion du 20 novembre", "folder": "Réunions"}]}
```

## `move_note`

Range une note dans un autre dossier, avec ses pièces jointes et son historique ; elle garde son nom et son titre, sauf si le titre est déjà pris dans le dossier d'arrivée : elle reçoit alors un numéro (« Plan 2 », fiche 0117, comme au déplacement à l'écran), dans son texte et dans son nom, ou, sous un titre libre, le premier suffixe `-2`, `-3`… libre si le nom est pris. Un CRM emporte ses fiches, et un agenda 12 ses événements (archives comprises) : leur dossier le suit et prend le même numéro que lui ; une note ordinaire rangée dans ce dossier reste en place.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de la note : `dossier/nom.md`. |
| `folder` | texte | oui | Le dossier d'arrivée depuis l'espace de travail ; `""` (texte vide) pour la racine. Un `folder` absent n'est plus la racine : il est refusé, pour qu'une note ne soit jamais rangée à la racine par oubli. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** : `path`, le nouveau chemin.

**Erreurs** : « `path` is missing » ; « `folder` is missing: give the destination folder, or an empty text for the root » (absent ou `null`) ; « `folder` must be a text » (un nombre, un booléen, une liste…) ; note introuvable ; dossier d'arrivée invalide ou introuvable (« le dossier « … » n'existe pas ») ; fiche d'un CRM (ou événement d'un agenda 12) qu'on sortirait du dossier de son CRM (« … est une fiche d'un CRM … : elle reste dans le dossier de son CRM », fiche 0156 ; la ranger dans ce même dossier, ou dans l'un de ses sous-dossiers, reste permis) ; dossier d'arrivée qui est celui des fiches d'un CRM (ou des événements d'un agenda 12) pour une note qui n'en est pas une fiche (« le dossier « … » est réservé aux fiches de son CRM (ou aux événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre », fiche 0158) ; note illisible ; stockage indisponible.

**Garde-fou du web** : retenu.

**Exemple** :

```json
{"name": "move_note", "arguments": {"path": "Inbox/idee-de-salon.md", "folder": "Projets/Salons"}}
```

Réponse :

```json
{"path": "Projets/Salons/idee-de-salon.md"}
```

## `trash_note`

Met une note à la corbeille de l'application, avec ses pièces jointes et son historique : jamais effacée, l'utilisateur la restaure. Un CRM part avec ses fiches (entreprises, personnes, actions, projets, avec leurs pièces jointes), un agenda 12 avec ses événements (ouverts et clos) : leur dossier entier s'il ne contient que des fiches ou des événements, sinon ceux-là seuls ; il revient avec eux à la restauration. Une note ordinaire que contiendrait le dossier des fiches (posée hors de l'application, ou là avant le CRM) reste en place.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de la note : `dossier/nom.md`. |
| `workspace` | texte | non | L'espace de travail visé. |

**Rend** : `trashed`, le chemin de la note dans la corbeille : son chemin d'origine, avec le premier suffixe `-2`, `-3`… libre si une note jetée avant elle y porte déjà ce nom.

**Erreurs** : « `path` is missing » ; note introuvable ; stockage indisponible.

**Garde-fou du web** : retenu.

**Exemple** :

```json
{"name": "trash_note", "arguments": {"path": "Inbox/brouillon.md"}}
```

Réponse :

```json
{"trashed": "Inbox/brouillon.md"}
```

## Références

- [0040](../decisions/0040-outils-de-l-application-pour-claude.md) : les outils de l'application.
- [0075](../decisions/0075-modifier-le-texte-d-une-note-par-le-mcp.md) : `replace_in_note`.
- [0076](../decisions/0076-lire-le-texte-d-une-note-par-le-mcp.md) : `read_note`.
- [0090](../decisions/0090-renommer-un-contenu.md) : renommer un contenu à l'écran (que `rename_note` suit depuis le 28/11/2026).
- [0091](../decisions/0091-supprimer-un-crm-avec-ses-fiches.md) : jeter et déplacer un CRM avec ses fiches.
