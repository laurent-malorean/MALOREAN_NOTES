# Format de fichiers de l'Inbox

Ce document est la seule description du format de fichiers de l'Inbox : son dossier et le fichier d'un élément. Il suffit pour lire ou écrire un élément avec un autre outil (Obsidian, le Finder, un script, une IA) sans lire le code de l'application. Ce que l'application fait des éléments est dans `doc/specs/inbox.md`. Le choix d'une note par élément, image et PDF compris, est expliqué dans la fiche `doc/decisions/0185-element-de-l-inbox-une-note.md`.

Les règles communes à toute note (forme de l'en-tête, pièces jointes) sont dans `doc/format/note.md` ; l'espace de travail et la corbeille dans `doc/format/espace-de-travail.md`. Un élément est une note : tout ce qui vaut pour une note vaut pour lui, sauf ce que ce document précise.

## 1. Vue d'ensemble

```
inbox/                                   dossier de l'Inbox (nom fixe)
├── 2026-12-10-1830.md                   sorte: texte
├── 2026-12-10-1832.md                   sorte: adresse-web
├── 2026-12-10-1835.md                   sorte: image
├── 2026-12-10-1835.assets/
│   └── capture.png                      le fichier de l'image
├── 2026-12-10-1835-2.md                 sorte: pdf, ajouté dans la même minute
└── 2026-12-10-1835-2.assets/
    └── facture.pdf                      le fichier du PDF
```

- Un **élément** est un fichier `.md` posé directement dans le dossier `inbox/` à la racine de l'espace de travail, dont l'en-tête déclare `type: inbox`. Un fichier rangé plus profond, ou sans ce `type:`, n'est pas un élément.
- Une **image** ou un **PDF** est le fichier lui-même, copié dans le dossier de pièces jointes de sa note (`<nom>.assets/`, comme toute pièce jointe) ; la note de l'élément porte son moment d'ajout et le lien vers lui.
- L'activation est un réglage de l'espace de travail, gardé dans les préférences de l'application, jamais dans l'espace de travail. Désactiver l'Inbox ne touche à aucun fichier.
- Le regroupement par semaine et le nombre d'éléments se calculent à la lecture, jamais écrits.

## 2. Nom de fichier

- Le **moment d'ajout**, à la minute : `AAAA-MM-JJ-HHMM.md` (`2026-12-10-1830.md`).
- Nom déjà pris (deux éléments dans la même minute, ou un fichier posé à la main) : `-2`, `-3`, etc. (`2026-12-10-1830-2.md`). Les noms ne se marchent jamais dessus : un élément n'en écrase jamais un autre.
- Le nom ne change jamais après l'ajout, même quand le texte de l'élément change.
- Le fichier d'une image ou d'un PDF garde son nom, rendu sûr comme celui d'une pièce jointe glissée (`doc/format/note.md`, pièces jointes) ; une image collée sans nom (capture d'écran) reçoit le nom tiré du moment, `image-2026-12-10-1835.png`.

## 3. Contenu

### 3.1 Texte

```markdown
---
type: inbox
sorte: texte
ajout: 2026-12-10 18h30
---
Rappeler Paul pour **le devis**.

- relire la clause 3
```

- `type` : obligatoire, `inbox`, en minuscules.
- `sorte` : obligatoire, `texte`, `adresse-web`, `image` ou `pdf`, en minuscules.
- `ajout` : obligatoire, le moment d'ajout `AAAA-MM-JJ HHhMM`, heure locale du Mac.
- Le texte de l'élément est tout ce qui suit l'en-tête : du Markdown libre, comme une note (titres, listes, graphes…). Un fichier `.txt` ou `.md` jeté dans l'Inbox devient un élément texte : son contenu est ce texte.

### 3.2 Adresse web

```markdown
---
type: inbox
sorte: adresse-web
ajout: 2026-12-10 18h32
adresse: https://exemple.org/article
titre: Le titre de la page
resume: Les premières lignes de la page.
site: Exemple
image: apercu.png
---
<https://exemple.org/article>
```

- `adresse` : obligatoire, une adresse `http://` ou `https://`, sans espace.
- `titre`, `resume`, `site` : facultatifs, ce qui a été lu de la page **une seule fois, à l'ajout** (son titre, son résumé ou le début de l'article, le nom du site). Absents si la page n'a pas pu être lue : l'aperçu montre alors l'adresse seule.
- `image` : facultatif, le nom de la copie locale de l'image de la page, rangée dans le dossier de pièces jointes de l'élément (`2026-12-10-1832.assets/apercu.png`). L'application l'écrit `apercu.png`, `apercu.jpg`, `apercu.gif` ou `apercu.webp` (seuls types copiés) ; à la lecture, toute image est acceptée.
- L'application coupe le titre à 200 caractères, le résumé à 300 et le site à 80 (`…` en fin), chacun sur une ligne (fiche `doc/decisions/0186-apercu-d-une-adresse-web-lu-a-l-ajout.md`).
- Le texte sous l'en-tête répète l'adresse pour qu'elle soit cliquable dans un autre outil ; l'application ne le lit pas.

### 3.3 Image et PDF

```markdown
---
type: inbox
sorte: image
ajout: 2026-12-10 18h35
fichier: capture.png
---
![](2026-12-10-1835.assets/capture.png)
```

- `fichier` : obligatoire, le nom du fichier dans le dossier de pièces jointes de l'élément : une image (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) pour la sorte `image`, un PDF pour la sorte `pdf`.
- Le texte sous l'en-tête est le lien vers le fichier (`![](…)` pour une image, `[facture.pdf](…)` pour un PDF), pour qu'un autre outil le montre ; l'application ne le lit pas.

### 3.4 Règles de lecture et d'écriture de l'en-tête

Les règles du CRM (`doc/format/crm.md`, §§ 4.2 à 4.4) : une valeur peut être entre guillemets ; modifier le texte d'un élément texte ne change que le texte sous l'en-tête, l'en-tête reste identique.

## 4. Ordre de la liste

- Les éléments se rangent par **semaine** du lundi au dimanche, numérotée selon la règle ISO 8601 : l'année d'une semaine est celle de son jeudi (le lundi 29 décembre 2025 est dans la semaine 1 de 2026).
- La semaine la plus récente d'abord ; dans une semaine, le moment d'ajout le plus récent en haut ; dans la même minute, le numéro de nom le plus grand (le dernier ajouté) en haut.

## 5. Élément illisible

Un fichier de type `inbox` du dossier `inbox/` dont la `sorte` est absente ou inconnue, dont l'`ajout` est absent ou faux, dont l'`adresse` manque (adresse web) ou dont le `fichier` manque ou n'est pas de sa sorte (image ou PDF) est illisible : laissé de côté et nommé à part, jamais modifié ni effacé par l'application.

## 6. Dossier caché

Le dossier `inbox/` ne se montre pas dans l'arbre des dossiers tant qu'il ne contient que des éléments posés directement dedans : on y passe par l'entrée « Inbox ». Une note ordinaire posée à la main (ou rangée plus profond) le rend visible, pour qu'elle reste atteignable. Les éléments restent trouvés par la recherche.

## 7. Collage et suppression

- **Supprimer** un élément met sa note et son dossier de pièces jointes à la corbeille, d'où ils se restaurent comme une note.
- **Coller** un élément dans une note y écrit son texte, un lien `[titre](adresse)` (l'adresse seule `<adresse>` si la page n'a pas été lue), ou copie son fichier dans le dossier de pièces jointes de la note visée (nom pris : `-2`, `-3`…) et rend le lien vers lui ; l'élément part ensuite à la corbeille.
