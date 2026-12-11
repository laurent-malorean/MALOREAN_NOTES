# Annoter le texte d'une note

Spécification fonctionnelle (07/12/2026), demandée par l'utilisateur : annoter des passages d'une note, comme les commentaires de Notion ou de Google Docs, mais sans discussion. **Validée par l'utilisateur le 07/12/2026** (y compris les points marqués « proposé »). Ce document se lit seul. Le format écrit dans le fichier est décrit dans `doc/format/note.md` (« Annotations »), seule référence sur ce point.

## 1. Besoin

Marquer des parties d'une note et y attacher une remarque courte, pour soi : « à vérifier », « source ? », « à reprendre ». Ce n'est pas une discussion : pas d'auteur, pas de date, pas de réponse, pas de résolution. Le fichier reste du Markdown lisible partout.

## 2. Comportement

### 2.1 Annoter un passage

- **Qui** : seules les **notes ordinaires** s'annotent. Un cahier de recherche (lecture seule), une carte mentale, un canvas et un CRM ne s'annotent pas : ils n'ont ni raccourci ni choix de menu pour annoter.
- **Comment** (proposé) : on sélectionne un passage dans le texte, puis « Annoter » (clic droit sur la sélection, palette de commandes « Annoter la sélection », ou **Cmd+Maj+M**, libre aujourd'hui). Le passage est aussitôt surligné et une carte d'annotation vide s'ouvre dans le panneau, le curseur dans son texte. Cmd+Entrée ou « Enregistrer » enregistre, Échap ou « Annuler » abandonne (§ 2.3) : une annotation abandonnée ne laisse rien dans la note.
- **Un seul bloc** : la sélection doit tenir dans un seul bloc (un paragraphe, une puce, un titre…). Une sélection qui touche deux blocs est **refusée** : dans le menu, « Annoter » est grisé et dit pourquoi (« Sélectionnez un passage dans un seul paragraphe ») ; au raccourci et à la palette, un message d'information le dit (§ 2.9). Rien n'est découpé.
- **Pas dans un bloc de code**, ni sur un passage qui en chevauche un autre : « Annoter » est grisé, avec la raison en bulle d'aide. Sélectionner exactement un passage déjà annoté ouvre son annotation au lieu d'en créer une.
- **Sans sélection** (curseur seul), « Annoter » est grisé dans la palette ; le clic droit garde alors le menu du Mac (§ 2.9).

### 2.2 Le panneau des annotations

- **Montré** pour une note annotable, à droite du texte, dans la colonne de la note. Il se range à côté du plan de la note, qui reste un affichage à part (Cmd+Maj+O).
- **Masquer, afficher** (précisé le 10/12/2026) : un bouton-icône (une bulle) dans l'en-tête de la colonne, avant l'étoile des favoris, masque ou montre le panneau ; son nom et sa bulle d'aide disent ce que fait le clic (« Masquer les annotations » ou « Afficher les annotations », avec le raccourci) ; une pastille y dit le nombre d'annotations de la note (rien pour aucune). Le bouton n'est là que pour une note annotable qu'on écrit. L'en-tête du panneau a aussi un bouton « Masquer les annotations » (×), qui rend le focus au texte. Raccourci **Cmd+Maj+A** (libre aujourd'hui) et commande de la palette « Afficher / masquer les annotations » (menu Présentation).
- **Panneau masqué** : le texte prend toute la largeur de la colonne ; les passages restent surlignés. « Annoter », un clic dans un passage annoté (précisé le 10/12/2026 : toujours, même si le curseur y était déjà), Cmd+Maj+M dans un passage annoté ou l'ouverture d'une carte remontrent le panneau, comme le bouton : le réglage repasse à « montré » et il est gardé. Le panneau montre alors la bonne carte, mise en évidence, et défile jusqu'à elle. Le curseur qui entre dans un passage au clavier ne remontre pas le panneau. Même chose en disposition en bande (colonne étroite, panneau sous le texte) et dans chaque colonne (le réglage vaut pour toutes).
- **Un réglage de l'application**, pour toutes les notes et toutes les colonnes : il est gardé d'un lancement à l'autre ; par défaut, le panneau est montré (valeur donnée par Rust seul). Tant que le réglage n'est pas lu, ni le panneau ni le bouton ne sont montrés.
- **Une carte par annotation**, dans l'ordre où les passages apparaissent dans le texte. Chaque carte montre le passage cité (une ligne, coupé avec « … » s'il est long) et le texte de l'annotation.
- **Panneau vide** : une note sans annotation montre un court texte d'invite (« Aucune annotation. Sélectionnez un passage, puis Annoter. »).
- **Clic sur une carte** : voir § 2.9 (citation ou bord : le texte défile jusqu'au passage, mis en évidence 2,4 s ; texte de l'annotation : il défile et passe en modification). **Clic dans un passage surligné** : la carte correspondante est mise en évidence dans le panneau, et le panneau défile jusqu'à elle ; un panneau masqué se montre d'abord (voir « Panneau masqué »).
- **Au clavier** : Échap puis Tab (Tab indente dans le texte), flèches haut et bas entre les cartes ; Entrée sur une carte la modifie ; Cmd+Maj+M dans un passage annoté ouvre son annotation (§ 2.9).
- Le panneau suit l'onglet actif de la colonne, comme le plan.

### 2.3 Modifier, supprimer

