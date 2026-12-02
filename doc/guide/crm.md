# Le CRM

Un CRM sert à suivre vos relations professionnelles et ce que vous avez à faire avec elles : les entreprises que vous suivez, les personnes que vous y connaissez, les actions à mener (un appel à passer, un devis à relancer, un rendez-vous à préparer) et les projets qui regroupent ces actions. Utilisez-le pour ne rien oublier : tout ce qui est à faire est dans un tableau, classé par avancement et par jour.

Le CRM de MALOREAN Notes reste volontairement simple : pas de montant, pas de devis, pas d'étapes de vente imposées. Vous en créez autant que vous voulez (un pour vos clients, un pour vos fournisseurs…) ; chacun a ses propres entreprises, personnes, actions et projets.

![Un CRM ouvert sur son Kanban : une colonne par avancement, une carte par action](captures/crm/kanban.png)

Quelques mots à connaître :

- Une **action** est une chose à faire ou déjà faite, avec zéro, une ou plusieurs personnes : « Rappeler Claire pour le devis ».
- Une **personne** appartient à une **entreprise** à la fois. Une personne sans entreprise est rangée dans une entreprise spéciale, **NODATA**, qui n'est pas une vraie entreprise : elle veut dire « pas d'entreprise ».
- Un **projet** regroupe des actions : un nom et une couleur.
- Le **Kanban** est le tableau qui range les actions en colonnes. Une carte est une action, telle qu'elle s'y présente.
- Le **statut** d'une action est la colonne où elle se trouve. « TODO » (à faire) est toujours la première colonne ; « Done » (fait) et « Cancel » (abandonné) sont les deux dernières. Entre les deux, les **étapes** sont vos propres colonnes.
- Une **fiche** est ce qui décrit une entreprise, une personne, une action ou un projet.

## Pour commencer

1. Dans la liste des notes, cliquez sur « + Nouveau », puis sur « CRM ». Vous pouvez aussi faire un clic droit sur un dossier et choisir « Nouveau CRM ».
2. Donnez-lui un nom (« Nom du nouveau CRM »), puis cliquez sur « Créer ».
3. Le CRM s'ouvre sur l'onglet « Kanban », avec les colonnes « TODO », « Progress », « WaitingFor », « Done » et « Cancel ». Il vous dit : « Ajoutez une première action. »
4. Ajoutez une entreprise : onglet « Entreprises », bouton « Nouvelle entreprise », tapez son nom, Entrée.
5. Ajoutez une personne : onglet « Personnes », bouton « Nouvelle personne ». Pour qu'elle soit déjà rattachée à une entreprise, ouvrez plutôt la fiche de l'entreprise et cliquez sur « Nouvelle personne ».
6. Retournez sur « Kanban », au pied de la colonne « TODO », cliquez sur « + Ajouter une action », tapez le titre, choisissez la personne et appuyez sur Entrée.

![Le nom du nouveau CRM](captures/crm/creation.png)

Cinq onglets se suivent : **Kanban**, **Ma semaine**, **Personnes**, **Entreprises**, **Projets**. Le dernier onglet regardé est gardé pour chaque CRM.

## Le Kanban

Chaque colonne montre son nom, le nombre de cartes qu'elle contient et, s'il y en a, une pastille rouge « 3 en retard ». Une carte montre, de haut en bas :

- sa date (« jeu. 26 nov. »), ou une pastille à la place : « En retard de 2 jours » (une action ouverte est en retard dès le lendemain de sa date) ou « À faire aujourd'hui » ;
- son projet, en étiquette de la couleur du projet ;
- son titre ;
- ses personnes, sous la forme « Nom (entreprise) » ;
- ses étiquettes ;
- des repères : « ≡ » (elle a une description), « 1/3 » (éléments cochés sur le total de ses listes à cocher), le nombre de commentaires, le nombre de notes liées.

Une carte qui a une couleur prend un fond teinté de cette couleur ; une carte en retard prend un fond rosé, une carte du jour un fond orangé.

**Changer l'avancement d'une action** : glissez sa carte dans une autre colonne. **Choisir sa place dans une colonne** : lâchez-la entre deux cartes. Les colonnes « Done » et « Cancel » montrent les dix actions les plus récentes ; « Afficher 10 de plus » en montre davantage.

### Ajouter une action rapidement

![Au pied de la colonne « TODO » : une ligne pour saisir le titre et choisir la personne](captures/crm/ajout-rapide.png)

