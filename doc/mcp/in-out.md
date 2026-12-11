# IN/OUT

Quatre outils : lire l'IN/OUT d'une période, ajouter, modifier et supprimer un IN ou un OUT. Ils passent par les mêmes cas d'usage que l'écran IN/OUT de l'application, donc par les mêmes règles (spécification : [`doc/specs/in-out.md`](../specs/in-out.md), format de fichiers : [`doc/format/in-out.md`](../format/in-out.md)).

Un IN est ce qu'on apprend (lire un article, une partie de livre, un livre), un OUT ce qu'on produit (écrire un article, réaliser une fonction, sortir une application). Chacun est une note du dossier `in-out/` (`type: in` ou `type: out`) qui porte un titre, une taille (`small`, `medium` ou `large`), un mois et une année, et en option un lien vers une note et un texte. `search_notes` les trouve avec `content_type` `in` ou `out` ; `read_note` les lit comme des notes simples.

Règles communes :

- **L'IN/OUT doit être activé** dans les Réglages de l'espace de travail visé (catégorie « IN/OUT ») : sinon chaque outil est refusé (« L'IN/OUT n'est pas activé dans cet espace de travail. »). Les poids des tailles (par défaut SMALL 1, MEDIUM 3, LARGE 10 points) se règlent au même endroit et ne se changent pas par les outils.
- **Un mois futur est refusé** : le mois et l'année ne peuvent pas venir après le mois courant de l'horloge du Mac. Le mois va de 1 à 12, l'année s'écrit sur quatre chiffres.
- **Un mois d'avant 1900 est refusé** (« Un mois d'avant 1900 est refusé. »), comme à l'écran ; `change_in_or_out` accepte une année plus ancienne si l'IN ou l'OUT en porte déjà une (fichier écrit à la main), jusqu'à la sienne.
- **Les chiffres sont calculés à la lecture** : les points d'un IN ou d'un OUT sont le poids de sa taille au moment de la lecture ; la part de l'IN et de l'OUT se calcule sur les points, en entiers dont la somme fait 100.
- **Un fichier illisible** (titre, taille, mois ou année absent ou faux, ou mois futur) est laissé de côté par `read_in_out`, qui le nomme dans `unreadable` ; aucun outil ne le change ni ne l'efface de lui-même.
- `add_in_or_out`, `change_in_or_out` et `delete_in_or_out` créent, changent ou mettent à la corbeille une note : ils sont **retenus par le garde-fou du web**. `read_in_out` ne change rien.
- Les messages d'erreur sont ceux de l'interface, en français, sauf ceux qui parlent à l'IA (argument manquant ou de mauvaise sorte), en anglais ; un appel refusé n'écrit rien.

Tous les outils de cette page acceptent le paramètre facultatif `workspace` ([règles communes](README.md#règles-communes)).

## `read_in_out`

Lit l'IN/OUT d'une période : ses chiffres, mois par mois, ses IN et ses OUT et ses fichiers illisibles.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `year` | entier | non | Une année civile, de janvier à décembre (`2026`). |
| `months` | entier | non | Un nombre de mois glissants : 3, 6 ou 12 (le mois courant, même pas fini, et ceux qui le précèdent). |
| `workspace` | texte | non | L'espace de travail visé. |

Sans `year` ni `months` : l'année civile en cours. Les deux ensemble sont refusés.

**Réponse** : `current_year` et `current_month` ; `weights` (`small`, `medium`, `large`) ; `total` (`points_in`, `points_out`, `count_in` et `count_out` par taille SMALL, MEDIUM, LARGE, `percent_in` et `percent_out`, absents pour une période sans IN ni OUT) ; `months` (chaque mois de la période, du plus ancien au plus récent : `year`, `month`, `future` pour un mois pas encore arrivé, `tally` comme `total`, absent pour un mois sans IN ni OUT) ; `entries` (chaque IN et OUT de la période, du mois le plus récent au plus ancien : `path`, `title`, `kind`, `size`, `month`, `year`, `link`, `text`, `points`) ; `unreadable` (`path` et `reason` : `title`, `size`, `month`, `year` ou `future`) ; `years` (les années qui ont un IN ou un OUT, et l'année en cours, de la plus récente à la plus ancienne).

## `add_in_or_out`

Ajoute un IN ou un OUT : une note du dossier `in-out/` (créé s'il manque), nommée d'après son titre sans prendre un nom déjà pris.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `title` | texte | oui | Le titre, non vide. |
| `kind` | texte | oui | `in` ou `out`. |
| `size` | texte | oui | `small`, `medium` ou `large`. |
| `month` | entier | oui | Le mois, de 1 à 12. |
| `year` | entier | oui | L'année, sur quatre chiffres. |
| `link` | texte | non | Le titre d'une note liée, sans crochets. |
| `text` | texte | non | Le texte libre. |
| `workspace` | texte | non | L'espace de travail visé. |

**Réponse** : `path`.

## `change_in_or_out`

Donne à un IN ou à un OUT tout ce qu'il porte, avec les mêmes règles que l'ajout. Seul ce qui diffère est réécrit dans sa note ; le reste du fichier est gardé. Un lien ou un texte absent est retiré.

**Paramètres** : `path` (texte, obligatoire : le chemin de l'IN ou de l'OUT, tel que `read_in_out` le donne), puis les mêmes que `add_in_or_out`.

**Réponse** : `path`. Refusé si la note n'existe plus (« Cet IN ou cet OUT n'existe plus. ») ou si elle n'est pas un IN ni un OUT du dossier `in-out/` (« Cette note n'est ni un IN ni un OUT. »).

## `delete_in_or_out`

Supprime un IN ou un OUT : sa note va à la corbeille, d'où elle se restaure comme toute note.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | oui | Le chemin de l'IN ou de l'OUT. |
| `workspace` | texte | non | L'espace de travail visé. |

**Réponse** : `trash_path`, son chemin dans la corbeille. Mêmes refus que `change_in_or_out`.
