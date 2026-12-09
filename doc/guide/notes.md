# La note

La note est le contenu de base de MALOREAN Notes : un texte que vous écrivez, rangez dans un dossier et retrouvez quand vous en avez besoin. Utilisez-la pour une idée, une recette, un compte rendu, un journal, une liste de courses.

![La fenêtre de l'application : les dossiers à gauche, la liste des notes au milieu, une note ouverte à droite](captures/notes/fenetre.png)

## Pour commencer

1. Dans la liste des notes, cliquez sur « + Nouveau », puis sur « Note ». Vous pouvez aussi taper ⌘N.
2. Une ligne grise vous invite à écrire le titre : « # Titre de la note ». Tapez votre titre à la place.
3. Appuyez sur Entrée et écrivez votre texte.
4. Regardez à droite de la barre de mise en forme : « Enregistrement… » puis « Enregistré ». Il n'y a rien à sauvegarder, l'application le fait seule.
5. Pour revenir à la note plus tard, cliquez sur son titre dans la liste des notes.

![Le menu « + Nouveau » : note, note depuis un modèle, cahier de recherche, carte mentale, canvas, CRM, agenda 12](captures/notes/nouveau-contenu.png)

Ce qu'il faut retenir tout de suite :

- **Le titre de la note est sa première ligne.** Elle commence par « # » suivi d'une espace. C'est ce titre qui apparaît dans la liste des notes et dans les liens.
- **Changer le titre renomme la note.** Si un autre contenu du même dossier porte déjà ce titre, l'application ajoute un numéro (« Plan 2 »).
- **Vous écrivez en Markdown**, sans avoir besoin de l'apprendre. Le Markdown est une façon d'écrire la mise en forme avec quelques signes (« ** » autour d'un mot pour le mettre en gras, « # » pour un titre). Dans l'application, ces signes se transforment en mise en forme dès que votre curseur les quitte, et ils réapparaissent quand vous revenez dessus pour les modifier.

## Mettre en forme

La barre de mise en forme se trouve sous l'onglet de la note. Sélectionnez un mot ou une phrase, puis cliquez sur un bouton. Posez le pointeur sur un bouton pour voir son nom et son raccourci.

![La barre de mise en forme, avec la bulle d'aide du bouton « Gras »](captures/notes/mise-en-forme.png)

- « Gras » : ⌘B.
- « Italique » : ⌘I.
- « Lien » : ⌘K (voir « Lier deux notes » plus bas).
- « Titre 1 », « Titre 2 », « Titre 3 » : ⌘1, ⌘2, ⌘3.
- « Liste à puces » : ⇧⌘8.
- « Liste numérotée » : ⇧⌘7.
- « Insérer la date du jour » : ⇧⌘D.
- Le micro lance la saisie vocale (⌃⇧D) : vous parlez, le texte s'écrit à l'endroit du curseur. Les réglages de la dictée sont décrits dans [reglages.md](reglages.md).
- Les deux derniers boutons copient la note : « Copier en Markdown » et « Copier en texte mis en forme » (voir « Exporter, imprimer, copier »).

Vous pouvez aussi taper les signes vous-même :

- `**mot**` met en gras, `*mot*` met en italique, `~~mot~~` barre le mot.
- `## Titre` écrit un titre de niveau 2, `### Titre` de niveau 3.
- `- ` au début d'une ligne commence une liste à puces, `1. ` une liste numérotée.
- `> ` au début d'une ligne écrit une citation.

## Lier deux notes

Un lien relie une note à une autre : un clic sur le lien ouvre la note visée.

![La liste des contenus qui s'ouvre quand on tape « [[ »](captures/notes/lien.png)

Pour écrire un lien vers une autre note :

1. Dans votre note, tapez `[[` (deux crochets ouvrants).
2. Tapez quelques lettres du titre : la liste se réduit. Chaque ligne montre l'icône du type de contenu et son dossier.
3. Choisissez avec les flèches puis Entrée, ou d'un clic. Le lien est écrit pour vous.

Autres façons de faire :

- Sélectionnez un mot, cliquez sur « Lien » (ou ⌘K) et choisissez « Une note ou un contenu » ou « Une page web » : le mot sélectionné devient le lien.
- Tapez `/` au début d'une ligne : le menu « Lien vers… » s'ouvre.

Ce qu'il faut savoir sur les liens :

- Un simple clic sur un lien l'ouvre ; ⌘+clic aussi. Pour corriger le texte d'un lien, cliquez juste à côté, puis utilisez les flèches.
- Les flèches « ← » et « → » en haut de la fenêtre, à côté du bouton des panneaux, ramènent à la note d'avant ou d'après, comme dans un navigateur.
- En bas de chaque note, la ligne « Liens entrants » liste les notes qui pointent vers elle.
- Si deux contenus portent le même titre dans deux dossiers, écrivez le dossier devant : `[[Cuisine/Pain au levain]]`.
- Un lien peut aussi viser une carte mentale, un cahier de recherche, un canvas ou un CRM.

## Ajouter des étiquettes

Une étiquette est un mot qui sert à regrouper des notes sur un même sujet : « cuisine », « voyage », « client »…

![Le champ d'étiquettes : on tape « cui », l'application propose « cuisine »](captures/notes/etiquettes.png)

1. Sous la barre de mise en forme, cliquez sur « + étiquette ».
2. Tapez quelques lettres. L'application propose les étiquettes qui existent déjà, avec leur nombre de notes.
3. Choisissez-en une, ou tapez un nouveau mot puis cliquez sur « Créer « mot » ».
4. Pour retirer une étiquette, cliquez sur la croix à côté de son nom.

Les étiquettes apparaissent aussi en pastilles dans la liste des notes. Un clic sur une pastille, ou sur un nom dans la rubrique « Étiquettes » de la barre latérale, ne montre plus que les notes qui la portent. Pour revenir à toutes les notes : « Retirer le filtre » (ou Échap). Le détail de la recherche et des filtres est dans [ranger-et-retrouver.md](ranger-et-retrouver.md).

Un mot précédé de « # » dans votre texte n'est pas une étiquette : seules celles du champ d'étiquettes comptent.

## Épingler une note

Une note épinglée reste tout en haut de la liste, avec une punaise.

1. Faites un clic droit sur la note, dans la liste des notes.
2. Choisissez « Épingler ». Pour la libérer : « Désépingler ».

![Le menu du clic droit sur une note : ouvrir à gauche ou à droite, renommer, désépingler, exporter, imprimer, copier, historique, corbeille](captures/notes/menu-note.png)

Ce même menu permet de renommer la note (« Renommer… »), de l'ouvrir dans une autre colonne (« Ouvrir à gauche », « Ouvrir à droite ») ou de la mettre à la corbeille (« Placer dans la corbeille »). Une note mise à la corbeille se récupère depuis l'entrée « Corbeille » de la barre latérale.

## Créer une note depuis un modèle

Un modèle est une note toute prête que l'on recopie : un compte rendu de réunion, une fiche de lecture… Chaque nouvelle note part du modèle, puis vous la complétez.

**Préparer vos modèles, une seule fois :**

1. Créez un dossier (par exemple « Modèles ») et rangez-y une note par modèle.
2. Ouvrez « Réglages » (⌘,), catégorie « Écriture », et choisissez ce dossier dans « Dossier des modèles » (voir [reglages.md](reglages.md)).
3. Dans un modèle, vous pouvez écrire `{{date}}` (remplacé par la date du jour en toutes lettres), `{{time}}` (l'heure, par exemple 08:05) et `{{title}}` (le titre du modèle).

**Utiliser un modèle :**

1. Tapez ⇧⌘N, ou cliquez sur « + Nouveau » puis « Note depuis un modèle ».
2. Tapez quelques lettres du modèle, puis Entrée.
3. La nouvelle note s'ouvre dans un nouvel onglet, dans le dossier affiché, avec la date et l'heure déjà remplies.

![La liste des modèles : on choisit « Compte rendu du {{date}} »](captures/notes/modele.png)

Si aucun dossier des modèles n'est choisi, l'application vous le dit : « Aucun dossier des modèles : choisissez-en un dans les réglages. »

## La note du jour

La note du jour est une note créée à la date d'aujourd'hui, pour tenir un journal ou des notes de la journée.

1. Tapez ⇧⌘J.
2. Si elle n'existe pas encore, l'application la crée et l'ouvre ; sinon elle ouvre celle d'aujourd'hui. Son titre est la date en toutes lettres.
3. Elle est rangée dans le dossier « Journal » (il est créé au besoin). Vous pouvez en choisir un autre dans « Réglages », catégorie « Écriture », rubrique « Journal ».

Si votre dossier des modèles contient un modèle intitulé exactement « Journal », la note du jour part de ce modèle. Dans les mêmes réglages, la case « Créer la note du jour au lancement » ouvre la note du jour à chaque démarrage de l'application.

## Tableaux, cases à cocher et images

![Une note avec une liste de cases à cocher et un tableau](captures/notes/tableau-et-cases.png)

**Un tableau.** Il n'y a pas de bouton : on l'écrit avec des barres verticales. La deuxième ligne, faite de tirets, sépare les titres de colonnes du reste.

```
| Étape | Température | Durée |
|---|---|---|
| Préchauffage | 250 °C | 30 min |
| Cuisson sous cloche | 230 °C | 25 min |
```

Dès que votre curseur quitte le tableau, il se dessine proprement. Pour le modifier, cliquez dessus : le texte réapparaît.

**Des cases à cocher.** Écrivez `- [ ] ` au début d'une ligne, puis votre tâche. Un clic sur la case la coche ou la décoche.

**Une image.** Copiez une image (une capture d'écran, une image d'un site), puis collez-la dans la note avec ⌘V. Vous pouvez aussi glisser un fichier image depuis le Finder. L'image s'affiche dans la note.

![Une image collée dans une note](captures/notes/image.png)

L'image est rangée dans un dossier du même nom que la note, posé juste à côté d'elle. Ce dossier n'apparaît pas dans la liste des dossiers. Si vous renommez la note, le dossier de ses images la suit ; si vous la mettez à la corbeille, ses images partent avec elle.

**Un PDF.** Collez un PDF (⌘V) ou glissez-le depuis le Finder : il est rangé comme une image, dans le dossier de la note, et se lit directement dans la note, dans un lecteur.

![Un PDF lu dans une note : barre d'outils avec le numéro de page et le zoom, pages dessous](captures/notes/lecteur-pdf.png)

- **Les pages** défilent dans le lecteur, à la molette. En haut, « Page précédente » et « Page suivante », et le numéro de page : « 1 sur 3 » ; tapez un numéro puis Entrée pour aller à une page.
- **Le zoom** : « Zoom arrière », « Zoom avant » ou la liste (« Zoom automatique », « Largeur de la page », de 50 % à 200 %). Le zoom automatique ajuste la page à la largeur de la note. La lecture reste nette sur un écran Retina.
- **Au clavier**, cliquez d'abord dans les pages : les flèches gauche et droite (ou Page précédente et suivante) changent de page, Début et Fin vont à la première et à la dernière, ⌘+ et ⌘− zooment, ⌘0 revient au zoom automatique.
- Le bouton tout à droite de la barre ouvre le PDF dans l'application que le Mac réserve aux PDF (Aperçu en général).
- La page du PDF reste blanche, même quand l'application est en thème sombre.
- Un PDF protégé par un mot de passe, abîmé ou introuvable ne peut pas s'afficher : le lecteur le dit, et le bouton d'ouverture reste là.
- Pour modifier ou retirer le PDF de la note, mettez le curseur sur sa ligne : le texte du lien réapparaît à la place du lecteur. Un lien vers un PDF au milieu d'une phrase reste un simple lien : cliquez sur son texte en tenant ⌘ pour l'ouvrir.

## Annoter un passage

Une annotation est une remarque posée sur un passage de la note, sans toucher à son texte : le passage est surligné dans la note et la remarque s'affiche dans le panneau « Annotations », à droite du texte (ou en bande sous le texte quand la colonne est étroite).

1. Sélectionnez le passage, dans un seul paragraphe, une puce, une citation ou un titre de niveau 2 ou plus.
2. Choisissez « Annoter » dans le menu du clic droit, « Annoter la sélection » dans la palette de commandes (⇧⌘P) ou le menu Édition, ou tapez ⇧⌘M.
3. Une carte vide s'ouvre dans le panneau, le curseur dedans : écrivez la remarque, puis Entrée. Échap abandonne : rien n'est écrit dans la note.

Une carte en attente dont la remarque est écrite est aussi gardée si vous cliquez ailleurs ou changez d'onglet.

- **Modifier** : cliquez sur le texte d'une carte, changez-le, puis Entrée (Échap rend l'ancien texte).
- **Supprimer** : survolez la carte et cliquez sur la corbeille « Supprimer l'annotation ». Le surlignage disparaît, le texte du passage reste. Pour revenir en arrière : ⌘Z ou l'historique de la note.
- **Aller au passage** : cliquez sur le passage cité en haut d'une carte ; le texte défile jusqu'à lui et le met brièvement en évidence. À l'inverse, un clic dans un passage surligné met sa carte en évidence.
- **Au clavier** : Échap puis Tab passe du texte au panneau ; les flèches vont d'une carte à l'autre ; Entrée modifie la carte choisie.

« Annoter » est grisé, avec sa raison en bulle d'aide, quand la sélection va sur deux paragraphes, touche un bloc de code, un tableau, un lien, le titre de la note, l'en-tête ou un passage déjà annoté. Seules les notes s'annotent : un cahier de recherche, une carte mentale, un canvas, un CRM ou un agenda 12 n'ont pas de panneau « Annotations ».

La recherche trouve aussi le texte des annotations, par les mots comme par le sens : un résultat trouvé dans une annotation porte la mention « Dans une annotation ». Dans le fichier, le passage est écrit entre `==` suivi d'un renvoi (`==le devis==[^a-7k2q]`) et la remarque en fin de note (`[^a-7k2q]: Vérifier le prix.`) : n'importe quel autre éditeur Markdown les lit.

## Revenir à une version précédente

L'application garde l'historique de chaque note. Vous pouvez relire une ancienne version et la remettre.

1. Ouvrez la note, puis tapez ⌘Y (ou choisissez « Historique… » dans le menu de la note).
2. À gauche, choisissez une version dans la liste datée.
3. À droite, le texte de cette version s'affiche. Ce qui n'existe que dans cette version est surligné en vert (« Seulement dans cette version »), ce qui n'existe que dans la note actuelle en rouge (« Seulement dans la note actuelle »).
4. Cliquez sur « Restaurer » pour remettre cette version. Le texte actuel est gardé avant d'être remplacé : vous pouvez donc revenir en arrière.

![La fenêtre « Historique » : la liste des versions à gauche, leurs différences avec la note actuelle à droite](captures/notes/historique.png)

L'application garde une version après 5 minutes de frappe, quand vous quittez la note ou l'application, et juste avant qu'un autre outil modifie la note. Elle conserve toutes les versions des dernières 24 heures, puis une par jour pendant 30 jours, puis une par semaine.

## Exporter, imprimer, copier

- **Exporter** : tapez ⌘E (ou « Exporter… » dans le menu de la note), puis choisissez « PDF » ou « Markdown ». Une fenêtre d'enregistrement du Mac vous demande où ranger le fichier. Le PDF reprend la mise en forme sur fond clair ; le fichier Markdown est la note telle qu'elle est écrite, ses images copiées à côté.
- **Imprimer** : tapez ⌘P. La fenêtre d'impression du Mac s'ouvre ; elle permet aussi d'enregistrer un PDF.
- **Copier pour un mail ou un document** : ⇧⌘C copie la note mise en forme, prête à coller dans un mail ou un traitement de texte.
- **Copier pour un autre outil Markdown** : ⌃⌘C copie le texte tel qu'il est écrit, titre et en-tête compris.

Si une partie du texte est sélectionnée, seule cette partie est copiée.

## Raccourcis utiles

- ⌘N : nouvelle note. ⇧⌘N : nouvelle note depuis un modèle. ⇧⌘J : note du jour.
- ⌘O : ouvrir une note par son titre. ⌘T : nouvel onglet. ⌘W : fermer l'onglet.
- ⌘F : rechercher dans la note. ⌥⌘F : rechercher et remplacer.
- ⇧⌘O : plan de la note (la liste de ses titres).
- ⇧⌘F : mode focus, qui met en avant la phrase ou le paragraphe où vous écrivez. ⇧⌘T : mode machine à écrire.
- ⌘Y : historique. ⌘E : exporter. ⌘P : imprimer.
- ⇧⌘M : annoter la sélection.
- ⌘0 : montrer ou cacher la barre latérale et la liste des notes.

Au survol d'un paragraphe, d'un titre ou d'un élément de liste, deux boutons apparaissent dans la marge de gauche : « + » ajoute une ligne vide dessous, et la poignée à six points se glisse vers le haut ou vers le bas pour déplacer le bloc.

## Ce qu'il faut savoir

- **L'application enregistre seule**, au fil de la frappe. Il n'y a pas de bouton « Enregistrer ».
- **Vos notes sont de simples fichiers** que vous pouvez ouvrir avec n'importe quel autre éditeur. Si une note est modifiée en dehors de l'application, elle se met à jour à l'écran. Si les deux versions ont changé en même temps, l'application garde l'autre version dans une note de secours et vous le dit.
- **L'application ne synchronise pas vos notes elle-même.** Si vous voulez les retrouver sur plusieurs Mac, placez votre espace de travail dans un dossier synchronisé, comme iCloud Drive.
- **Le comptage** « mots · caractères · pages » est affiché en bas de la note.
- Pour les espaces de travail, les dossiers, les favoris et la recherche, voir [demarrer.md](demarrer.md) et [ranger-et-retrouver.md](ranger-et-retrouver.md). Pour faire écrire ou ranger vos notes par une IA, voir [ia.md](ia.md).

Pour aller plus loin : le format de fichier d'une note est décrit dans [doc/format/note.md](../format/note.md).