1. Au pied d'une colonne, cliquez sur « + Ajouter une action ».
2. Tapez le titre (« Titre de l'action ») et choisissez la personne dans la liste. Chaque personne est suivie de son entreprise ; « — Sans personne — » est le choix de départ.
3. Appuyez sur Entrée : l'action est créée à la date d'aujourd'hui, dans la colonne où vous êtes, et la ligne reste ouverte pour la suivante. Échap la ferme.
4. « Plus de détails » ouvre la fenêtre complète de l'action, avec le titre et la personne déjà remplis.

### Retrouver une action : la recherche et les filtres

La rangée au-dessus des colonnes réduit ce que le Kanban montre :

- « Rechercher une action » cherche le mot dans les titres, les descriptions et les commentaires.
- « Toutes les personnes » et « Toutes les entreprises » ne gardent que les actions d'une personne ou d'une entreprise.
- Un bouton par projet, précédé d'un point à sa couleur : au départ « Tous les projets » est enfoncé. Un clic sur un projet ne garde que lui ; d'autres clics en ajoutent. « Tous les projets » ne change que le choix des projets : la recherche, la personne, l'entreprise et les étiquettes restent comme vous les avez réglées.
- Un bouton par étiquette : cliquez-en un ou plusieurs pour ne garder que les actions qui portent l'une d'elles.
- Un bouton enfoncé est plein, en bleu d'accent, avec son texte en gras ; un bouton non enfoncé n'a que son contour. Au clavier, le bouton qui a le focus est entouré d'un cercle.

Les filtres se cumulent : une action reste visible si elle répond à tous. Ils valent aussi pour « Ma semaine » et ne sont pas gardés d'une ouverture à l'autre.

### Vos propres étapes

- « + Ajouter une étape » ajoute une colonne juste avant « Done » : tapez son nom (« Nom de l'étape »), Entrée.
- Cliquez sur le nom d'une étape pour le changer : ses actions la suivent.
- Le « × » d'une étape la retire ; ses actions retournent dans « TODO » (l'application vous le dit avant).
- Glissez l'en-tête d'une étape pour la déplacer.
- « TODO », « Done » et « Cancel » ne se renomment ni ne se déplacent.

## La fenêtre d'une action

Un clic sur une carte ouvre l'action dans un panneau à droite de la fenêtre. Un clic à côté, ou Échap, le ferme.

![La fenêtre d'une action : titre, statut, date, canal, personnes, projet, couleur, description](captures/crm/fenetre-action.png)

De haut en bas :

- **Titre**, puis **Statut**, **Date** et **Canal** (comment l'échange a eu lieu : appel, e-mail, rendez-vous, courrier, salon, réseau social, autre). Pour la date, tapez-la (JJ/MM/AAAA) ou ouvrez le calendrier avec son bouton.
- **Personnes** : celles de l'action, avec leur entreprise. « × » retire une personne ; « + Ajouter une personne » en ajoute. « Copier les e-mails » copie les adresses des personnes de l'action, prêtes à coller dans un mail.
- **Projet** : « Sans projet » ou l'un de vos projets.
- **Couleur** : une pastille par couleur, ou « Sans couleur ». La couleur est propre à l'action et ne dépend pas de celle de son projet.
- **Description** : un texte libre.
- **Checklists** : des listes d'éléments à cocher, chacune avec sa barre de progression. « Ajouter un élément », « Ajouter une checklist ».
- **Étiquettes** : comme sur une note, avec « Ajouter une étiquette ».
- **Notes liées** : des notes de votre espace de travail qui concernent l'action. « Lier une note » ouvre la recherche de notes ; un clic sur une note liée l'ouvre.
- **Commentaires** : des textes datés, le plus récent en premier. Utilisez-les pour raconter ce qui s'est passé plutôt que de réécrire la description.
- **Supprimer** : met l'action à la corbeille, après confirmation.

![Le bas de la fenêtre : checklist, étiquettes, notes liées, commentaires](captures/crm/fenetre-action-bas.png)

Pour une action qui existe déjà, tout s'enregistre à chaque geste : il n'y a pas de bouton « Enregistrer ». Seule une action en cours de création a son bouton « Enregistrer ». Changer le statut d'une action efface la place que vous lui aviez donnée à la main dans sa colonne.

## Ma semaine

Cet onglet montre les actions ouvertes jour par jour : une colonne « En retard » à gauche (les actions dont la date est antérieure à la semaine affichée), puis une colonne du lundi au dimanche. Le jour d'aujourd'hui est mis en évidence.

![Ma semaine : les actions en retard, puis un jour par colonne](captures/crm/ma-semaine.png)

- Les flèches « ‹ » et « › » passent à la semaine précédente ou suivante ; « Aujourd'hui » revient à la semaine en cours.
- Glissez une carte sur un jour pour changer sa date.
- « + Ajouter une action », au pied d'un jour, ouvre la fenêtre d'une action à cette date.

## Les personnes

![La liste des personnes : nom, fonction, entreprise, nombre d'actions ouvertes](captures/crm/personnes.png)

L'onglet « Personnes » liste toutes les personnes. Cherchez par nom avec « Rechercher une personne », ajoutez-en avec « Nouvelle personne ». Un clic sur une flèche déplie la personne et montre ses actions ; un clic sur un nom ouvre sa fiche.

**La fiche d'une personne** s'ouvre dans un panneau à droite du CRM, comme la fenêtre d'une action : un clic à côté ou la touche Échap le ferme. Il n'y a qu'un panneau à la fois, et une action ouverte depuis la fiche prend sa place. Elle montre son entreprise, sa fonction, son e-mail, son téléphone, son LinkedIn, vos notes libres, et toutes ses actions : d'abord les ouvertes, puis les terminées. Cliquez sur un champ pour le modifier. Un résultat « Personne » ou « Entreprise » de la recherche de l'application ouvre le CRM sur l'onglet voulu, avec ce panneau ouvert ; un lien `[[…]]` vers une personne, une entrée de Récentes, l'ouverture rapide (Cmd+O) ou les liens entrants d'une note (là où une personne ou une entreprise cite la note) font de même. Une action trouvée ainsi s'ouvre dans l'onglet « Kanban » de son CRM, sa fenêtre ouverte.

![La fiche d'une personne](captures/crm/fiche-personne.png)

- « Nouvelle action » crée une action déjà donnée à cette personne.
- **« Changer d'entreprise »** : choisissez la nouvelle entreprise (ou NODATA) et le jour du changement. L'ancienne entreprise reste dans le parcours de la personne, avec les dates, et ses anciennes actions gardent l'entreprise de l'époque.
- « Supprimer la personne » la met à la corbeille et la retire de ses actions, qui restent.

Si vous saisissez un e-mail déjà connu d'une autre personne, l'application vous prévient : « Cet e-mail est déjà connu d'une autre personne du CRM. »

## Les entreprises

![L'arbre des entreprises : une entreprise déplie ses personnes, une personne ses actions](captures/crm/entreprises.png)

L'onglet « Entreprises » montre NODATA en premier, puis vos entreprises, avec le nombre de personnes et d'actions ouvertes. Chaque entreprise se déplie sur ses personnes, chaque personne sur ses actions ouvertes. Même repliées, elles affichent en rouge le nombre d'actions en retard et en orange celles à faire aujourd'hui.

**La fiche d'une entreprise** (un clic sur son nom) s'ouvre aussi dans un panneau à droite ; elle montre son site, son secteur, son adresse, son téléphone, vos notes libres, ses personnes avec leurs dix dernières actions, et une section repliée « Anciennes personnes » pour celles qui sont parties.

![La fiche d'une entreprise](captures/crm/fiche-entreprise.png)

« Supprimer l'entreprise » demande confirmation : ses personnes passent à NODATA, ses actions restent. NODATA ne se renomme ni ne se supprime.

## Les projets

![La liste des projets : une couleur, un nom, le nombre d'actions ouvertes et en retard](captures/crm/projets.png)

L'onglet « Projets » liste vos projets avec leur couleur, le nombre d'actions ouvertes et le nombre en retard.

- « Nouveau projet » en crée un ; sa couleur est celle que vous avez le moins utilisée, vous pouvez la changer.
- Un projet se déplie sur ses actions ouvertes, la plus en retard d'abord. Un clic sur ses compteurs (« Voir les actions de … ») ouvre le Kanban filtré sur lui seul.
- « Renommer » change son nom, « Supprimer » le retire : ses actions passent à « Sans projet », elles ne sont jamais supprimées.
- Sous chaque projet, un champ « Ajouter une étiquette » lui donne ses propres étiquettes.

## Gestes utiles

- Dans la ligne d'ajout rapide : Entrée crée l'action, Échap ferme la ligne.
- Dans la fenêtre d'une action : Échap ferme ; Entrée dans le titre valide.
- Dans un champ d'ajout (étiquette, élément de checklist) : Entrée ajoute et laisse le champ ouvert pour le suivant.

## Ce qu'il faut savoir

- **Les noms sont uniques** dans un CRM : deux entreprises, deux personnes ou deux projets ne peuvent pas porter le même nom (majuscules, accents et ponctuation ne comptent pas). Plusieurs actions peuvent avoir le même titre.
- **Les fiches n'apparaissent pas dans la liste des dossiers.** Elles se gèrent depuis l'écran du CRM. Seul le CRM lui-même est dans la liste, avec les autres notes.
- **Tout est enregistré automatiquement.** Si le CRM change ailleurs (une IA, un autre outil), l'écran se met à jour tout seul ; la fenêtre d'une action attend la fin de votre saisie.
- **La corbeille emporte le CRM avec toutes ses fiches**, et les remet toutes à la restauration. Une fiche supprimée seule (une personne, une action…) se restaure seule, mais ne retrouve pas ses liens avec les autres fiches. Un CRM ne revient pas dans un dossier de son nom qui contient déjà des notes : un message le dit (« un dossier « Clients » contient déjà des notes : choisis un autre nom pour le CRM ») et rien ne bouge ; rangez ces notes ailleurs, puis restaurez.
- **Il n'y a pas** de montants, de devis, d'étapes de vente prédéfinies, de partage entre plusieurs utilisateurs ni d'import depuis un autre outil.
- Comme toute note, le CRM a des étiquettes (le champ « + étiquette » sous son onglet), se renomme (« Renommer… » dans le clic droit de la liste), s'ajoute aux favoris et garde un historique des versions.
- Pour faire créer des actions ou mettre à jour des fiches par une IA, voir [ia.md](ia.md).

Pour aller plus loin : le format de fichier d'un CRM et de ses fiches est décrit dans [doc/format/crm.md](../format/crm.md).
