# Inbox

Un seul outil : ajouter un élément à l'Inbox. Il passe par le même cas d'usage que l'écran de l'Inbox, donc par les mêmes règles (spécification : [`doc/specs/inbox.md`](../specs/inbox.md), § 10 ; format de fichiers : [`doc/format/inbox.md`](../format/inbox.md)).

L'Inbox est l'endroit où l'on jette vite un texte, une adresse web, une image ou un PDF, avant de coller chaque élément dans la note où il doit aller. **Les IA ajoutent, elles ne dépilent pas** : choisir où va un élément est le travail d'un humain. Aucun outil ne lit, ne coupe ni ne supprime un élément ; `search_notes` les trouve quand même (`content_type` `inbox`), comme toute note.

Règles :

- **L'Inbox doit être activée** dans les Réglages de l'espace de travail visé (catégorie « Inbox ») : sinon l'outil est refusé (« L'Inbox n'est pas activée dans cet espace de travail. »), avant tout autre contrôle.
- **Un texte ou un fichier, jamais les deux** : `text` ou `file`. Un texte qui n'est qu'une adresse `http` ou `https` devient un élément adresse web ; un autre texte, un élément texte (Markdown).
- **Un fichier est une image ou un PDF déjà rangé dans l'espace de travail**, désigné par son chemin (`Documents/plan.pdf`) : l'outil n'accepte aucun contenu brut (ni base64, ni chemin hors de l'espace de travail ; un lien symbolique qui en sort est refusé). Le fichier est copié dans l'Inbox, l'original reste où il est. Images acceptées : PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG ; 50 Mo au plus. Tout autre fichier est refusé avec un message qui le nomme ; pour un fichier texte, donner son contenu dans `text`.
- **Une adresse web est lue une fois** (titre, résumé, nom du site, copie de l'image), comme à l'écran : l'appel attend la lecture, 5 secondes au plus pour la page et autant pour l'image ; une page qui ne se lit pas laisse l'adresse seule, sans erreur. Une adresse du Mac ou du réseau local (`localhost`, `192.168.…`, un nom sans point…) n'est jamais lue (fiche `doc/decisions/0186-apercu-d-une-adresse-web-lu-a-l-ajout.md`).
- L'outil crée une note : il est **retenu par le garde-fou du web**.
- Les messages d'erreur sont ceux de l'interface, en français, sauf ceux qui parlent à l'IA (argument manquant ou en trop), en anglais ; un appel refusé n'écrit rien.

L'outil accepte le paramètre facultatif `workspace` ([règles communes](README.md#règles-communes)).

## `add_to_inbox`

Ajoute un élément à l'Inbox : sa note `inbox/AAAA-MM-JJ-HHMM.md` (moment d'ajout, `-2`, `-3`… si le nom est pris) et, pour une image ou un PDF, sa copie dans les pièces jointes de cette note.

**Paramètres** :

| Nom | Type | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | non | Le texte à jeter : du Markdown, ou une adresse web seule. |
| `file` | texte | non | Une image ou un PDF de l'espace de travail : `Documents/plan.pdf`. |
| `workspace` | texte | non | L'espace de travail visé. |

**Réponse** : `path`, le chemin de la note de l'élément.

```json
{ "path": "inbox/2026-12-10-1830.md" }
```

**Refus** : Inbox non activée ; `text` et `file` ensemble (« give `text` or `file`, not both ») ; ni l'un ni l'autre, ou un texte vide (« give `text` or `file` ») ; un fichier qui n'est ni une image ni un PDF (« « liste.zip » est refusé : … ») ; un fichier absent ; un chemin hors de l'espace de travail.