- **Modifier** : un clic sur le texte de l'annotation d'une carte le rend modifiable. Sous la zone de texte : « Enregistrer » (bouton principal, grisé tant que le texte est vide), « Annuler » (discret) et l'aide « ⌘↩ enregistre ». Cmd+Entrée, « Enregistrer » ou un clic ailleurs enregistre ; Échap ou « Annuler » annule.
- **Plusieurs lignes** (précisé le 10/12/2026) : Entrée va à la ligne. La zone de texte grandit avec le texte jusqu'à 8 lignes, puis défile. La carte au repos montre les retours à la ligne. Écriture dans le fichier : § 2.8 et `doc/format/note.md`.
- **Annuler un texte tapé** : si le texte a changé (une nouvelle annotation avec du texte, ou une annotation dont le texte diffère de celui d'avant), Échap ou « Annuler » demande « Abandonner ce texte ? » (« Abandonner » / « Continuer ») ; sinon l'annulation se fait sans question. Abandonner une nouvelle annotation retire sa carte et son surlignage, rien n'est écrit ; abandonner une modification rend l'ancien texte. « Continuer » rend la zone de texte, texte intact. La question se ferme d'elle-même, sans rien changer, si la carte disparaît entre-temps (autre note, colonne fermée, annotation supprimée ailleurs).
- **Supprimer** : un bouton « Supprimer l'annotation » sur la carte (bouton-icône avec son nom et sa bulle d'aide). Le surlignage disparaît, **le texte du passage reste**. Pas de confirmation : l'historique des versions de la note permet de revenir en arrière.
- **Si le texte du passage est supprimé** (le passage entier est effacé en tapant), l'annotation devient orpheline et est retirée avec lui, aussitôt.
- **Si le passage est modifié** (on tape à l'intérieur), l'annotation le suit. **Si on tape juste avant ou juste après**, le texte tapé n'est pas dans le passage.
- Chaque geste (annoter, modifier, supprimer) s'enregistre comme toute frappe dans la note : même enregistrement automatique, même historique des versions.

### 2.4 Recherche

- **La recherche trouve une note par le texte de ses annotations**, comme par son contenu (recherche par mots et recherche par le sens).
- Un résultat trouvé grâce à une annotation le dit (« Dans une annotation ») et montre l'extrait de l'annotation.
- Le **texte propre** d'une note (extrait, aperçu, sens) ne contient ni `==`, ni renvois, ni définitions : le passage y est du texte ordinaire.

### 2.5 Dans le fichier

- Le format est celui de `doc/format/note.md` : `==passage==[^a-xxxx]` dans le texte, `[^a-xxxx]: annotation` en fin de note. Aucun autre fichier, aucune base : l'annotation voyage avec la note (copie, export, synchronisation, versions).
- Une note qui n'a aucune annotation n'est jamais réécrite par cette fonction.
- Une annotation écrite à la main dans ce format est lue comme les autres.

### 2.6 Maquette

```text
┌─ Courses ──────────────────────────────────┬──────────────────────────┐
│ # Compte rendu client                      │ ANNOTATIONS              │
│                                            │ ┌──────────────────────┐ │
│ Le client a refusé ▒le devis de mars▒ pour │ │ « le devis de mars » │ │
│ des raisons de budget.                     │ │ Vérifier si c'est le │ │
│                                            │ │ prix ou le délai.  🗑 │ │
│ ▒Premier point▒ du plan…                   │ └──────────────────────┘ │
│                                            │ ┌──────────────────────┐ │
│                                            │ │ « Premier point »    │ │
│                                            │ │ À détailler.       🗑 │ │
│                                            │ └──────────────────────┘ │
└────────────────────────────────────────────┴──────────────────────────┘
```

### 2.7 Cas limites

Chaque critère donne une entrée et le résultat attendu. Les exemples utilisent `a-1111`, `a-2222`… comme identifiants ; « intact » veut dire identique à l'octet près (hors fins de ligne : une note écrite est toujours en `LF`). Les sections 2.8 et 2.9 l'emportent sur 2.1 à 2.6 en cas de désaccord. Ce qui reste ouvert est écrit dans la section 8 du plan de test (`doc/changes/annotations/plan-de-test.md`), pas ici.

#### Lecture du format

- **Passage sans définition.** Une note contient `Texte ==abc==[^a-1111] fin` et aucune ligne `[^a-1111]:` → le panneau est vide, le texte est intact, aucune définition n'est créée.
- **Passage vide.** `Texte ====[^a-1111] fin` avec sa définition → ce n'est pas une annotation : aucune carte d'annotation, aucun surlignage.
- **Surlignage sans renvoi.** `Texte ==abc== fin` → texte ordinaire, aucune carte d'annotation, intact ; la note n'est pas réécrite.
- **Définition orpheline.** Une note qui ne contient que du texte et la ligne `[^a-9zzz]: reste` → le panneau est vide ; la définition n'est pas une annotation, la note est intacte.
- **Renvoi sans `==`.** `Texte[^a-1111] fin` et `[^a-1111]: reste` → aucune carte d'annotation ; le renvoi reste du texte ordinaire, la note est intacte.
- **Vraie note de bas de page.** `Texte[^1]` et `[^1]: source` → aucune carte d'annotation ; annoter, modifier ou supprimer une autre annotation de la même note laisse ces deux lignes intactes. Un renvoi `[^a]` ou `[^abcd]` (sans le préfixe `a-` et ses 4 caractères) est lui aussi une vraie note de bas de page.
- **Identifiant mal formé.** `==abc==[^a-12]` (2 caractères), `==abc==[^a-12345]` (5), `==abc==[^a-AB12]` (majuscules), `==abc==[^b-1111]` (autre préfixe), chacun avec sa définition → aucune carte d'annotation, aucun surlignage.
- **Bloc de code.** `==abc==[^a-1111]` dans un bloc de code (entouré de ```` ``` ```` ou `~~~`, ou indenté de 4 espaces après une ligne vide, hors liste) ou dans du code en ligne (`` `==abc==[^a-1111]` ``) → aucune carte d'annotation, aucun surlignage ; le contenu du bloc de code n'est pas modifié.
- **Bloc indenté dans une liste.** `- élément` puis, ligne suivante, `    suite ==abc==[^a-1111] fin` (4 espaces) avec sa définition → c'est la suite de l'élément, pas du code : une annotation est lue.
- **Code en ligne entouré en entier.** ``==`x`==[^a-1111]`` avec sa définition → une annotation valide ; le passage est `` `x` ``.
- **Passages côte à côte.** `==a==[^a-1111]==b==[^a-2222]` avec leurs deux définitions → deux annotations, deux cartes d'annotation, dans cet ordre.
- **Retour à la ligne simple dans un paragraphe.** `Texte ==a` / `b==[^a-1111] fin` (deux lignes d'un même paragraphe) avec sa définition → une annotation lue ; la carte d'annotation cite le passage sur une seule ligne ; le texte est intact.
- **Passage sur deux blocs.** Un `==` ouvert dans un paragraphe et fermé dans le suivant (`==a` / ligne vide / `b==[^a-1111]`), ou d'une puce à la puce suivante → aucune carte d'annotation, texte intact.
- **Blocs ambigus.** `- a ==b` suivi d'une ligne non indentée `c==[^a-1111]` → aucune carte d'annotation ; `> a ==b` suivi d'une ligne qui a perdu son `>` : `c==[^a-1111]` → aucune carte d'annotation ; texte intact dans les deux cas (dans le doute, le passage n'est pas lu). `> a ==b` / `> c==[^a-1111]` (les deux lignes portent le `>`) → une annotation lue.
- **Deux définitions de même identifiant.** `[^a-1111]: premier` puis `[^a-1111]: second` avec un passage `a-1111` → la carte d'annotation montre `premier` ; modifier ne change que la première ligne ; supprimer retire la première et laisse la seconde telle quelle.
- **Deux passages de même identifiant.** `==a==[^a-1111] et ==b==[^a-1111]` avec une définition → une seule carte d'annotation, sur `a` ; `b` reste du texte ordinaire (ses `==` et son renvoi restent écrits) ; supprimer l'annotation ne touche pas au second passage.
- **Passages écrits à la main qui s'enchevêtrent.** `==a ==b==[^a-1111] c==[^a-2222]` avec leurs deux définitions → une seule annotation est lue (le premier passage valide, de gauche à droite) ; les `==` et renvois non lus restent du texte ordinaire ; texte intact (le détail de la lecture est dans la section 8 du plan de test).
- **Où est lue une définition.** Au milieu de la note, avant d'autres paragraphes, commençant en colonne 1 → lue. Indentée d'une espace ou plus, dans une citation (`> [^a-1111]: x`), dans un bloc de code ou dans l'en-tête → pas lue (aucune carte d'annotation).
- **Définition sur plusieurs lignes.** `[^a-1111]: début` puis `    suite` (indentée) avec son passage → une annotation, texte `début suite` ; modifier la réécrit sur une seule ligne ; supprimer retire les deux lignes ; le reste est intact.
- **Définition vide.** `[^a-1111]:` sans texte, avec son passage → une annotation vide : une carte d'annotation au texte vide.
- **Ordre des cartes d'annotation.** Deux annotations dont les définitions sont écrites dans l'ordre inverse des passages → les cartes d'annotation suivent l'ordre des passages dans le texte.
- **Même texte deux fois.** « le devis » écrit deux fois, seul le second est annoté → un seul surlignage, sur le second ; la carte d'annotation cite « le devis » ; un clic sur elle défile jusqu'au second.
- **Passage dans un titre de niveau 2, une puce, une citation.** Annoter un mot dans `## Titre`, `- puce`, `> citation` → la carte d'annotation existe, le Markdown du bloc (`##`, `-`, `>`) reste intact.
- **Passage écrit à la main dans le titre `#`.** `# Titre ==mot==[^a-1111]` avec sa définition → pas lu : aucune carte d'annotation, la ligne du titre reste telle qu'écrite.
- **Note sans en-tête, note avec en-tête.** Même passage, même définition → même carte d'annotation. Dans une note à en-tête, les lignes de l'en-tête restent intactes ; un `==abc==[^a-1111]` écrit dans l'en-tête n'est pas lu.
- **En-tête non fermé.** Une première ligne `---` sans fermeture → tout le fichier est du contenu, un passage annoté dans le fichier est lu.
- **Fins de ligne CRLF.** Une note à fins de ligne `CRLF` avec une annotation → la carte d'annotation montre le texte de l'annotation sans `\r` ; le passage ne contient pas de `\r`.
- **Définition sur la dernière ligne sans retour à la ligne.** La note se termine par `[^a-1111]: texte` sans fin de ligne → l'annotation est lue ; son texte est `texte`.
- **Définitions déjà présentes en fin de note.** Une note qui se termine déjà par `[^1]: source` puis `[^a-1111]: texte` → la carte d'annotation est lue ; les deux définitions restent intactes quand on annote ailleurs.
- **Unicode.** Un passage `café ☕ 日本語 👩‍💻` (accents composés et décomposés, emoji, idéogrammes) précédé d'un emoji sur la même ligne, et une annotation faite de caractères du même genre → la carte d'annotation cite le passage entier et le texte entier ; le surlignage couvre exactement le passage.
- **Caractères de Markdown dans l'annotation.** `[^a-1111]: voir [[Autre note]], **gras**, #étiquette | a [b]` → la carte d'annotation montre ce texte tel quel, sans lien cliquable ; il est écrit et relu sans changement ; « Autre note » ne reçoit pas de lien entrant de cette note, `étiquette` n'est ni une étiquette ni un nœud du graphe.
- **Annotation très longue.** Une annotation de 500, puis de 5 000 caractères sans retour à la ligne → écrite sur une seule ligne, relue à l'identique ; aucun caractère n'est coupé dans le fichier ni dans la carte d'annotation (le panneau défile).
- **Cent annotations.** Une note de 100 annotations → 100 cartes d'annotation, dans l'ordre des passages, tous les identifiants différents.

#### Écriture

- **Annoter.** Note `# Courses`, ligne vide, `Le client a refusé le devis de mars pour des raisons de budget.` ; sélection de « le devis de mars » et texte « Vérifier » → le fichier devient `…refusé ==le devis de mars==[^a-xxxx] pour…` et la définition `[^a-xxxx]: Vérifier` est écrite après la dernière ligne non vide, séparée du reste par une ligne vide ; la note se termine par une fin de ligne ; tout le reste est intact.
- **Définitions collées.** Annoter une deuxième fois → la nouvelle définition est collée à la précédente (un simple retour à la ligne, pas de ligne vide entre elles). Annoter une note qui se termine par `[^1]: source` → une ligne vide sépare `[^1]: source` de la nouvelle définition. Annoter une note dont une définition d'annotation est écrite au milieu → la nouvelle définition va quand même après la dernière ligne non vide.
- **Modifier.** Changer le texte d'une annotation → seule la ligne de sa définition change ; le passage, son renvoi et toutes les autres lignes sont intacts.
- **Supprimer.** Supprimer une annotation → `==` et le renvoi disparaissent, le texte du passage reste à sa place, la définition disparaît ; tout le reste est intact. Supprimer la seule annotation retire aussi la ligne vide de séparation ; supprimer l'une de trois laisse les deux autres définitions collées.
- **Annoter puis supprimer.** Pour une note qui se termine par une fin de ligne, annoter puis aussitôt supprimer → la note est intacte, comme avant le premier geste. Pour une note sans fin de ligne finale (`texte`), annoter puis supprimer → la note devient `texte` suivi d'une fin de ligne (la fin de ligne ajoutée par l'annotation reste) ; le texte hors fins de ligne est identique.
- **Fins de ligne `CRLF`.** Annoter une note à fins de ligne `CRLF` → le fichier écrit est en `LF` ; le texte hors fins de ligne est identique à celui d'avant.
- **Annotation vide.** Cmd+Entrée sur une carte d'annotation vide abandonne, comme Échap : rien n'est écrit ; « Enregistrer » est grisé. Un texte fait seulement d'espaces est vide. `  Vérifier  ` est écrit `Vérifier` (espaces de bord retirés).
- **Plusieurs lignes.** Dans une carte d'annotation, Entrée va à la ligne et Cmd+Entrée enregistre ; `ligne 1` retour `ligne 2` → écrit `[^a-xxxx]: ligne 1` puis `    ligne 2` (4 espaces), relu à l'identique ; un texte de plusieurs lignes collé s'écrit de même. Une ligne vide au milieu reste (écrite vide, la ligne qui suit indentée de 4 espaces) ; les espaces de fin de chaque ligne et les lignes vides de bord sont retirés ; l'indentation propre d'une ligne est gardée après les 4 espaces. Une ligne qui ressemble à une définition (`[^a-2222]: x`), à un titre (`# Titre`) ou à une puce reste du texte de l'annotation, sans rien créer. Une ligne qui commence par ```` ``` ```` ou `~~~` après la première est refusée (« Une ligne de l'annotation ne peut pas commencer par « ``` » ou « ~~~ » ») : elle ouvrirait un bloc de code jusqu'à la fin de la note.
- **Une seule ligne écrite avant.** Une annotation d'une ligne écrite par une version précédente reste lue telle quelle ; elle n'est réécrite que si on la modifie.
- **Avant la validation.** « Annoter » sur une sélection, carte d'annotation ouverte, rien de saisi → le fichier n'est pas écrit (zéro écriture, même contenu) ; le passage n'est qu'un surlignage provisoire, sans `==` ni définition dans le texte. Texte saisi puis clic ailleurs dans le texte de la note → l'annotation est validée (écrite) ; carte d'annotation vide puis clic ailleurs → abandon, rien écrit. Texte saisi puis changement d'onglet ou fermeture de la colonne → validée. Texte saisi puis sortie de l'application → abandon, rien écrit.
- **Identifiant.** Chaque identifiant écrit est `a-` suivi de 4 caractères parmi `a-z` et `0-9` ; deux annotations ajoutées dans la même note n'ont jamais le même ; un identifiant tiré qui est déjà un renvoi de la note (annotation, orpheline ou renvoi sans `==`) est tiré à nouveau.
- **Identifiants nombreux.** Cent annotations ajoutées l'une après l'autre dans une note → cent identifiants différents, aucun ne reprend un renvoi déjà écrit.
- **Note sans annotation.** Ouvrir, lire, défiler, sélectionner, essayer « Annoter » sur une sélection refusée, voir le panneau → le fichier n'est pas réécrit (même contenu, même date de modification) et aucune version n'est gardée.
- **Orpheline déjà présente.** Une note dont le fichier contient une orpheline (`[^a-9zzz]: reste`, ou un passage dont la définition manque) → à l'ouverture, à la lecture, à l'enregistrement et après une frappe dans un autre paragraphe, l'orpheline reste telle quelle ; la note n'est pas réécrite sans frappe de l'utilisateur.
- **Frappe ailleurs dans une note annotée.** Taper dans un autre paragraphe → les lignes `[^a-…]:` et les `==`/renvois des passages ne changent pas.
- **Plusieurs annotations.** Annoter, modifier et supprimer l'une de trois annotations → les deux autres (passage, renvoi, définition) sont intactes.

