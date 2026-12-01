# Écran principal : le haut et les onglets

Spécification fonctionnelle (30/11/2026), demandée par l'utilisateur (première proposition, partie haute, de la section « 1. Écran principal » du rapport d'audit de l'interface). Ce document se lit seul. Elle remplace ce que disaient « Une seule bande en haut de la fenêtre » et « Bande du haut centrée » sur le contenu et la disposition de la bande du haut (le bouton des panneaux, la bande unique à la place de la barre de titre et le glisser de la fenêtre restent).

## 1. Besoin

La bande du haut portait dix-sept boutons-icônes sans libellé : mise en forme, insertion, copies, plan, machine à écrire, concentration, plein écran, Claude. Ils restaient affichés sur une carte mentale ou un canvas, où la mise en forme ne sert à rien. La barre des étiquettes prenait une rangée entière, même vide. L'onglet actif se distinguait à peine des autres.

## 2. Comportement

### 2.1 La bande du haut

- **Six contrôles seulement**, de gauche à droite : le bouton des panneaux latéraux (inchangé : nom, bulle d'aide, Cmd+0, icône selon l'état), « Note précédente » et « Note suivante » (flèches « ← » et « → »), puis, à droite, le champ de recherche, « Focus » (concentration), « Plein écran » et « Claude ».
- **Précédent et suivant sont les flèches du parcours de l'onglet**, qui étaient en tête de chaque colonne, devant ses onglets : elles passent dans la bande et visent l'onglet actif de la colonne active. Même effet qu'avant (la note d'avant ou d'après, à la même position). Elles sont toujours là ; grisées quand l'onglet n'a pas de parcours, ou pas de note avant, ou pas de note après. Les colonnes n'ont plus de flèches en tête.
- **Le champ de recherche** ne change pas (« Rechercher dans toutes les notes », sa fenêtre de résultats, son raccourci). Aucune indication de raccourci n'y est ajoutée : Cmd+K est le raccourci de « Lien », il ne change pas.
- **Une seule ligne**, toujours, rangée à droite de la bande ; le champ de recherche rétrécit (jusqu'à 6 rem) quand la place manque. Les deux et trois lignes d'avant disparaissent, faute de boutons à ranger.
- **Rien d'autre ne change** : la bande unique à la place de la barre de titre du Mac, sa hauteur, le glisser de la fenêtre par un vide (jamais par un bouton ni par le champ), la colonne Claude Code qui s'ouvre à sa droite.

### 2.2 Ce que deviennent les anciens boutons

- **Gras, Italique, Lien, Titre 1, 2 et 3, Liste à puces, Liste numérotée, Micro, Insérer la date du jour, Copier en Markdown, Copier en texte mis en forme** : dans la barre de mise en forme, sous les onglets (§ 2.3). Mêmes actions, mêmes raccourcis, mêmes bulles d'aide, même ordre.
- **Plan et Machine à écrire** : plus de bouton. Les deux modes restent par leur raccourci (Cmd+Maj+O et Cmd+Maj+T), la palette de commandes et le menu Présentation du Mac. Le plan, une fois montré, se ferme et s'ouvre de la même façon.
- **Focus, Plein écran, Claude** : restent dans la bande.

### 2.3 La barre de mise en forme, sous les onglets

- **Chaque colonne a la sienne**, juste sous ses onglets, au-dessus des étiquettes. Elle n'est **montrée que si la colonne montre une note qu'on écrit dans l'éditeur de texte**. Elle n'est pas montrée pour une carte mentale, un canvas, un CRM (ni une fiche d'entreprise ou de personne), un agenda 12 (ni un événement), un cahier de recherche (dont la saisie se fait par sa zone d'entrée, qui a son propre micro), ni une colonne vide. Elle apparaît et disparaît avec le contenu montré, sans que le texte bouge quand on change de colonne active.
- **Ses boutons visent la note de la colonne active**, comme avant, sans prendre le focus ni la sélection de l'éditeur : cliquer un bouton de la barre d'une colonne qui n'est pas active rend d'abord cette colonne active, puis agit. Les groupes sont séparés par un fin trait : mise en forme du texte (gras, italique, lien, titres, listes, micro, date), puis les deux copies. Le micro garde ses états (repos, écoute, indisponible). Sans barre de mise en forme (carte mentale, canvas, CRM, cahier, colonne vide), un micro est à gauche de l'en-tête de la colonne (décision 0140, `saisie-vocale.md` § 4).
- **Une mention à droite** : « Enregistré » quand aucune note n'attend d'être écrite sur le disque ; « Enregistrement… » (discrète, même place) dès qu'on tape et jusqu'à l'écriture, après la pause de la frappe. Elle reprend l'enregistrement automatique existant : l'écran lit seulement son état (rien n'attend, ou une écriture attend ou court), il n'y a aucun nouveau mécanisme de sauvegarde. Elle vaut pour l'ensemble des notes ouvertes (toutes les colonnes). Une écriture qui échoue garde « Enregistrement… » affiché, avec le message d'erreur de toujours : la note n'est pas écrite.
- **Plus de boutons grisés sans note** : sans note à écrire, la barre n'est pas là.

### 2.4 Les étiquettes

- **Une ligne de pastilles**, sous la barre de mise en forme (ou sous les onglets quand elle n'est pas là), pour tout contenu montré, comme avant : chaque étiquette est une pastille à sa couleur avec « × » pour la retirer, suivie de la pastille en pointillés « + étiquette ». Plus de champ « Ajouter une étiquette » ni de « + » séparé.
- **Sans étiquette** : seule la pastille « + étiquette » est là, et la ligne est aussi basse qu'une pastille.
- **Un clic sur « + étiquette »** la remplace par un petit champ qui prend le curseur : on tape, Entrée ajoute le texte tapé (ou la ligne atteinte aux flèches), ou on choisit une étiquette proposée à la souris ; la liste des étiquettes proposées s'ouvre avec le champ et suit ce qui est tapé. Après l'ajout, ou Échap, ou en quittant le champ sans rien taper, la pastille « + étiquette » revient.
- **Aucune règle nouvelle** : les mêmes règles de nom (casse, « # » de tête, étiquette vide ou déjà portée refusée), la même liste proposée (celles de l'espace de travail, avec leur nombre de notes, « Créer « mot » » pour une étiquette inconnue), les mêmes couleurs de pastille (la palette des dix couleurs, inchangée), et c'est Rust qui écrit l'en-tête. La fenêtre d'une action et les projets du CRM gardent leur champ d'avant.

### 2.5 L'onglet actif

L'onglet actif est marqué d'un trait de 2 points en haut, à la couleur d'accent du thème (clair comme sombre), en plus de son fond. Les autres onglets n'ont pas de trait.

## 3. Ce qui ne change pas

Les actions, les raccourcis, les bulles d'aide et le comportement de focus et de sélection de chaque bouton ; les commandes de la palette et de la barre des menus du Mac ; le format des fichiers (rien n'est écrit autrement, les étiquettes restent dans l'en-tête) ; le menu du clic droit d'un onglet ; la palette des dix couleurs.

## 4. Vérifié

Tests d'écran de la bande, de la barre de mise en forme, des étiquettes, des onglets et de l'enregistrement ; parcours Playwright `window-bar`, `top-bar`, `format-bar`, `display-tools`, `tag-field`, `tags`, `columns` ; scénarios « Bande du haut » et « Champ d'étiquettes » de l'essai de l'application réelle. Le contrôle du catalogue de textes (six langues, aucun texte en dur de plus) passe.
