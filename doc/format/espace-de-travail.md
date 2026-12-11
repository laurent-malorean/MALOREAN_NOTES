# Format : l'espace de travail sur le disque

Ce document décrit comment MALOREAN Notes range un espace de travail sur le disque : ce qu'il lit, ce qu'il écrit, ce qu'il ignore. Il suffit pour créer, lire ou modifier un espace de travail avec un autre outil (Finder, éditeur de texte, script) sans casser ce que l'application attend.

Le format d'un fichier de note est décrit dans `doc/format/note.md`. Les autres contenus ont leur propre format : `doc/format/cahier-de-recherche.md`, `doc/format/carte-mentale.md`, `doc/format/canvas.md`, `doc/format/crm.md`, `doc/format/reporting.md`, `doc/format/in-out.md`, `doc/format/inbox.md`.

## Principe

- Un **espace de travail** est un nom et un dossier du disque choisi par l'utilisateur. Le nom n'est écrit nulle part dans le dossier : il est gardé par l'application (voir « Ce qui n'est pas dans l'espace de travail »).
- Les fichiers sont la seule source de vérité. Aucune base de données, aucun fichier de suivi n'est nécessaire dans le dossier : un dossier qui ne contient que des fichiers `.md` est un espace de travail complet.
- L'espace de travail peut vivre dans iCloud Drive ou tout dossier synchronisé : l'application n'a pas son propre service de synchronisation.
- Les changements faits hors de l'application sont vus par la **surveillance** du dossier et relus aussitôt.

## Vue d'ensemble

```text
Notes/                                  ← racine de l'espace de travail (le dossier choisi)
├── idees-en-vrac.md                    ← une note de la racine
├── mon-idee-du-jour.md                 ← une note
├── mon-idee-du-jour.assets/            ← dossier de pièces jointes de cette note
│   ├── image-2026-11-16-1830.png
│   └── devis signe.pdf
├── Journal/                            ← un dossier : le journal
│   ├── 2026-11-25.md                   ← une note du jour
│   └── 2026-11-26.md
├── Modèles/                            ← un dossier : le dossier des modèles
│   └── reunion.md
├── Travail/
│   ├── Réunions/
│   │   └── lundi.md
│   ├── plan-du-projet.canvas           ← un canvas (voir canvas.md)
│   └── courses (conflit 2026-11-06 08h05).md   ← une copie de conflit
├── .trash/                             ← la corbeille (cachée)
│   ├── Travail/
│   │   └── vieille-note.md
│   └── .history/                       ← historique des notes de la corbeille
├── .history/                           ← l'historique des versions (caché)
│   ├── mon-idee-du-jour.md/
│   │   ├── 2026-11-18 14h30.md
│   │   └── 2026-11-18 14h30 (2).md
│   └── Travail/
│       └── Réunions/
│           └── lundi.md/
│               └── 2026-11-20 09h05.md
└── .pending-gestures/                  ← gestes en attente (caché, voir crm.md)
```

## Racine et dossiers

- La **racine** est le dossier de l'espace de travail lui-même. Elle peut contenir des notes et des dossiers.
- Les **dossiers** sont de vrais dossiers du disque, à toute profondeur. Créer un dossier dans le Finder le fait apparaître dans l'application, et inversement.
- Une note est désignée par son **chemin de note** depuis la racine, séparé par `/` : `Travail/Réunions/lundi.md`, ou `lundi.md` à la racine. Un dossier est désigné de la même façon : `Travail/Réunions` ; la racine est le chemin vide.
- Les noms de dossiers sont gardés tels que l'utilisateur les a écrits : majuscules, accents et espaces intérieurs compris (`Travail`, `Réunions`, `Mes projets`). Ils ne sont jamais convertis en kebab-case.
- Un nom **existant** (lu sur le disque ou dans un chemin déjà donné) est gardé exactement, **espaces au début et à la fin comprises** : `Matériel ` (avec une espace à la fin) est un dossier de l'espace de travail, distinct de `Matériel` ; l'application le liste, le lit, le déplace, le jette et l'indexe comme les autres. Un nom **saisi** (tapé par l'utilisateur, envoyé par une IA pour créer ou renommer) perd ses espaces autour : « Travail  » donne `Travail` (fiche 0161).
- **La casse et la forme Unicode ne distinguent pas deux noms de dossiers** (fiche 0172), comme pour les noms de notes : `Journal`, `journal` et `JOURNAL` sont le même dossier, `é` écrit en un caractère ou en deux aussi ; les accents et les espaces au début et à la fin, eux, distinguent. La comparaison est la même que celle des noms de notes (une seule règle). Le dossier garde la graphie qu'il a sur le disque, jamais mise en minuscules, et c'est ce chemin réel qui sert à y ranger une note : un dossier du journal réglé `Journal` quand `journal` existe range la note du jour dans `journal`, sans créer de doublon ni d'erreur. Créer à la main `journal` quand `Journal` existe est refusé (« existe déjà »). Renommer `travail` en `Travail` (la casse seule) reste permis. Un volume qui distingue la casse et qui porte déjà deux dossiers `Journal/` et `journal/` n'est ni signalé ni fusionné par l'application.