#### Contenus qui ne s'annotent pas

- **Contenus refusés.** Dans un cahier de recherche, une carte mentale, un canvas, un CRM, l'agenda 12 (et ses événements) et un reporting : pas de choix « Annoter » dans le menu d'une sélection, pas de panneau des annotations, la commande « Annoter la sélection » de la palette est grisée avec sa raison.
- **Texte du même motif.** Un `==abc==[^a-1111]` et sa définition dans l'un de ces contenus → rien n'est surligné, rien n'est lu, le fichier est intact.
- **Type inconnu.** Une note dont l'en-tête dit `type: kanban` reste une note ordinaire : elle s'annote.
- **Changement de type.** Passer `type: note` à `type: carte-mentale` dans l'en-tête → le panneau disparaît, le texte du fichier est intact ; revenir à `note` → le panneau et ses cartes d'annotation reviennent.

#### Frappe autour et dans un passage

- **Taper dedans.** Une lettre tapée au milieu d'un passage → elle fait partie du passage, la carte d'annotation cite le passage mis à jour, la définition ne change pas.
- **Taper avant.** Une lettre tapée juste avant le passage → elle est dans le texte, hors du passage.
- **Taper après.** Une lettre tapée juste après le passage → elle est dans le texte, hors du passage, après le renvoi.
- **Retour arrière après le passage.** Curseur juste après le passage, Retour arrière → la dernière lettre du passage est effacée ; le renvoi et les `==` restent ; l'annotation reste.
- **Marques toujours masquées.** Curseur dans le passage, au début, à la fin, ou sur la ligne → l'écran ne montre jamais `==`, le renvoi ni la définition.
- **Effacer une partie.** Effacer tout le passage sauf 1 caractère → l'annotation reste, avec ce caractère pour passage.
- **Effacer tout le passage.** Effacer le dernier caractère du passage, ou sélectionner tout le passage et taper un autre texte → l'annotation est retirée aussitôt (dans la frappe) avec sa définition ; le texte tapé reste, sans surlignage.
- **Couper le passage.** Couper un passage annoté (Cmd+X) → l'annotation est retirée avec sa définition, comme une suppression ; le presse-papiers contient le texte du passage sans marque.
- **Effacer un paragraphe.** Supprimer le paragraphe entier qui contient deux passages → les deux annotations sont retirées, avec leurs définitions et la ligne vide qui les séparait du texte : aucune ligne vide de trop en fin de note (`Suite.` suivi d'une fin de ligne, pas de lignes vides après).
- **Tout sélectionner, tout effacer.** Toutes les annotations sont retirées ; la note est vide, sans définition.
- **Entrée dans un passage de paragraphe.** Entrée tapée au milieu d'un passage dans un paragraphe (retour à la ligne simple) → l'annotation reste.
- **Entrée dans un passage de puce.** Entrée tapée au milieu d'un passage dans une puce (la puce se coupe en deux) → après la réponse de lecture, l'annotation est retirée avec sa définition ; le texte tapé reste ; entre la frappe et la réponse, une écriture automatique peut avoir lieu et laisse alors une orpheline inerte, retirée ensuite.
- **Entrée dans un passage de citation.** Entrée tapée au milieu d'un passage dans une citation → la citation continue sur la ligne suivante (chevron), elle reste un seul bloc : l'annotation reste.
- **Collage ou découpe dans un passage.** Coller un texte qui contient `==` au milieu d'un passage, ou le couper en deux blocs → l'annotation est retirée, le texte collé reste.
- **Collage d'une syntaxe d'annotation venue d'ailleurs.** Coller `==x==[^a-1111]` dans un autre paragraphe d'une note qui a déjà l'identifiant `a-1111` → lu comme un fichier écrit à la main : le premier passage valide garde l'identifiant, le collé reste du texte ordinaire ; rien n'est neutralisé.
- **Copier.** Copier un passage annoté → le presse-papiers contient le texte simple du passage, sans `==`, sans renvoi ; coller ne crée jamais d'annotation. Copier toute la note → son texte sans annotations, sans aucune ligne en plus à la place des définitions (la note `Texte ==a==[^a-1111]` / ligne vide / `[^a-1111]: x` se copie `Texte a` suivi d'une seule fin de ligne). Une copie qui s'arrête avant les définitions garde ses fins de ligne.
- **Annuler (Cmd+Z).** Annuler « Annoter » retire le passage (un seul pas) ; annuler la suppression d'un passage rend l'annotation avec son texte et son identifiant ; annuler l'effacement d'un passage rend passage, marques et définition. Pour un passage devenu invalide (Entrée dans une puce), un ou deux pas rendent l'état d'avant, jamais plus de deux (en pratique deux : le retrait, puis la frappe).
- **Déplacer un bloc.** Déplacer vers le bas un bloc qui contient un passage annoté → l'annotation le suit, la définition ne change pas, l'ordre des cartes d'annotation suit le nouvel ordre des passages.
- **Annoter pendant l'écriture ailleurs.** Annoter avec du texte saisi dans la carte d'annotation, puis cliquer et taper dans un autre paragraphe → l'annotation est validée par le clic, le texte tapé est conservé. Même geste avec une carte d'annotation vide → l'annotation est abandonnée, le texte tapé est conservé.
- **Deux colonnes.** La même note ouverte dans deux colonnes : annoter, modifier ou supprimer dans l'une → l'autre colonne montre aussitôt le surlignage et la carte d'annotation à jour.

