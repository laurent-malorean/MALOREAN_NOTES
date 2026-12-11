# 0185 — Un élément de l'Inbox est une note, image et PDF compris

- **Date** : 2026-12-10
- **Statut** : acceptée (décision de l'agent chargé du cœur de l'Inbox, dans le cadre de la spécification validée `doc/specs/inbox.md`)
- **Format** : `doc/format/inbox.md`.

## Contexte

Chaque élément de l'Inbox doit garder son moment d'ajout (il le range dans sa semaine), rester lisible hors de l'application, ne jamais en écraser un autre, partir à la corbeille et en revenir. Un texte est naturellement une note Markdown avec un en-tête. Pour une image ou un PDF, deux façons de garder le moment d'ajout étaient possibles :

1. **La date du fichier** (date de modification ou de création) : rien d'autre à écrire, mais elle change à la moindre copie, synchronisation (iCloud, Git), restauration ou retouche de l'image ; le rangement par semaine deviendrait faux sans que rien ne le dise.
2. **Un fichier compagnon** qui porte le moment : un fichier de plus, mais qui ne bouge pas.

Le stockage des notes (`NoteStore`) ne sait mettre à la corbeille, restaurer, verrouiller et indexer que des notes et leur dossier de pièces jointes ; il n'a aucune suppression d'un fichier isolé.

## Décision

- **Tout élément est une note** `inbox/AAAA-MM-JJ-HHMM.md` de type `inbox`, dont l'en-tête porte sa sorte (`texte`, `adresse-web`, `image`, `pdf`) et son moment d'ajout (`ajout`).
- **Une image ou un PDF est la pièce jointe de sa note** : le fichier copié tel quel dans `inbox/<nom>.assets/`, nommé comme une pièce jointe glissée ; l'en-tête le nomme (`fichier`) et le texte de la note est le lien vers lui, que tout outil Markdown montre.
- **Le nom vient du moment d'ajout**, avec `-2`, `-3`… s'il est pris (règle commune des noms de fichiers, `arrive`) : les noms se rangent dans l'ordre d'arrivée et ne se marchent jamais dessus.
- **Un type de contenu `inbox`** (`ContentType::InboxItem`) dit qu'une note est un élément : le dossier `inbox/` se cache de l'arbre tant qu'il ne contient que des éléments, comme celui de l'IN/OUT.

## Conséquences

- Supprimer, restaurer, verrouiller une écriture, chercher et indexer un élément passent par les mêmes portes qu'une note, sans nouveau port.
- Coller une image ou un PDF dans une note est une copie de pièce jointe (`AttachFile`), puis la mise à la corbeille de l'élément : rien n'est perdu si l'une des deux étapes échoue (au pire l'élément reste dans l'Inbox).
- Le dossier `inbox/` vu dans le Finder contient une note par élément et, pour une image ou un PDF, un dossier `.assets` à côté : un peu plus de fichiers qu'une simple pile d'images, en échange d'un moment d'ajout qui ne ment jamais.