### Ce qui est un dossier de notes

Un dossier du disque est un dossier de l'espace de travail seulement si son nom est un **nom de dossier** accepté. Sont refusés, et donc ignorés avec tout ce qu'ils contiennent (ni listés, ni cherchés, ni indexés, ni étiquetés, ni liés, ni surveillés) :

- un nom vide, ou fait seulement d'espaces ;
- un nom **caché**, dont le premier caractère est `.` (`.trash`, `.history`, `.git`, `.obsidian`…) : ` .x` (une espace avant le point) n'est pas caché ;
- un nom qui contient `/`, `\` ou le caractère nul ;
- un nom qui se termine par `.assets` (majuscules ignorées) : c'est un **dossier de pièces jointes**, jamais un dossier de notes (`voyage.assets ` avec une espace à la fin ne se termine pas par `.assets` : c'est un dossier de notes) ;
- `node_modules` (majuscules ignorées) : un **dossier de dépendances** d'outils de programmation.

Un nom qui commence ou finit par une espace n'est **pas** refusé (fiche 0161) : l'application l'accepte tel quel. Les espaces au début et à la fin comptent dans la comparaison : `Matériel` et `Matériel ` sont deux dossiers, déplacer l'un sur l'autre est refusé (« existe déjà »), jamais fusionné.

Les **liens symboliques** (vers un dossier ou vers un fichier) ne sont jamais suivis : ce ne sont ni des dossiers ni des notes. Un chemin reçu de l'écran, d'un outil MCP ou de Claude qui passe par un dossier lié (`Raccourci/note.md`, où `Raccourci` est un lien vers un dossier hors de l'espace de travail) est refusé comme celui d'un dossier absent : aucune note n'y est lue, écrite, déplacée, mise à la corbeille ni listée. Un seul contrôle le fait, avant chaque opération : le dossier visé, ses liens suivis, doit rester sous la racine de l'espace de travail. La corbeille `.trash`, si c'est un lien vers l'extérieur, n'est pas utilisée non plus (fiche 0146). Il en va de même du dossier de pièces jointes d'une note (`<note>.assets`) et du dossier d'historique d'une note (`.history/<chemin>`) : un lien qui sort de l'espace de travail ne laisse ni lire, ni écrire, ni jeter, ni lister (fiche 0156) ; un lien qui ne mène nulle part compte comme un lien extérieur.

Un nom de dossier fait au plus **255 octets** et un chemin de dossier au plus **512 octets** : au-delà, l'application le refuse avant d'avoir créé le premier niveau (fiche 0156).

L'application refuse de créer ou de renommer un dossier avec un nom refusé ; elle refuse aussi un nom déjà pris dans le dossier parent.

### Dossiers que l'application ne montre pas sans les ignorer

- Le **dossier des fiches** d'un CRM existe sur le disque et ses notes sont indexées, mais la liste des dossiers ne le montre pas. Sa règle est décrite dans `doc/format/crm.md`.

## Notes et autres fichiers

- Une **note** est un fichier dont le nom se termine par `.md` (majuscules ignorées : `Note.MD` est une note), qui ne commence pas par `.` et qui est un fichier ordinaire (pas un lien symbolique). Son nom est lu tel quel : `ma note .md` (une espace avant l'extension) et ` ma note.md` (une espace au début) sont des notes, distinctes de `ma note.md` ; `note.md ` (une espace **après** l'extension) n'est pas une note, son nom ne se termine pas par `.md` (fiche 0161).
- Un fichier qui se termine par `.canvas` est un **canvas** : il suit les mêmes règles de nom et de rangement qu'une note ; son format est dans `doc/format/canvas.md`.
- Tout autre fichier (`.txt`, `.png` hors d'un dossier de pièces jointes, `.pdf`…) est ignoré : ni listé ni indexé, jamais modifié ni supprimé. Une image ou un PDF rangé ainsi peut être joint à une note : il est alors copié dans le dossier de pièces jointes de la note, l'original reste en place.
- Un fichier caché (`.DS_Store`, `.mon-brouillon.md`) n'est jamais une note.
- Les notes d'un dossier sont les fichiers qui sont directement dedans ; celles des sous-dossiers appartiennent aux sous-dossiers.

## Gestes par type de contenu

Ce qu'un geste de l'utilisateur (ou d'un outil MCP) accepte ou refuse selon le type du contenu se retrouve ici, au lieu d'être recomposé à la main dans l'ontologie, les formats et les pages MCP. Chaque nouveau geste ajoute sa colonne ; une case non relevée dit « à relever » : elle se remplit d'après le code (le cas d'usage du geste), jamais d'après une supposition. Relevé du 04/12/2026, colonne « Renommer » d'après `rename_note` et l'ontologie (« Renommage d'un contenu », fiche 0090).

| Type de contenu | Renommer | Déplacer | Corbeille | Exporter | Dupliquer |
|---|---|---|---|---|---|
| Note | oui, le titre `#` change | à relever | à relever | à relever | non existant |
| Carte mentale | oui, le titre `#` change | à relever | à relever | à relever | non existant |
| Cahier de recherche | oui, le titre `#` change | à relever | à relever | à relever | non existant |
| Canvas | oui, le fichier prend le nom du titre | à relever | à relever | à relever | non existant |
| CRM | oui, le dossier de ses fiches le suit | à relever | à relever | à relever | non existant |
| Fiche de CRM | refusé (son écran a son champ de nom ; Rust refuse aussi) | à relever | à relever | à relever | non existant |
| Agenda 12 | oui par l'outil `rename_note`, le dossier de ses événements le suit | à relever | à relever | à relever | non existant |
| Événement d'un agenda 12, reporting | par l'outil : seule la ligne de titre change, le nom du fichier ne change jamais | à relever | à relever | à relever | non existant |