#### Sélection refusée

« Annoter » est grisé dans le menu du clic droit, avec sa raison en bulle d'aide et au pied du menu ; la commande de la palette n'est grisée que pour un contenu non annotable ou sans sélection, les autres refus se disent par un message d'information à l'exécution ; Cmd+Maj+M refusé affiche le même message d'information (jamais un silence) ; le texte de la note n'est pas modifié.

- **Deux blocs.** Une sélection qui va de la fin d'un paragraphe au début du suivant, ou d'une puce à la puce suivante → refusée, raison « Sélectionnez un passage dans un seul paragraphe » (texte du catalogue).
- **Un seul bloc, plusieurs lignes.** Une sélection de deux lignes d'un même paragraphe → permise.
- **Bloc de code.** Une sélection dans un bloc de code ou dans du code en ligne → refusée, avec la raison.
- **Chevauchement.** Une sélection qui recouvre une partie d'un passage annoté, ou qui contient un passage annoté en entier, ou qui est entièrement à l'intérieur d'un passage (sans en être exactement le texte) → refusée, avec la raison.
- **Exactement un passage.** La sélection d'un passage annoté, exactement (même début, même fin, espaces de bord exclus) → « Annoter » ouvre la carte d'annotation de cette annotation ; aucun nouveau surlignage n'est créé ; la note est intacte.
- **Pas de sélection.** Un curseur seul → palette grisée avec sa raison ; Cmd+Maj+M : message d'information ; le clic droit garde le menu du Mac (aucun choix « Annoter »).
- **Marques dans la sélection.** Une sélection qui contient `==`, ou qui finit par `\` → refusée, avec la raison.
- **Balisage coupé.** Une sélection qui commence dans un gras, un code en ligne, un lien ou une image et finit dehors (ou l'inverse) → refusée. Une sélection qui contient la construction en entière (`**gras**` avec ses marques) → permise. Une sélection qui coupe un italique → permise.
- **Emplacements refusés.** Une sélection dans l'en-tête, dans une cellule de tableau, dans un lien `[[…]]`, dans une adresse web ou dans un commentaire HTML → refusée, avec la raison.
- **Titre de la note.** Une sélection dans le titre `#` → refusée, avec la raison ; dans un titre `##`, une puce, une citation, du gras ou de l'italique → permise.
- **Espaces de bord.** Une sélection `" le devis "` (espace avant et après) → permise ; le passage écrit est `==le devis==` entouré des mêmes espaces à l'extérieur.

#### Recherche

