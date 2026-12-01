# Recherche en fenêtre

Spécification fonctionnelle (24/11/2026, refaite le 30/11/2026, pertinence du sens le 01/12/2026), demandée par l'utilisateur. Elle remplace l'affichage des résultats dans la liste des notes et le choix « Par les mots / Par le sens » sous le champ ; le 30/11, la fenêtre à deux colonnes devient **une seule liste en deux sections** (fiche 0132). Ce document se lit seul.

![La fenêtre de recherche : filtres par type en haut, une liste en deux sections (« Contient… » puis « Proche par le sens ») avec l'aperçu du résultat choisi à droite, l'aide au clavier en bas, l'application assombrie derrière](../../assets/captures/recherche.png)

## 1. Besoin

Voir d'un coup, pour les mêmes mots tapés, ce que la recherche par les mots trouve et ce que la recherche par le sens y ajoute, sans changer de mode, dans une fenêtre lisible : résultats propres, aperçu de celui qu'on va ouvrir, clavier.

## 2. Comportement

- **Le champ de recherche est dans la bande du haut**, à droite, juste avant les boutons « Focus », « Plein écran » et « Claude » ; la barre de mise en forme n'est plus dans la bande, elle est sous les onglets de chaque colonne (spécification `ecran-principal.md`, § 2). Il n'est pas au-dessus de la liste des notes, qui montre toujours les notes du dossier, de l'étiquette, de Récentes ou de la corbeille. « Rechercher dans toutes les notes » (palette, menu Édition) met le curseur dans ce champ. Le raccourci Cmd+K reste celui du lien (« Lien » de la barre de mise en forme) : la recherche n'en reçoit pas, et le champ n'affiche pas d'indication « ⌘K ».
- **La fenêtre de recherche** est posée sous le champ, centrée par-dessus l'application, qui est **assombrie** derrière elle : on voit que c'est une fenêtre par-dessus. Le champ de la bande du haut reste net et utilisable pendant qu'elle est ouverte. Un clic sur le fond assombri la ferme.
- **Du haut en bas** : la rangée des filtres par type, puis, sous elle, la liste des résultats à gauche et l'aperçu du résultat choisi à droite, puis le pied de fenêtre avec l'aide au clavier.
- **Les deux recherches répondent à la même saisie**, tapée dans le champ du haut. La recherche part après une courte pause dans la frappe, dès le seuil de recherche atteint (3 caractères, ou un nombre) ; en dessous, la fenêtre reste fermée. La fenêtre s'ouvre à la première réponse attendue (« Recherche… ») et se met à jour à chaque nouvelle recherche. Au plus 100 résultats par les mots, comme avant.

### La liste : deux sections

- **« Contient « mot » · N »** en haut : les contenus qui contiennent les mots tapés (la recherche par les mots d'avant : même règle, même tri — celui de la liste des notes, épinglées d'abord —, mots surlignés dans le titre et dans l'extrait). Le titre de section reprend ce qui est tapé ; N est le nombre de résultats de la section.
- **« Proche par le sens · N de plus »** en dessous : les contenus que la recherche par le sens ajoute, **sans ceux que les mots ont déjà trouvés**, du plus proche au moins proche, un trait bleu à gauche de la section ; l'extrait est la phrase du contenu qui explique le lien (entre guillemets, sans surlignage : il n'y a pas forcément de mot commun). **Seul ce qui est vraiment proche y figure** (voir « Ce qui est proche », ci-dessous) : la section peut être courte ou vide, jamais remplie pour faire nombre.
- **Un contenu trouvé des deux façons n'apparaît qu'une fois**, dans la section des mots, avec la mention discrète **« aussi proche par le sens »** à côté de son titre.
- **Une section sans résultat** : celle des mots dit « Aucune note trouvée » ; celle du sens dit **« Rien de proche par le sens »** (sans « 0 de plus »), qu'elle n'ait rien trouvé de proche ou que les mots aient déjà tout trouvé.
- **Le plafond est dit.** Au plus 100 résultats par section. Une section qui atteint 100 le dit sous ses résultats : **« 100 premiers résultats : précisez la recherche »**. La section du sens ne le dit que si elle montre des lignes.
- **Un extrait vide ne montre rien** : pas de ligne d'extrait, jamais de guillemets vides « ».
- **Le sens manque** (modèle de sens non téléchargé) : la section du bas devient **une seule ligne**, « Recherche par le sens indisponible — télécharger le modèle », qui est un bouton : il ouvre les **Réglages > Index**. La section des mots répond seule.
- **Le sens n'est pas encore calculé** (calcul en cours, ou pas commencé) : la section du bas dit « Calcul du sens : 120 / 411 segments » sous son titre et montre ce qui est déjà trouvé ; elle se met à jour à la fin du calcul.
- **Une erreur du sens** est dite dans la section du bas ; la section des mots répond quand même.

### Ce qui est proche par le sens

- **Un seuil de proximité.** Le modèle de sens donne à chaque passage une ressemblance avec la question ; sous le seuil, le passage n'est pas « proche » et n'est pas proposé. Le seuil est de **0,85** pour les modèles E5 : il est posé juste au-dessus de la ressemblance la plus haute mesurée entre une question sans rapport et un passage qui a du texte (0,84), et au-dessous de celle des questions qui ont une vraie réponse (0,85 à 0,90). Il laisse donc dehors des ressemblances réelles mais faibles : les questions longues et précises (une phrase) passent mieux que les mots isolés. Il s'applique à la recherche, sans reconstruire l'index.
- **Une fiche du CRM qui n'a que son titre n'est jamais proche par le sens** : sans texte, elle ne serait « proche » que par le chemin de son dossier (« CRM > Clément »), et un passage aussi court ressemble un peu à toute question. Les mots la trouvent par son titre. Un nœud de carte mentale sans détail compte : son titre est son contenu.
- Le même seuil vaut pour l'outil de recherche par le sens de Claude.

### Les filtres par type

- Sous le champ de la fenêtre, des **puces avec leur nombre** : « Tout 5 », « Canvas 1 », « Cartes mentales 1 », « Cahiers 1 », « CRM 1 », « Agendas 12 1 », « Notes 3 ». Le nombre compte les résultats des deux sections. Une puce n'existe que si son type a des résultats ; l'ordre est celui des anciennes sections de résultats (fiche 0093) : canvas, cartes mentales (cartes et nœuds), cahiers (cahiers de recherche et entrées), CRM (le CRM et ses fiches), agendas 12 (l'agenda et ses événements), notes en dernier, parce qu'elles sont bien plus nombreuses ; un contenu d'un type inconnu compte dans « Notes ».
- **« Tout » est actif par défaut.** Un clic sur une puce n'affiche que ce type, dans les deux sections (leurs nombres suivent le filtre). Un nouveau texte tapé remet « Tout ». Si le type filtré n'a plus de résultat, « Tout » revient.

### Un résultat

- **Une icône de type** (note, cahier, carte mentale, canvas, CRM, agenda 12, de la couleur de son type), le **titre** (mots cherchés surlignés dans la section des mots), et, à droite, **le dossier puis la date de modification relative** : « il y a 2 min », « il y a 3 h », « hier », puis « 24 nov. » (l'année s'ajoute pour une autre année). Jamais de date ISO.
- **Deux lignes d'extrait au plus, propres** : l'extrait est du texte lisible, jamais le fichier brut. Ni l'en-tête YAML (`--- type: carte-mentale ---`), ni la syntaxe Markdown (`**gras**`, `# titre`, `[[lien]]` remplacé par son texte, commentaires `<!-- couleur: bleu -->`), ni les puces de liste en clair.
- **Un nœud de carte mentale** s'affiche sous sa carte : « Nœud · Lancement du produit ». Une entrée de cahier, de même : « Entrée · Levures ». Un contenu qui n'est pas une note dit son type sous son titre.
- **Un clic ouvre le contenu** (une carte mentale, avec le nœud trouvé), un **Cmd+clic l'ouvre dans un nouvel onglet**, un **clic droit** propose le menu d'une note. Ouvrir ferme la fenêtre et vide le champ.

### Le résultat choisi et son aperçu

- Un résultat est **choisi** : le premier par défaut (le premier de la section des mots, sinon de celle du sens), mis en valeur. **Flèche bas / flèche haut** (dans le champ de recherche) changent le résultat choisi, d'une section à l'autre sans s'arrêter ; la liste défile pour le garder visible. Un clic sur un résultat l'ouvre.
- **Entrée ouvre le résultat choisi**, **Cmd+Entrée l'ouvre dans un nouvel onglet** (comme Cmd+clic : l'onglet est ajouté à la colonne active ; il n'y a pas de « colonne » à part pour un contenu).
- **L'aperçu**, à droite, montre le titre du résultat choisi et le début de son contenu en texte propre (quelques lignes, mêmes règles de nettoyage que l'extrait) ; on ne l'édite pas. Sans résultat, il est vide.

### Le pied de fenêtre

Une ligne d'aide au clavier : « ↑↓ choisir · ↩ ouvrir · ⌘↩ ouvrir dans un nouvel onglet ».

### Fermer

Échap (dans le champ ou dans la fenêtre), la croix de la fenêtre, un clic sur le fond assombri ou ailleurs en dehors, ou vider le champ. Fermer vide le champ.

## 3. Ce qui disparaît

- Les titres de colonnes « Recherche match » et « Recherche idées » (franglais) et la disposition en deux colonnes : une seule liste, deux sections.
- Les sections de résultats par type de contenu à l'intérieur de chaque colonne (fiche 0093) : elles deviennent les filtres par type.
- Le choix « Par les mots / Par le sens » sous le champ, la barre de téléchargement du modèle qui s'y trouvait, et la commande « Rechercher par le sens » (palette et barre des menus) : « Rechercher dans toutes les notes » met le curseur dans le champ, et les deux recherches répondent toujours. Le téléchargement du modèle ne se propose plus dans la fenêtre.
- L'affichage des résultats dans la liste des notes.

## 4. Ce qui ne change pas

- La recherche par les mots : seuil de 3 caractères, pause de frappe, 100 résultats au plus, mêmes règles et même tri.
- L'ouverture d'un résultat (clic, Cmd+clic, clic droit), la fermeture.
- L'outil de recherche de Claude (par les mots, par le sens ; le sens suit le même seuil) et la recherche de nœuds dans les cartes mentales.
- La recherche dans la note (Cmd+F) : autre fonction.
- Les notes proches, les réglages « Index » (choix du modèle, téléchargement, reconstruction).