**À décider** (`Dupliquer` est l'exemple de l'essai à froid du 04/12/2026, sans code livré) : quels types se dupliquent. L'essai avait choisi seul : note, carte mentale, cahier de recherche et reporting acceptés ; canvas, CRM, fiche, agenda 12 et événement refusés ; la décision revient à l'utilisateur.

## Nom de fichier d'une note

Le **nom de fichier** d'une note suit son **titre** (le premier titre `#`, voir `doc/format/note.md`).

### Règle titre → nom de fichier (kebab-case)

Le nom est le titre en kebab-case, suivi de `.md` (la règle est appliquée par le domaine : `FileName::from_title` dans `crates/domain/src/file_name.rs`, puis `arrive` de `crates/application/src/use_cases/unique_titles.rs` pour le numéro d'un titre pris, jamais par l'adaptateur de stockage) :

1. les lettres accentuées perdent leurs accents (décomposition Unicode, marques diacritiques retirées) : `é` → `e`, `ç` → `c` ;
2. les lettres A à Z passent en minuscules ;
3. tout caractère qui n'est ni une lettre ASCII ni un chiffre ASCII devient un séparateur : espaces, ponctuation, apostrophes, tirets, `/`, emoji, et aussi les lettres sans équivalent ASCII par décomposition (`œ`, `ß`, `ø`, lettres grecques, cyrilliques, asiatiques…) ;
4. les séparateurs consécutifs sont fusionnés en un seul `-`, sans `-` au début ni à la fin.

Exemples :

- `Mon idée du jour` → `mon-idee-du-jour.md`
- `L'été 2026 : bilan !` → `l-ete-2026-bilan.md`
- `Réunion du 18 novembre 2026` → `reunion-du-18-novembre-2026.md`
- `C++ / Rust` → `c-rust.md`
- `Œuvres` → `uvres.md` (le `Œ` n'a pas d'équivalent ASCII)

Aucune longueur maximale n'est imposée par la règle.

### Note sans titre