- **Mots, annotation seule.** La requête « délai » trouve une note dont seule une annotation contient « délai » → un résultat, marqué « Dans une annotation », avec un extrait de l'annotation, mot trouvé en évidence.
- **Mots, passage.** La requête « devis de mars » trouve la note par son texte → un résultat sans « Dans une annotation » ; l'extrait ne contient ni `==`, ni renvoi, ni définition.
- **Mot dans le contenu et dans une annotation.** Le mot est dans le texte propre et dans une annotation → le résultat n'est pas marqué « Dans une annotation » et l'extrait vient du contenu ; le classement le traite comme un mot du contenu.
- **Plusieurs mots.** « devis délai » (« devis » dans le contenu, « délai » seulement dans une annotation) → un résultat marqué « Dans une annotation », l'extrait vient de l'annotation ; « devis budget » (les deux dans le contenu) → pas de marque.
- **Marques invisibles.** Les requêtes `7k2q`, `a-7k2q` et `==` ne trouvent pas la note à cause de ses marques.
- **À cheval sur la fin du passage.** La requête « mars pour des » trouve la note (le texte propre est continu, sans `==` ni renvoi entre « mars » et « pour »).
- **Accents et casse.** La requête « verifier » trouve une annotation « Vérifier », comme elle trouverait le même mot dans le contenu.
- **Sens.** Une question proche du sens d'une annotation (sans en partager les mots) trouve la note, résultat « Dans une annotation ».
- **Modifier ou supprimer.** Après modification d'une annotation, l'ancien texte ne trouve plus la note par la recherche par mots et le nouveau la trouve ; après suppression, aucun des deux (recherche par le sens comprise, une fois l'index à jour).
- **Un résultat par note.** Une note de 100 annotations qui contient le mot cherché dans 10 d'entre elles → un seul résultat pour la note.
- **Aperçu de la fenêtre de recherche.** Pour un résultat « Dans une annotation », l'aperçu montre l'annotation trouvée en tête, puis le texte propre de la note ; pour un résultat du contenu, l'aperçu est le texte propre.
- **Texte propre.** L'extrait, l'aperçu de la fenêtre de recherche et l'aperçu de la liste des notes d'une note annotée montrent le passage comme du texte ordinaire : ni `==`, ni `[^a-…]`, ni ligne de définition d'annotation.
- **Texte propre, ce qui reste.** Une vraie note de bas de page (`Texte[^1]` et `[^1]: source`) et un `==abc==` sans renvoi gardent leur syntaxe dans le texte propre ; le second passage d'un identifiant en double garde ses `==`, mais plus son renvoi (§ 2.11). Les lignes d'une orpheline et d'une seconde définition n'y sont plus (§ 2.11) : la requête `a-9zzz` ne trouve pas la note.

#### Réponses tardives

- **Autre note.** Le panneau demande les annotations de la note A, l'utilisateur ouvre la note B avant la réponse → quand la réponse de A arrive, le panneau montre B et ignore la réponse.
- **Réponses inversées.** A demandée, puis B demandée ; B répond, puis A → le panneau montre B.
- **Plus ancienne que la frappe.** Une lecture est demandée, l'utilisateur tape, la réponse arrive après la frappe → elle est ignorée ; la frappe a déjà demandé la lecture suivante, dont la réponse est montrée.
- **Geste en retard.** « Annoter » validé, l'utilisateur tape avant la réponse → la réponse est ignorée, la demande est refaite une fois sur le texte courant, l'annotation est écrite au bon endroit ; si la sélection a disparu entre-temps, le geste est abandonné sans message.
- **Sélection changée avant que « Annoter » aboutisse** (précisé le 09/12/2026). Le menu de la sélection est ouvert, ou « Annoter » est demandé par le raccourci ou la palette, puis la note, son texte ou sa sélection change avant le choix ou la réponse → rien ne s'ouvre, et un message d'information le dit : « La sélection a changé : sélectionnez de nouveau le passage ». Le geste n'est jamais perdu en silence. Seule une demande remplacée par une plus récente (deux clics droits de suite) ne dit rien : la plus récente répond.
- **Avant la première lecture.** Note ouverte, réponse de lecture pas encore arrivée → le panneau ne montre ni l'invite « Aucune annotation » ni liste ; l'invite n'apparaît qu'après une réponse qui dit « aucune annotation ».
- **Autre onglet.** L'utilisateur passe, avant la réponse, à un onglet qui n'est pas une note annotable (canvas, CRM, cahier de recherche, carte mentale) → le panneau n'apparaît pas et la réponse est ignorée sans erreur.
- **Colonne fermée.** La colonne est fermée avant la réponse → aucune erreur, aucun message.
- **Question « Abandonner ce texte ? » dépassée.** La question est posée, puis la carte disparaît (autre note, colonne fermée, annotation supprimée ailleurs) → la question se ferme, sa réponse est ignorée, rien n'est écrit ni abandonné ailleurs.
- **Réglage d'affichage pas encore lu.** Le panneau est masqué ou montré avant la réponse de Rust → le choix fait l'emporte sur la réponse, qui est ignorée.
- **Enregistrement d'une carte d'annotation.** Une modification de carte d'annotation est envoyée, l'utilisateur change de note avant la réponse → la réponse ne modifie pas la nouvelle note ; aucun message d'erreur.
- **Carte d'annotation en modification supprimée ailleurs.** La même note dans deux colonnes, une carte d'annotation en modification dans la première, l'annotation supprimée dans la seconde → la carte d'annotation de la première se ferme sans rien appliquer.
- **Note modifiée sur le disque.** Un éditeur externe change le fichier pendant qu'un texte non enregistré est à l'écran → les règles ordinaires des changements venus de l'extérieur s'appliquent (version, copie de conflit), les annotations sont relues.

#### Commande, panneau et mise en évidence

- **Commande « Annoter la sélection ».** Palette dans une note ordinaire avec une sélection permise → l'annotation en attente s'ouvre. Menu natif « Édition » : le choix « Annoter la sélection » figure avec Corriger, Reformuler et Résumer la sélection, et agit comme la palette.
- **Clic sur une carte d'annotation.** Clic sur la citation ou le bord de la carte d'annotation → le texte défile jusqu'au passage (début aligné en haut si le passage est plus haut que la vue, sinon centré) ; la carte d'annotation n'entre pas en modification. Clic sur le texte de l'annotation → le texte défile jusqu'au passage et la carte d'annotation passe en modification. Entrée sur une carte d'annotation → modification et défilement.
- **Clic dans un passage.** La carte d'annotation correspondante est mise en évidence et le panneau défile jusqu'à elle.
- **Clic dans un passage, panneau masqué** (précisé le 10/12/2026). Panneau masqué, clic dans un passage annoté, même là où est déjà le curseur → le panneau se montre, le réglage « montré » est gardé par Rust, la carte d'annotation du passage est mise en évidence et le panneau défile jusqu'à elle ; de même en bande et dans une deuxième colonne. Le curseur qui entre dans le passage au clavier, un Ctrl+clic ou un Cmd+clic → le panneau reste masqué. Une note qu'on ne fait que lire → rien ne se montre.
- **Mise en évidence.** La carte d'annotation reste en évidence tant que le curseur est dans son passage ou qu'elle est en modification ; le passage est mis en évidence 2,4 s après un clic sur la carte d'annotation (durée vérifiée avec une horloge simulée). Avec « réduire les animations », la mise en évidence n'a pas de fondu.
- **Clavier.** Tab dans le texte indente ; Échap puis Tab atteint le panneau des annotations ; les flèches haut et bas passent d'une carte d'annotation à l'autre ; Cmd+Maj+M dans un passage annoté ouvre sa carte d'annotation.
- **Largeur de la colonne.** Colonne d'au moins 36 rem → le panneau est à droite du texte, de 220 à 340 pt ; colonne plus étroite → le panneau est en bande sous le texte, 40 % de la hauteur de la colonne au plus ; passer de l'un à l'autre ne perd ni la carte d'annotation en modification ni le défilement du panneau.
- **Annotation et plan.** Le plan de la note (Cmd+Maj+O) et le panneau des annotations se montrent ensemble ; un titre `## Titre ==mot==[^a-1111]` s'affiche dans le plan et dans le compteur de mots sans marques ni définition.

#### Enregistrement et historique

- **Enregistrement automatique.** Annoter, modifier et supprimer s'enregistrent par l'enregistrement automatique de la note, sans geste de plus ; l'écriture est atomique (fichier temporaire à nom unique, puis renommage).
- **Version.** Une version gardée après des annotations est une copie exacte du texte de la note, définitions comprises ; elle suit les règles ordinaires (5 minutes après la première frappe, ou en quittant la note).
- **Différences des versions.** Les différences entre deux versions montrent le fichier tel qu'il est écrit, `==`, renvoi et définition compris.
- **Rien de changé.** Valider une carte d'annotation sans avoir changé son texte → aucune écriture, aucune version (une carte d'annotation à définition vide validée sans texte ne réécrit rien non plus).
- **Restaurer.** Restaurer une version qui contient des annotations → le panneau montre ces annotations ; restaurer une version qui n'en contient pas → le panneau est vide ; le texte d'avant la restauration est gardé comme version.
- **Annotation abandonnée.** Annoter, ne rien écrire, Échap → le texte de la note est identique à celui d'avant « Annoter », rien n'a été écrit entre-temps et aucune version n'est gardée à cause de ce geste.
- **Changement venu de l'extérieur.** Un éditeur externe ajoute à la main `==abc==[^a-1111]` et sa définition → le panneau montre la carte d'annotation sans fermer la note ; une version du texte précédent est gardée comme pour tout changement extérieur.
- **Renommer, copier, mettre à la corbeille, restaurer.** L'annotation suit la note : passage, renvoi et définition sont intacts dans la note renommée, dans sa copie et dans la note restaurée. Renommer une note dont un titre de niveau 2 porte un passage annoté ne change ni le passage ni l'annotation ; seule la ligne du titre `#` est modifiée.
- **Impression, PDF, copie en texte mis en forme.** Une note annotée imprimée, exportée en PDF ou copiée en texte mis en forme montre le passage comme du texte ordinaire : ni `==`, ni renvoi, ni définition, ni surlignage, ni panneau. L'export en Markdown est le fichier tel quel.

### 2.8 Règles tranchées sur les cas limites (07/12/2026)

Réponses de l'utilisateur aux questions soulevées par le plan de test (recommandations acceptées). Elles complètent la section 2.7 ; en cas de désaccord, cette section l'emporte.

#### Lecture du format

- **Définition sans passage** (orpheline), y compris quand un renvoi `[^a-xxxx]` existe dans le texte sans `==` : ce n'est pas une annotation. Le renvoi reste du texte ordinaire.
- **Deux définitions de même identifiant** : la première est lue, la seconde est ignorée et laissée telle quelle.
- **Deux passages de même identifiant** : le premier est l'annotation, le second reste du texte ordinaire.
- **Passages écrits à la main qui se chevauchent ou s'imbriquent** : le premier valide dans le texte est lu ; les autres sont ignorés ; le texte reste intact.
- **Un passage tient dans un seul bloc** (paragraphe, puce, titre…), comme décidé : un retour à la ligne simple à l'intérieur d'un même paragraphe est permis. Un passage qui traverse deux blocs n'est pas lu, et une sélection qui sort du bloc est refusée.
- **Où est lue une définition** : n'importe où dans la note, si elle commence en colonne 1, hors bloc de code et hors citation. Les nouvelles définitions sont écrites en fin de note.
- **Définition sur plusieurs lignes** (revu le 10/12/2026) : ses lignes de suite font partie de l'annotation, comme une note de bas de page Markdown (GitHub) : une ligne indentée qui suit directement, ou, après des lignes vides, une ligne indentée de 4 espaces au moins (les lignes vides font alors partie du texte). La carte montre les lignes telles quelles (4 espaces d'indentation retirés) ; une modification réécrit le texte sur autant de lignes, chaque ligne de suite indentée de 4 espaces ; une suppression retire toutes ses lignes.
- **Définition vide écrite à la main** (`[^a-xxxx]:` sans texte) : lue comme une annotation vide.

#### Écriture