- Une note neuve, vide, s'appelle `sans-titre.md` (ou `sans-titre-2.md`, `sans-titre-3.md`… si le nom est pris : elle s'affiche alors « Sans titre 2 », « Sans titre 3 »).
- Un titre qui ne laisse aucun caractère utilisable (`# ???`, `# 🎉`) donne aussi `sans-titre.md`.
- `sans-titre` est le nom par défaut en français, celui de la langue de travail au moment de la création (fiche 0119) ; les noms par défaut de toutes les langues du catalogue (`locales/<langue>/fichiers.ftl`) sont reconnus comme celui d'une note neuve, avec ou sans numéro.
- Une note **qui n'a pas de titre `#`** garde son nom de fichier tel quel à l'enregistrement : une note importée (`Compte rendu Q3.md`) n'est jamais renommée tant qu'on ne lui écrit pas de titre. Dès qu'elle a un titre `#`, son nom le suit.

### Extension d'un fichier Markdown (décision 0174)

- Une note est un fichier dont le nom finit par `.md` ; l'extension se reconnaît sans tenir compte de la casse (`Clients.MD`, `Ma note.Md`, `.mD`). Un canvas (`.canvas`) n'est pas un fichier Markdown.
- L'application n'écrit que `.md` en minuscules. Quand elle trouve un fichier Markdown de l'espace de travail dont l'extension est écrite autrement (à l'ouverture de l'espace, à la reconstruction de l'index, ou quand un fichier arrive ou est renommé depuis le Finder, la surveillance du dossier l'ayant annoncé), elle le renomme : `Clients.MD` devient `Clients.md`, `Ma note.Md` devient `Ma note.md`. Seule l'extension change : le nom principal, le contenu et le dossier de pièces jointes (`Ma note.assets`, qui porte le nom sans extension) ne bougent pas. Un fichier déjà en `.md` n'est jamais réécrit.
- Ne sont pas touchés : les pièces jointes (même un fichier `.MD` rangé dans un dossier `.assets`), les fichiers cachés et techniques, les fichiers qui ne sont pas des notes, les canvas.
- Un renommage refusé (volume en lecture seule, fichier pris par une autre action) laisse le fichier tel quel et s'écrit au journal technique ; l'ouverture de l'espace n'en est pas arrêtée, et un dossier de fiches reste protégé.
- Si `Clients.MD` et `Clients.md` existent comme deux fichiers distincts (volume qui distingue la casse), aucun n'est renommé, rien n'est fusionné ni supprimé ; le conflit s'écrit au journal technique, et le dossier `Clients/` reste protégé s'il est celui de l'un d'eux qui est un CRM.

### Nom déjà pris : suffixes `-2`, `-3`…