- **Disposition** : les définitions d'annotation sont collées (un simple retour à la ligne entre elles). Une ligne vide les sépare du reste de la note, y compris d'une vraie note de bas de page placée en fin de note. Elles sont ajoutées après la dernière ligne non vide, et la note se termine par une fin de ligne.
- **Annoter puis supprimer** sur une note sans fin de ligne finale : la règle « retour exact » est impossible à tenir (`texte` et `texte` suivi d'une fin de ligne donnent le même résultat après « Annoter »). La note garde la fin de ligne finale ajoutée par l'annotation. Pour une note qui avait déjà une fin de ligne finale, le retour est exact.
- **Fins de ligne `CRLF`** : le fichier est écrit en `LF`, comme pour toute frappe. « À l'octet près » vaut pour le texte hors fins de ligne.
- **Annotation orpheline** : elle est retirée **au moment de la frappe qui efface le passage**. Elle n'est jamais retirée à l'ouverture ni à l'enregistrement : une orpheline déjà présente dans le fichier est laissée telle quelle, sans réécriture de la note.

#### Écrire l'annotation

- **Annotation vide** : Cmd+Entrée sur une carte vide abandonne, comme Échap ; « Enregistrer » est grisé. Un texte fait seulement d'espaces est vide. Les espaces de bord sont retirés.
- **Avant la validation**, rien n'est écrit dans le fichier : l'annotation en attente n'est qu'un surlignage provisoire. Cliquer ailleurs ou changer d'onglet valide si le texte n'est pas vide, abandonne sinon.
- **Plusieurs lignes** (revu le 10/12/2026) : Entrée va à la ligne, Cmd+Entrée enregistre ; un texte collé garde ses retours à la ligne. Une ligne de suite qui commence par ```` ``` ```` ou `~~~` est refusée. Échap ou « Annuler » sur un texte changé demande confirmation (§ 2.3).
- **Pas de limite de longueur** : la carte montre tout le texte (le panneau défile).
- **Texte brut** : le texte d'une carte est du texte brut. Un lien `[[…]]` ou une étiquette `#…` écrits dans une annotation ne comptent ni dans « Liens vers cette note », ni dans les étiquettes, ni dans le graphe.

#### Ce qui se refuse

« Annoter » est grisé, avec sa raison en bulle d'aide, dans ces cas :
- la sélection contient `==`, finit par `\`, ou coupe un gras, un code, un lien ou une image ;
- la sélection est dans l'en-tête, une cellule de tableau, un lien `[[…]]`, une adresse web ou un commentaire HTML ;
- la sélection est dans le titre `#` de la note (il sert de nom à la note) ; les titres de niveau 2 et plus, les puces, les citations, le gras et l'italique sont permis ;
- les espaces au début et à la fin d'une sélection sont exclus du passage, sans refus.

Dans un contenu non annotable, la commande « Annoter la sélection » de la palette est grisée, avec la raison.

**Annotable** : une note ordinaire seulement (`Note`). Ni l'agenda 12 et ses événements, ni le reporting, ni les quatre contenus déjà cités.

#### Frappe et édition

- **Entrée, collage ou découpe dans un passage** : si le passage est coupé en deux blocs ou devient invalide, l'annotation est retirée, comme pour un passage supprimé. Même chose pour un collage qui contient `==` dans un passage.
- **Curseur et marques** : les marques `==` et le renvoi sont toujours masqués. Un caractère tapé juste avant ou juste après un passage est hors du passage. Retour arrière juste après le passage efface sa dernière lettre (le renvoi est sauté).
- **Annuler (Cmd+Z)** : un seul pas. Annuler « Annoter » retire le passage ; annuler la suppression d'un passage rend l'annotation avec son texte et son identifiant.
- **Copier, couper, coller** : on colle toujours du texte simple, jamais d'annotation. Couper un passage annoté retire son annotation, comme une suppression. La copie en texte mis en forme, l'impression et le PDF sortent le passage sans marques ni définitions.
- **Historique des versions** : les différences montrent le fichier tel qu'il est écrit, marques comprises.

#### Recherche et texte propre

- **Texte propre** : il retire les marques des passages lus et toutes les définitions d'annotation (annotations, orphelines, secondes définitions : § 2.11). Les vraies notes de bas de page `[^1]` restent comme aujourd'hui, et un `==abc==` sans renvoi garde ses `==`. Aucun renvoi d'annotation `[^a-xxxx]` n'y reste (§ 2.11).
- **Résultat de recherche** : « Dans une annotation » n'apparaît que si le mot cherché n'est que dans une annotation ; sinon l'extrait vient du contenu. Au classement, un mot d'annotation compte comme un mot du contenu.
- **Recherche par le sens** (réalisé le 09/12/2026) : une note se découpe en morceaux sur son texte propre, puis chaque annotation dont le texte n'est pas vide donne son morceau à part (une annotation de plus de 1 200 caractères est coupée entre ses mots). Quand le morceau le plus proche de la question est celui d'une annotation, le résultat est « Dans une annotation » et porte le texte de ce morceau (le texte de l'annotation), son extrait et son aperçu viennent de lui ; sinon rien ne change. L'index de recherche passe au format 11 : un index du format 10 (ou 9) est repris sur place à la première ouverture, sans perdre ce qu'il a déjà calculé ; une note annotée à la main avant la mise à jour a ses morceaux d'annotation à sa prochaine écriture ou par « Reconstruire l'index ».

#### Réponses tardives et conflits

- **Réponse de Rust en retard** : ignorée si elle est plus ancienne que le texte tapé depuis. Une carte en modification se ferme si son annotation est supprimée (dans l'autre colonne, par exemple).
- **Relecture de la note pendant qu'on annote** (10/12/2026, fiche 0183) : la note relue après un changement venu d'ailleurs ne remplace que ce qui diffère. L'annotation en attente reste ouverte avec son texte tapé et son focus ; si la relecture change son passage, sa carte cite le nouveau passage ; elle ne prend fin que si son passage est entièrement effacé. Validée avant la relecture, sa demande est refaite une fois sur le texte relu (comme tout geste en retard). Une carte en modification reste ouverte si son annotation est toujours là ; le panneau ne se vide jamais le temps de la relecture. Une lecture du disque partie avant un enregistrement (l'annotation qu'on vient d'écrire, par exemple) et revenue après lui n'est jamais montrée : elle est refaite.
- **Note modifiée sur le disque** pendant qu'un texte non enregistré est à l'écran : les règles ordinaires des changements venus de l'extérieur s'appliquent.

### 2.9 Recommandations de l'architecte et du designer, retenues par défaut (07/12/2026)

Points soulevés après le § 2.8. Les recommandations ci-dessous sont **retenues par défaut** ; l'utilisateur peut en infirmer une à tout moment.

#### Écriture et édition

- **Passage devenu invalide** (par exemple coupé par Entrée) : l'annotation est retirée juste après la réponse de lecture de Rust ; Cmd+Z peut demander un ou deux pas selon le délai de regroupement de l'historique, les deux cas sont acceptés.
- **Passage écrit à la main dans le titre `#`** : ignoré à la lecture.
- **Sélection qui coupe un balisage** : « Annoter » n'est refusé que si la sélection coupe un gras, un code, un lien ou une image. Un passage dans un italique est permis.
- **Cas de blocs ambigus** (puce dont la suite n'est pas indentée, citation dont une ligne perd son `>`) : dans le doute, le passage n'est pas lu et le texte reste intact. Un bloc indenté de 4 espaces dans une liste est la suite de l'élément, pas du code : un passage y est lu.
- **Annotation en attente** (carte ouverte, rien d'écrit) : fermer la colonne valide si le texte n'est pas vide ; quitter l'application abandonne.
- **Geste en retard** (réponse plus ancienne que le texte) : ignorée, puis relancée une fois sur le texte courant ; abandonné sans message si la sélection a disparu.
- **Collage d'une syntaxe d'annotation venue d'ailleurs** : lue comme un fichier écrit à la main, non neutralisée.

#### Commande « Annoter la sélection »

- **Palette** : la commande est grisée avec sa raison quand le contenu n'est pas annotable ou qu'il n'y a aucune sélection ; les autres refus (plusieurs blocs, code, balisage coupé, emplacement) se disent par un message d'information à l'exécution.
- **Cmd+Maj+M refusé** : un message d'information dit pourquoi (seul retour possible sans souris).
- **Raison d'un « Annoter » grisé** : en bulle d'aide et au pied du menu.
- **Menu natif « Édition »** : « Annoter la sélection » y figure, comme Corriger, Reformuler et Résumer la sélection.
- **Clic droit sans sélection** : il garde le menu du Mac.
- **Ctrl+clic** (le clic du menu contextuel du Mac) vaut un clic droit : il ouvre le menu de la sélection sans déplacer le curseur ; la sélection reste celle du menu jusqu'au choix. Le clic droit de la souris et le clic à deux doigts du trackpad ne la déplacent pas non plus.

#### Panneau

- **Clic sur une carte d'annotation** : sur la citation ou le bord, le texte défile jusqu'au passage ; sur le texte de l'annotation, il défile **et** passe en modification. Entrée sur une carte fait la modification et le défilement.
- **Au clavier** : Tab indente dans le texte, donc pour atteindre le panneau on fait Échap puis Tab ; les flèches haut et bas se déplacent d'une carte à l'autre.
- **Mise en évidence** : la carte reste en évidence tant que le curseur est dans son passage ou qu'elle est en modification ; le passage l'est 2,4 s après un clic sur la carte. Avec « réduire les animations », sans fondu.
- **Avant la première lecture**, le panneau ne montre ni invite ni liste ; l'invite « Aucune annotation » n'apparaît qu'après la réponse de lecture.
- **Largeurs** (à partir du plan d'interface) : panneau de 220 à 340 pt à droite du texte dans une colonne d'au moins 36 rem ; en dessous, bande sous le texte de 40 % de la hauteur au plus. Jetons de surlignage et icône « annoter » comme proposés dans le plan d'interface.

#### Recherche

- **Plusieurs mots** : « Dans une annotation » n'apparaît que si tous les mots cherchés ne sont pas dans le texte propre ; l'extrait vient alors de l'annotation.
- **Aperçu de la fenêtre de recherche** : pour un résultat « Dans une annotation », l'aperçu montre l'annotation trouvée en tête.

### 2.10 Derniers points tranchés (07/12/2026, recommandations du QA retenues par défaut)

- **Montée de version de l'index de recherche** : les notes déjà indexées sont relues sans recalcul des vecteurs. Une note annotée à la main avant la mise à jour n'est reprise qu'à sa prochaine écriture ou par « Reconstruire l'index ».
- **Renommer une note** dont un titre de niveau 2 ou plus porte un passage annoté ne change ni le passage ni l'annotation : seule la ligne du titre `#` change.
- **Passages écrits à la main qui s'enchevêtrent** (`==a ==b==[^a-1111] c==[^a-2222]`) : on lit de gauche à droite, un `==` ouvre, le `==` suivant ferme ; le passage n'est valide que si un renvoi bien formé le suit, sinon l'ouverture avance au `==` suivant. Ici, `b` est l'annotation de `a-1111`, et `a-2222` est orpheline.
- **Fin de note dans une zone non lue** (bloc de code ou commentaire HTML non fermé) : « Annoter » est grisé, avec la raison, car la définition écrite serait invisible.
- **Second titre de niveau 1** (`# Autre`, qui n'est pas le titre de la note) : il accepte une annotation.
- **Avant la première lecture**, le panneau est montré avec son titre « Annotations » seul, sans invite ni liste.
- **Cmd+Maj+M dans un contenu non annotable** : le message d'information dit que ce contenu ne s'annote pas.
- **Suppr juste avant le début d'un passage** : efface sa première lettre, par symétrie avec Retour arrière après le passage.
- **Sélection entièrement à l'intérieur d'un gras ou du texte d'un lien `[texte](adresse)`** : permise tant qu'aucune marque n'est franchie.
- **Geste en retard relancé une fois** : si la relance est elle-même plus ancienne que le texte, l'annotation est abandonnée sans message.
- **Validation d'une annotation en attente non vide** : par un clic hors de la carte (texte de la note, autre carte, panneau), par un Tab qui sort de la carte, par le changement d'onglet et par la fermeture de la colonne. Le changement d'onglet n'attend jamais la validation plus d'une seconde : au-delà, l'annotation en attente est abandonnée et l'onglet change. Le surlignage provisoire suit les frappes : taper à l'intérieur l'étend, taper juste avant ou après ne l'étend pas.

### 2.11 Décisions du 08/12/2026 (recommandations retenues)

Ces points étaient ouverts dans le plan technique ; l'utilisateur retient, pour chacun, la recommandation écrite. Les détails sont dans les §§ 2.8 à 2.10.

- **Fin de ligne finale** : une note sans fin de ligne finale garde celle ajoutée par « Annoter » après « Supprimer » (§ 2.8).
- **Passage devenu invalide** : un ou deux pas de Cmd+Z, selon le délai de regroupement de l'historique (§ 2.9).
- **Passage écrit à la main dans le titre `#`** : ignoré à la lecture (§ 2.9).
- **Sélection dans un balisage** : permise si elle est entièrement dans une construction ou la contient en entier ; un italique coupé n'est pas refusé ; une sélection dans le texte d'un lien `[texte](adresse)` est permise (§§ 2.9, 2.10).
- **Fermer la colonne** : valide l'annotation en attente si son texte n'est pas vide ; quitter l'application l'abandonne (§ 2.9).
- **Palette** : « Annoter la sélection » est grisée avec sa raison seulement dans un contenu non annotable et sans sélection ; les autres refus se disent par un message. Cmd+Maj+M refusé affiche un message d'information (§ 2.9, § 2.10).
- **Réponse tardive** : ignorée, puis demande refaite une fois sur le texte courant (§ 2.9).
- **Collage de syntaxe d'annotation venue d'ailleurs** : lu comme une note écrite à la main, non neutralisé (§ 2.9).
- **Recherche à plusieurs mots** : « Dans une annotation » apparaît quand les mots cherchés ne sont pas tous dans le texte propre (§ 2.9).
- **Texte des définitions orphelines et des secondes définitions** : il est **aussi retiré** du texte sans annotations (recherche, extrait, aperçu, sens), comme celui des annotations ; il n'est jamais indexé comme texte d'annotation. Aucune recherche sur un identifiant (`a-9zzz`, `9zzz`) ne trouve donc la note à cause d'une définition. Dans le fichier, rien ne change : une orpheline ou une seconde définition reste telle quelle (§ 2.8). Un renvoi `[^a-xxxx]` sans définition ne reste pas non plus : voir la règle des renvois plus bas (§ 2.8).
- **Trois refus, validés par l'utilisateur le 08/12/2026** : une sélection faite seulement d'espaces et de fins de ligne, ou renversée, est refusée comme « aucune sélection » ; une sélection dans une définition d'annotation, orpheline comprise, est refusée comme « chevauchement » ; une sélection collée à un `=` (par exemple `a` dans `x=a`, ou une sélection qui finit par `=`) est refusée comme « marques ».
- **Renvois d'annotation dans le texte sans annotations** (décision du 08/12/2026) : un renvoi bien formé (`[^a-` suivi de 4 caractères `a-z` ou `0-9`, puis `]`) n'y apparaît jamais, qu'il ait une définition ou non : renvoi seul, renvoi d'un passage sans définition, renvoi du second passage d'un identifiant en double, renvoi dans le texte d'un passage. Une recherche sur `a-xxxx` ou `xxxx` ne trouve donc pas la note. Un passage lu sans définition perd ses `==` comme un passage lu avec définition ; le second passage d'un identifiant en double garde ses `==`, comme un `==` sans renvoi. Une vraie note de bas de page (`[^1]`, `[^note]`) et un renvoi mal formé (`[^a-111]`, `[^a-AAAA]`) restent intacts, comme tout renvoi dans une zone non lue (code, commentaire, en-tête, titre, tableau). Dans le fichier, rien ne change.
- **Limite acceptée le 08/12/2026** : une définition écrite à la main dont le texte contient `<!--` ouvre un commentaire ; les annotations qui la suivent ne sont pas lues.
- **`<!--` dans le texte d'une annotation** : le texte écrit dans une carte ne contient jamais `<!--` ; un texte qui en contient est refusé (« Annoter » et « Modifier » ne l'écrivent pas), car la définition ouvrirait un commentaire HTML jusqu'à la fin de la note et les annotations suivantes ne seraient plus lues. `<!-`, `-->` et `<! --` sont permis. Une définition écrite à la main avec `<!--` est lue comme un commentaire ouvert, comme dans tout le reste de l'application.
- **Cas des blocs** (puce dont la suite n'est pas indentée, citation dont une ligne perd son `>`, bloc indenté dans une liste) : pas encore tranchés ; à écrire avec l'utilisateur.
- Cas des blocs, choix provisoire du 08/12/2026, à confirmer par l'utilisateur : dans chacun des trois cas, la lecture la plus sûre est retenue, ce sont deux blocs différents et un passage qui va de l'un à l'autre n'est pas lu (texte intact). Une ligne non indentée après une puce commence un nouveau paragraphe ; une ligne sans `>` après une citation commence un nouveau paragraphe ; une ligne indentée de 4 espaces ou plus sous une puce (avec ou sans ligne vide avant) est un bloc à part, qui n'est pas du code : un passage écrit en entier dans cette ligne est lu (§ 2.7, « Bloc indenté dans une liste »), un passage qui commence dans la puce et finit dans cette ligne ne l'est pas. Une ligne indentée de 1 à 3 espaces sous une puce en est la suite (même bloc).

## 3. Hors périmètre de la première version

- **Claude et le serveur MCP** : aucun outil pour lire, ajouter, modifier ou supprimer une annotation (à reprendre si le coût s'avère faible). Les outils existants voient le texte brut de la note, marques comprises.
- Annoter plusieurs blocs, des annotations qui se chevauchent, des réponses, des auteurs, des dates, des couleurs, « résoudre » une annotation, annoter un cahier de recherche, une carte mentale, un canvas ou un CRM.

## 4. Textes

Les textes de l'interface (« Annoter », « Annoter la sélection », « Supprimer l'annotation », « Annotations », l'invite du panneau, les raisons de « Annoter » grisé, « Dans une annotation », « Masquer les annotations », « Afficher les annotations », « Afficher / masquer les annotations », « ⌘↩ enregistre », « Abandonner ce texte ? », « Abandonner », « Continuer », le refus d'une ligne de bloc de code) sont à écrire dans les six catalogues (`locales/`), jamais en dur.

## 5. Vérifié

Vérifié le 09/12/2026, sur la branche `annotations`.

- **Règles du fichier** : les cas limites des § 2.7 et 2.8 sont joués à la fois par Rust et par l'écran sur les mêmes cas partagés (`ui/test-support/annotations-cases.json` : lecture, écriture, note annotable ou non) ; les parcours jouent le même faux Rust, lié à ces cas.
- **Parcours (WebKit)** : annoter par le menu de la sélection, par la palette et par Cmd+Maj+M ; Échap sur une carte vide n'écrit rien ; modifier puis supprimer (le passage reste) ; deux colonnes, chacune avec ses annotations ; restaurer une version ; changer le type dans l'en-tête (le panneau disparaît pour une carte mentale et revient pour une note) ; annotation en attente validée par le changement d'onglet ; Entrée au milieu d'un passage de puce ; lecture ralentie (aucune carte d'une autre note). Bouton « Supprimer l'annotation » : nom et bulle d'aide. Six langues, trois tailles de fenêtre : aucun texte coupé dans le panneau, le menu de la sélection et la palette.
- **Colonne à deux zones** : un saut d'un coup au bas d'une note longue va jusqu'au bout (trois tailles de fenêtre, panneau montré ou caché) ; une colonne qu'on divise garde la hauteur de ses lignes (le mode machine à écrire retrouve sa ligne).
- **Application réelle** (`scripts/essai-application.sh`) : annoter, relire le fichier sur le disque, trouver la note par les mots (« Dans une annotation ») et par le sens (rang 1) ; une note de cent annotations. Mesures (Mac Apple Silicon, fenêtre 1 100 × 720) :
  - ouvrir une note sans annotation : 52 à 53 ms ;
  - annoter, jusqu'au fichier écrit : 620 à 630 ms ;
  - annotation trouvée par le sens : 112 à 217 ms ;
  - note de cent annotations : ouverte avec ses cent cartes en 52 à 53 ms (relevé toutes les 50 ms), cent identifiants distincts, cartes dans l'ordre du texte ; aller au 80e passage : 5 à 8 ms ; annoter une 101e fois : 624 à 628 ms jusqu'au fichier écrit.
- **Fin de fonction** (`./scripts/ci.sh --fonction`, 14 min 15 s) : Rust réussi (couverture des lignes 97,95 %), 5 285 tests de l'interface réussis, 810 parcours réussis (1 sauté), normaux puis en lecture ralentie.