- Si le nom voulu est déjà pris par une autre note **du même dossier**, il reçoit le premier suffixe libre : `idee.md`, puis `idee-2.md`, `idee-3.md`… (le suffixe se place avant l'extension). La note elle-même ne compte pas comme une autre.
- **La casse et la forme Unicode ne distinguent pas deux noms** (fiche 0146) : sur le Mac (APFS), `Courses.md` et `courses.md` sont le même fichier, comme `é` écrit en un caractère ou en deux (`e` + accent). Un nom est donc pris dès qu'un autre fichier du dossier porte le même nom à la casse et à la forme Unicode près : une note importée `Courses.md` n'est jamais écrasée par une note dont le titre « Courses » donnerait `courses.md` ; celle-ci reçoit `courses-2.md`. Le stockage lui-même refuse d'écrire, de renommer, de déplacer, de mettre à la corbeille ou de restaurer une note sous un nom pris de cette façon (erreur « nom déjà pris »), quelle que soit la règle qui a calculé le nom. Une note qui ne change que la casse de son propre nom (`courses.md` en `Courses.md`) n'est pas en conflit avec elle-même : c'est permis.
- Deux dossiers différents peuvent contenir chacun `idee.md`.
- La même règle vaut pour une note mise à la corbeille là où une note du même chemin s'y trouve déjà, et, sous un titre libre, pour une note déplacée ou restaurée dans un dossier où son nom est pris.
- **Le titre est unique, pas seulement le nom** (fiche 0117) : un contenu créé, renommé, déplacé ou restauré dans un dossier où un autre porte son titre reçoit un numéro dans son titre (« Idée 2 »), et son nom le suit (`idee-2.md`). Voir `doc/format/note.md`, « Titre unique dans un dossier ». Le suffixe `-2` ci-dessus ne s'applique donc seul qu'aux noms pris sous un titre libre (un nom écrit par un autre outil) et à ce qui n'a pas de titre.

### Quand le nom change

- À chaque enregistrement, le nom est recalculé depuis le titre : changer le titre renomme le fichier (et son dossier de pièces jointes, voir plus bas).
- Exception : une **note du jour** dont le nom est une date (`2026-11-18.md`) et dont le titre est encore cette date en toutes lettres (`# 18 novembre 2026`) garde son nom daté. Voir `doc/format/note.md`, section « Note du jour ».
- Renommer, déplacer ou restaurer une note ne réécrit jamais les liens `[[ ]]` des autres notes : ces liens visent le titre, pas le nom de fichier.

### Noms écrits par d'autres outils

L'application lit toute note dont le nom respecte « Notes et autres fichiers », même s'il n'est pas en kebab-case (`Liste de courses.md`). Elle ne le renomme qu'au premier enregistrement de la note avec un titre `#`.

## Dossier de pièces jointes : `<note>.assets/`

- Chaque note peut avoir **un** dossier de pièces jointes, à côté d'elle, dans le même dossier, nommé comme la note sans son extension, suivi de `.assets` : la note `mon-idee-du-jour.md` a le dossier `mon-idee-du-jour.assets/`.
- Il contient les fichiers joints à cette seule note, directement (pas de sous-dossier). Il n'apparaît jamais comme un dossier de notes.
- Il est créé au premier fichier joint ; une note sans pièce jointe n'en a pas.
- Il suit la note :
  - renommer ou déplacer la note renomme ou déplace son dossier de pièces jointes, et les liens de la note vers ses pièces jointes sont réécrits (voir `doc/format/note.md`, section « Pièces jointes ») ; la réécriture de ces liens est `domain::attachments::relink` (`crates/domain/src/attachments.rs`) ;
  - un renommage ou un déplacement est refusé si le dossier de pièces jointes du nom d'arrivée existe déjà ;
  - mettre la note à la corbeille y emporte son dossier de pièces jointes ; la restaurer le ramène.

### Nom d'une pièce jointe

- **Types acceptés** (extension, majuscules ignorées) : images `png`, `jpg`, `jpeg`, `gif`, `webp`, `heic`, `tiff`, `svg` ; documents `pdf`. L'application refuse tout autre type, et tout fichier de plus de 50 Mo.
- **Image ou PDF collé** : nommé d'après le moment (heure locale, à la minute) : `image-AAAA-MM-JJ-HHMM.<ext>` pour une image (`image-2026-11-16-1830.png`), `document-AAAA-MM-JJ-HHMM.pdf` pour un PDF.
- **Fichier glissé ou joint depuis l'espace de travail** : il garde son nom, rendu sûr :
  - les caractères `/`, `\`, `#`, `?`, `%`, `[`, `]`, `<`, `>` et les caractères de contrôle deviennent `-` ;
  - le nom (sans l'extension) est coupé à 100 caractères ;
  - les espaces autour et les `.` de tête sont retirés ;
  - un nom vide devient `piece-jointe` ;
  - l'extension est écrite en minuscules.
- **Nom déjà pris** : premier suffixe libre `-2`, `-3`… avant l'extension, **sans tenir compte de la casse ni de la forme Unicode**, comme pour les noms de notes (fiche 0173) : `Photo.png` prend `photo.png`, `ÉTÉ.png` prend `été.png`, `é` écrit en un caractère ou en deux (le Finder donne souvent deux) est la même lettre. Le nom ajouté garde sa graphie et reçoit le suffixe (`ÉTÉ-2.png`) ; le premier suffixe libre est cherché par la même comparaison (`été.png` et `ÉTÉ-2.PNG` présents : le suivant est `-3`). Un fichier existant n'est jamais écrasé, et garde son nom (aucun renommage ni migration). Le stockage refuse aussi, sur un volume qui distingue la casse, d'écrire sous un nom équivalent à un fichier présent. Aucune déduplication par contenu : deux fichiers identiques reçoivent chacun leur nom.
- Un fichier déposé à la main dans le dossier `.assets` est reconnu comme pièce jointe s'il a une extension acceptée, un nom non vide qui ne commence pas par `.`, et aucun séparateur.

## Corbeille : `.trash/`

- La **corbeille** est le dossier caché `.trash/` à la racine. Étant caché, il n'apparaît jamais parmi les dossiers, dans la liste des notes ni dans la recherche.
- Il est créé à la première mise à la corbeille.
- Un élément supprimé y garde **son chemin d'origine** : `Travail/lundi.md` va dans `.trash/Travail/lundi.md`. Une note part avec son dossier de pièces jointes ; un dossier part entier.
- Aucune métadonnée (date de suppression, origine) n'est écrite : le chemin dans la corbeille suffit à restaurer.
- **Collisions dans la corbeille** :
  - une note mise à la corbeille là où une note du même chemin s'y trouve déjà reçoit le premier suffixe libre (`lundi-2.md`), et les liens vers ses pièces jointes sont réécrits ;
  - un dossier dont le chemin est déjà pris dans la corbeille devient `Nom 2`, `Nom 3`… (une espace puis le numéro, comme le Finder) ; le chemin est pris à la casse près : `travail` jeté quand la corbeille contient `Travail` devient `travail 2` (fiche 0172).
- **Restaurer** remet l'élément à son chemin d'origine, en recréant les dossiers manquants. Une note dont le titre est pris reçoit un numéro (« Idée 2 »), dont le nom est pris sous un titre libre le premier suffixe libre. Un dossier restauré là où un dossier du même nom existe, à la casse près (`Travail` de la corbeille, `travail` dans l'espace), est fusionné, élément par élément, dans le dossier qui existe ; aucun fichier n'est jamais remplacé en silence. Les dossiers de la corbeille laissés vides disparaissent (les fichiers cachés comme `.DS_Store` ne comptent pas).
- La racine de l'espace de travail ne va jamais à la corbeille.
- La corbeille ne se vide **qu'à la main**, dans l'application (après confirmation) ou en supprimant le dossier `.trash/`. Vider la corbeille supprime `.trash/` entier, historique des notes jetées compris.

## Historique des versions : `.history/`

### Emplacement

- L'**historique** est le dossier caché `.history/` à la racine. Il n'est ni listé, ni cherché, ni indexé, ni étiqueté, ni surveillé.
- Chaque note y a un dossier **à son propre chemin, nom de fichier complet compris** (`.md` inclus) : la note `Travail/Réunions/lundi.md` a ses versions dans `.history/Travail/Réunions/lundi.md/`. Ainsi, une note `lundi.md` et un sous-dossier `lundi` ne partagent jamais le même dossier d'historique.
- L'historique d'une note de la corbeille est rangé à `.trash/.history/<chemin de la note dans la corbeille>/`.

### Fichiers de version

- Une **version** est une copie exacte du texte de la note (en-tête compris), dans un fichier Markdown ordinaire, lisible dans le Finder.
- Son nom est le moment où elle a été gardée, à la minute, en heure locale : `AAAA-MM-JJ HHhMM.md`, par exemple `2026-11-18 14h30.md`.
- Une deuxième version gardée dans la même minute s'appelle `2026-11-18 14h30 (2).md`, puis `(3)`… Le rang est un nombre d'au moins 2, écrit sans zéro devant.
- Les versions se rangent par moment, puis par rang.
- Un fichier du dossier d'historique dont le nom ne suit pas exactement ce format est ignoré (jamais lu, jamais supprimé). Une version en cours d'écriture est un fichier caché (`.2026-11-18 14h30.md`), renommé une fois complet.
- Une version n'est jamais gardée si son texte est identique à celui de la version la plus récente.

### Quand une version est gardée

- 5 minutes après la première frappe dans une note (le délai repart à la frappe qui suit) ;
- en quittant la note (onglet fermé, autre note montrée), en quittant l'application ou en changeant d'espace de travail, si la note a été enregistrée depuis sa dernière version ;
- juste avant un changement venu de l'extérieur : le texte que l'application connaissait est gardé s'il n'est plus celui du disque (la version porte le moment où le changement a été vu) ;
- avant une restauration de version : le texte actuel est gardé d'abord.

### Conservation

À chaque nouvelle version d'une note, l'application retire de son dossier d'historique les versions qui ne sont plus conservées :

- toutes les versions des dernières 24 heures sont gardées ;
- au-delà de 24 heures et jusqu'à 30 jours, seule la plus récente de chaque jour (jour calendaire) est gardée ;
- au-delà de 30 jours, seule la plus récente de chaque semaine (du lundi au dimanche) est gardée.

Les âges sont comptés en minutes depuis le moment de la nouvelle version. Les versions des autres notes ne sont pas touchées.

### L'historique suit la note

- Renommer ou déplacer une note (y compris le renommage qui suit le titre) déplace son dossier d'historique ; déplacer ou renommer un dossier déplace l'historique de toutes ses notes.
- Mettre une note ou un dossier à la corbeille déplace son historique sous `.trash/.history/` ; restaurer le ramène sous `.history/`. Si le dossier d'arrivée existe déjà, les versions y sont versées une à une (une version du même nom est remplacée).
- Une note supprimée hors de l'application garde son historique dans `.history/`.

## Copie de conflit

Quand une note a changé à la fois dans l'application et sur le disque, l'application ne perd rien : elle crée à côté de la note une **copie de conflit**, `<nom sans extension> (conflit AAAA-MM-JJ HHhMM).md` (par exemple `courses (conflit 2026-11-06 08h05).md`), qui garde la version trouvée sur le disque. Si ce nom est pris, il reçoit le premier suffixe libre (`courses (conflit 2026-11-06 08h05)-2.md`). C'est une note ordinaire.

## Gestes en attente : `.pending-gestures/`

Le dossier caché `.pending-gestures/` à la racine garde, le temps de les appliquer, les changements qui touchent plusieurs fichiers d'un CRM. Il n'est ni listé, ni indexé, ni surveillé, et il est vide en temps normal. Voir `doc/format/crm.md`.

## Fichiers temporaires

Une note est toujours écrite de façon atomique (fiche 0146) : d'abord un fichier caché au **nom unique à chaque écriture** (`.<seize chiffres hexadécimaux>.enregistrement`, tirés au hasard) dans le même dossier, écrit en entier et mis sur le disque, puis renommé à la place de la note. Deux écritures de la même note qui se croisent (l'écran et un outil MCP) ne partagent donc jamais de fichier temporaire : l'une des deux l'emporte, entière. L'application garde en outre chaque note le temps d'un enregistrement : la lecture du fichier, la comparaison avec ce que l'écran connaît et l'écriture se suivent sans qu'une autre écriture de la même note s'intercale ; la seconde trouve la version de la première et la garde dans une copie de conflit. Une pièce jointe est écrite de la même façon dans son dossier `.assets` : fichier caché puis lien sous son vrai nom, qui échoue si le nom est pris.

Un fichier `*.enregistrement` laissé par une coupure en pleine écriture peut être supprimé sans risque ; l'application retire elle-même, à l'ouverture de l'espace de travail, ceux qui datent de plus d'une heure (un plus récent peut être une écriture en cours). Les dossiers cachés (`.obsidian`, `.git`…) et les liens symboliques ne sont pas parcourus.

L'index est un cache des fichiers : si l'application ne peut pas le mettre à jour après avoir écrit un fichier (disque plein, base verrouillée), l'écriture réussit quand même, l'index est signalé à reconstruire, et il se remet à jour sur les fichiers au changement suivant qu'il peut suivre ou à la prochaine mise à jour de l'espace de travail.

## Encodage et fins de ligne

- Les notes sont en **UTF-8**, sans marque d'ordre des octets (BOM) : avec un BOM, la première ligne `---` d'un en-tête n'est pas reconnue.
- Une note qui n'est pas de l'UTF-8 valide reste listée, avec un titre tiré de ce qui est lisible, mais l'application refuse de l'ouvrir et ne l'écrit jamais, pour ne pas l'abîmer.
- Les fins de ligne `LF` (`\n`) et `CRLF` (`\r\n`) sont lues toutes les deux.
- Épingler, désépingler, changer les étiquettes, renommer par « Renommer… » ou mettre à jour les liens vers les pièces jointes ne touchent que les lignes concernées et gardent les fins de ligne de la note (une ligne ajoutée à l'en-tête reprend celle de la ligne `---` d'ouverture ; un en-tête créé prend `CRLF` si la note en contient, `LF` sinon).
- Une note modifiée dans l'éditeur de l'application est enregistrée avec des fins de ligne `LF`. Une note ouverte sans être modifiée n'est pas réécrite.
- La date de modification du fichier sert au tri par date ; épingler ou désépingler une note la conserve.

## Ce qui n'est pas dans l'espace de travail

Rien de ce qui suit n'est écrit dans le dossier de l'espace de travail ; tout se reconstruit ou se rechoisit sans perte de notes :

- **L'index** (index de mots et index de sens) : un fichier SQLite par espace de travail, `~/Library/Application Support/com.malorean.notes/index-<empreinte>.sqlite`, où l'empreinte est le FNV-1a 64 bits du chemin du dossier, en 16 chiffres hexadécimaux. C'est un cache, reconstructible à tout moment depuis les fichiers (« Reconstruire l'index »).
  - Il garde pour chaque note son titre, ses étiquettes, son type, son texte, ses entrées ou ses nœuds, et **les liens entre notes qu'elle écrit** (table `links` : la cible telle qu'écrite et la clé de son nom ; jamais ce que le lien désigne, qui dépend des titres des autres notes, fiche 0159). Les liens entrants d'une note se lisent là, sans relire aucune note.
  - Chaque segment de l'index de sens a sa sorte (colonne `annotation` : 1 pour le texte d'une annotation, 0 pour du texte de la note ; voir `doc/specs/annotations.md`).
  - Il porte un numéro de format (`PRAGMA user_version`, 11 aujourd'hui). Un index d'un autre format, abîmé ou incomplet est remplacé par un index vide que l'application remplit depuis les fichiers ; seuls deux formats sont migrés sur place, sans perdre leurs segments ni leurs vecteurs de sens : le format 10 (sans la sorte des segments) reçoit la colonne de la sorte, chaque segment gardé devenant un segment de texte de même clé ; le format 9 (sans les liens) reçoit d'abord sa table des liens, refaite d'après le texte qu'il garde, puis la colonne de la sorte.
- **Les préférences de l'application** : `~/Library/Application Support/com.malorean.notes/preferences.json` : la liste des espaces de travail (nom et dossier), le dernier ouvert, et pour chacun son **dossier des modèles**, sa **note des favoris** (son chemin ; voir `doc/format/note.md`, « La note des favoris »), son autorisation pour les IA et les réglages de son **IN/OUT** (objet `in_out`, absent tant qu'il est celui par défaut : `active`, `true` quand l'IN/OUT est activé, et les poids `small`, `medium`, `large`, chacun absent tant qu'il vaut son défaut, 1, 3 et 10 ; un poids illisible ou hors de 1 à 100 vaut son défaut) et ceux de son **Inbox** (objet `inbox`, absent tant qu'elle n'est pas activée : `active`, `true` quand l'Inbox est activée ; désactivée par défaut).
  - Le fichier porte un champ `version` (`1` aujourd'hui), écrit à chaque enregistrement ; un fichier sans ce champ est lu comme de version 1.
  - Un fichier qui ne se lit pas (JSON abîmé, texte non UTF-8) n'est jamais écrasé : il est mis de côté, en entier, sous `preferences.json.abime` (ou `preferences.json.abime-AAAA-MM-JJ-HHMMSS`, la date UTC de sa dernière modification, plus `-2`, `-3`… si ce nom est pris : aucune copie n'est écrasée), puis l'application repart des valeurs par défaut. La liste des espaces de travail est alors à rajouter, ou à récupérer dans la copie, qui se lit comme le fichier d'origine.
  - `annotations_panel_shown` : `false` quand le panneau des annotations est masqué (réglage de l'application, pour toutes les notes : `doc/specs/annotations.md`, § 2.2) ; absent quand il est montré, la valeur par défaut, donnée par Rust seul.
  - Deux réglages enregistrés en même temps sont tous les deux gardés (relecture et écriture sous verrou), et chaque enregistrement passe par un fichier temporaire à nom unique puis un renommage.
- **Les modèles de sens** téléchargés : `~/Library/Application Support/com.malorean.notes/models/`.
- **Les réglages de confort** gardés par l'interface pour chaque espace de travail : disposition des colonnes, dossiers pliés, tri de la liste, notes récentes, et réglages du **journal** (son dossier, « Journal » par défaut, et la création de la note du jour au lancement) et des **reportings** (leur dossier, `agenda52` par défaut, le premier jour de la semaine, lundi par défaut, et les jours actifs, lundi à vendredi par défaut).

## Références

- `doc/decisions/0002-notes-markdown-nom-tire-du-titre.md`
- `doc/decisions/0008-sous-dossiers.md`
- `doc/decisions/0012-corbeille.md`
- `doc/decisions/0013-pieces-jointes-collees.md`
- `doc/decisions/0014-modifications-externes.md`
- `doc/decisions/0023-note-du-jour.md`
- `doc/decisions/0024-espaces-de-travail.md`
- `doc/decisions/0028-index-sqlite.md`
- `doc/decisions/0030-historique-des-versions.md`
- `doc/decisions/0044-index-de-sens-dans-le-fichier-de-l-index.md`
- `doc/decisions/0058-crm-stockage.md`
- `doc/decisions/0077-dossier-des-modeles-pour-les-ia.md`
- `doc/decisions/0089-dossiers-de-fiches-cachees.md`
