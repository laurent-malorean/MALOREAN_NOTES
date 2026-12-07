# Annoter le texte d'une note

Spécification fonctionnelle (07/12/2026), demandée par l'utilisateur : annoter des passages d'une note, comme les commentaires de Notion ou de Google Docs, mais sans discussion. **Validée par l'utilisateur le 07/12/2026** (y compris les points marqués « proposé »). Ce document se lit seul. Le format écrit dans le fichier est décrit dans `doc/format/note.md` (« Annotations »), seule référence sur ce point.

## 1. Besoin

Marquer des parties d'une note et y attacher une remarque courte, pour soi : « à vérifier », « source ? », « à reprendre ». Ce n'est pas une discussion : pas d'auteur, pas de date, pas de réponse, pas de résolution. Le fichier reste du Markdown lisible partout.

## 2. Comportement

### 2.1 Annoter un passage

- **Qui** : seules les **notes ordinaires** s'annotent. Un cahier de recherche (lecture seule), une carte mentale, un canvas et un CRM ne s'annotent pas : ils n'ont ni raccourci ni choix de menu pour annoter.
- **Comment** (proposé) : on sélectionne un passage dans le texte, puis « Annoter » (clic droit sur la sélection, palette de commandes « Annoter la sélection », ou **Cmd+Maj+M**, libre aujourd'hui). Le passage est aussitôt surligné et une carte d'annotation vide s'ouvre dans le panneau, le curseur dans son texte. Entrée enregistre, Échap abandonne : une annotation abandonnée vide ne laisse rien dans la note.
- **Un seul bloc** : la sélection doit tenir dans un seul bloc (un paragraphe, une puce, un titre…). Une sélection qui touche deux blocs est **refusée** : « Annoter » est grisé, et sa bulle d'aide dit pourquoi (« Sélectionnez un passage dans un seul paragraphe »). Rien n'est découpé.
- **Pas dans un bloc de code**, ni sur un passage qui en chevauche un autre : « Annoter » est grisé, avec la raison en bulle d'aide. Sélectionner exactement un passage déjà annoté ouvre son annotation au lieu d'en créer une.
- **Sans sélection** (curseur seul), « Annoter » est grisé.

### 2.2 Le panneau des annotations

- **Toujours montré** pour une note annotable, à droite du texte, dans la colonne de la note. Il n'a pas de bouton pour le cacher. Il se range à côté du plan de la note, qui reste un affichage à part (Cmd+Maj+O).
- **Une carte par annotation**, dans l'ordre où les passages apparaissent dans le texte. Chaque carte montre le passage cité (une ligne, coupé avec « … » s'il est long) et le texte de l'annotation.
- **Panneau vide** : une note sans annotation montre un court texte d'invite (« Aucune annotation. Sélectionnez un passage, puis Annoter. »).
- **Clic sur une carte** : le texte défile jusqu'au passage, qui est mis brièvement en évidence. **Clic dans un passage surligné** : la carte correspondante est mise en évidence dans le panneau, et le panneau défile jusqu'à elle.
- **Au clavier** : les cartes sont atteintes par Tab ; Entrée sur une carte la modifie ; Cmd+Maj+M dans un passage annoté ouvre son annotation.
- Le panneau suit l'onglet actif de la colonne, comme le plan.

### 2.3 Modifier, supprimer

- **Modifier** : un clic dans le texte d'une carte le rend modifiable ; Entrée ou un clic ailleurs enregistre, Échap annule. Un retour à la ligne tapé est écrit comme une espace (une annotation tient sur une ligne dans le fichier).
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

Chaque critère donne une entrée et le résultat attendu. Les exemples utilisent `a-1111`, `a-2222`… comme identifiants ; « intact » veut dire identique à l'octet près. Ce qui n'est pas encore tranché est écrit dans le plan de test (`doc/changes/annotations/plan-de-test.md`), pas ici.

#### Lecture du format

- **Passage sans définition.** Une note contient `Texte ==abc==[^a-1111] fin` et aucune ligne `[^a-1111]:` → le panneau est vide, le texte est intact, aucune définition n'est créée.
- **Passage vide.** `Texte ====[^a-1111] fin` avec sa définition → ce n'est pas une annotation : aucune carte, aucun surlignage.
- **Surlignage sans renvoi.** `Texte ==abc== fin` → texte ordinaire, aucune carte, intact ; la note n'est pas réécrite.
- **Définition orpheline.** Une note qui ne contient que du texte et la ligne `[^a-9zzz]: reste` → le panneau est vide ; la définition n'est pas une annotation.
- **Vraie note de bas de page.** `Texte[^1]` et `[^1]: source` → aucune carte ; annoter, modifier ou supprimer une autre annotation de la même note laisse ces deux lignes intactes. Un renvoi `[^a]` ou `[^abcd]` (sans le préfixe `a-` et ses 4 caractères) est lui aussi une vraie note de bas de page.
- **Identifiant mal formé.** `==abc==[^a-12]` (2 caractères), `==abc==[^a-12345]` (5), `==abc==[^a-AB12]` (majuscules), `==abc==[^b-1111]` (autre préfixe), chacun avec sa définition → aucune carte, aucun surlignage.
- **Bloc de code.** `==abc==[^a-1111]` dans un bloc de code (entouré de ```` ``` ```` ou indenté de 4 espaces) ou dans du code en ligne (`` `==abc==[^a-1111]` ``) → aucune carte, aucun surlignage ; le contenu du bloc de code n'est pas modifié.
- **Code en ligne entouré en entier.** ``==`x`==[^a-1111]`` avec sa définition → une annotation valide ; le passage est `` `x` ``.
- **Passages côte à côte.** `==a==[^a-1111]==b==[^a-2222]` avec leurs deux définitions → deux annotations, deux cartes, dans cet ordre.
- **Passage sur deux blocs.** Un `==` ouvert dans un paragraphe et fermé dans le suivant (`==a` / ligne vide / `b==[^a-1111]`) → aucune carte, texte intact.
- **Ordre des cartes.** Deux annotations dont les définitions sont écrites dans l'ordre inverse des passages → les cartes suivent l'ordre des passages dans le texte.
- **Même texte deux fois.** « le devis » écrit deux fois, seul le second est annoté → un seul surlignage, sur le second ; la carte cite « le devis » ; un clic sur elle défile jusqu'au second.
- **Passage dans un titre, une puce, une citation.** Annoter un mot dans chacun → la carte existe, le Markdown du bloc (`#`, `-`, `>`) reste intact.
- **Note sans en-tête, note avec en-tête.** Même passage, même définition → même carte. Dans une note à en-tête, les lignes de l'en-tête restent intactes ; un `==abc==[^a-1111]` écrit dans l'en-tête n'est pas lu.
- **En-tête non fermé.** Une première ligne `---` sans fermeture → tout le fichier est du contenu, un passage annoté dans le fichier est lu.
- **Fins de ligne CRLF.** Une note à fins de ligne `CRLF` avec une annotation → la carte montre le texte de l'annotation sans `\r` ; le passage ne contient pas de `\r`.
- **Définition sur la dernière ligne sans retour à la ligne.** La note se termine par `[^a-1111]: texte` sans fin de ligne → l'annotation est lue ; son texte est `texte`.
- **Définitions déjà présentes en fin de note.** Une note qui se termine déjà par `[^1]: source` puis `[^a-1111]: texte` → la carte est lue ; les deux définitions restent intactes quand on annote ailleurs.
- **Unicode.** Un passage `café ☕ 日本語 👩‍💻` (accents composés et décomposés, emoji, idéogrammes) précédé d'un emoji sur la même ligne, et une annotation faite de caractères du même genre → la carte cite le passage entier et le texte entier ; le surlignage couvre exactement le passage.
- **Caractères de Markdown dans l'annotation.** `[^a-1111]: voir [[Autre note]], **gras**, #étiquette | a [b]` → la carte montre ce texte tel quel ; il est écrit et relu sans changement.
- **Annotation très longue.** Une annotation de 500, puis de 5 000 caractères → écrite sur une seule ligne, relue à l'identique ; aucun caractère n'est coupé dans le fichier.
- **Cent annotations.** Une note de 100 annotations → 100 cartes, dans l'ordre des passages, tous les identifiants différents.

#### Écriture

- **Annoter.** Note `# Courses`, ligne vide, `Le client a refusé le devis de mars pour des raisons de budget.` ; sélection de « le devis de mars » et texte « Vérifier » → le fichier devient `…refusé ==le devis de mars==[^a-xxxx] pour…` et la définition `[^a-xxxx]: Vérifier` est écrite en fin de note, après une ligne vide ; tout le reste est intact.
- **Modifier.** Changer le texte d'une annotation → seule la ligne de sa définition change ; le passage, son renvoi et toutes les autres lignes sont intacts.
- **Supprimer.** Supprimer une annotation → `==` et le renvoi disparaissent, le texte du passage reste à sa place, la définition disparaît ; tout le reste est intact.
- **Annoter puis supprimer.** Pour une note qui se termine par une fin de ligne, annoter puis aussitôt supprimer → la note est intacte, comme avant le premier geste.
- **Retour à la ligne dans l'annotation.** Un texte de deux lignes collé dans une carte → écrit sur une seule ligne, avec une espace à la place du retour à la ligne.
- **Identifiant.** Chaque identifiant écrit est `a-` suivi de 4 caractères parmi `a-z` et `0-9` ; deux annotations ajoutées dans la même note n'ont jamais le même ; un identifiant tiré qui est déjà un renvoi de la note (annotation, orpheline ou renvoi sans `==`) est tiré à nouveau.
- **Identifiants nombreux.** Cent annotations ajoutées l'une après l'autre dans une note → cent identifiants différents, aucun ne reprend un renvoi déjà écrit.
- **Note sans annotation.** Ouvrir, lire, défiler, sélectionner, essayer « Annoter » sur une sélection refusée, ouvrir et fermer le panneau → le fichier n'est pas réécrit (même contenu, même date de modification) et aucune version n'est gardée.
- **Frappe ailleurs dans une note annotée.** Taper dans un autre paragraphe → les lignes `[^a-…]:` et les `==`/renvois des passages ne changent pas.
- **Plusieurs annotations.** Annoter, modifier et supprimer l'une de trois annotations → les deux autres (passage, renvoi, définition) sont intactes.

#### Contenus qui ne s'annotent pas

- **Quatre types.** Dans un cahier de recherche, une carte mentale, un canvas et un CRM : pas de choix « Annoter » dans le menu d'une sélection, Cmd+Maj+M ne fait rien, pas de panneau des annotations.
- **Texte du même motif.** Un `==abc==[^a-1111]` et sa définition dans l'un de ces contenus → rien n'est surligné, rien n'est lu, le fichier est intact.
- **Type inconnu.** Une note dont l'en-tête dit `type: kanban` reste une note ordinaire : elle s'annote.
- **Changement de type.** Passer `type: note` à `type: carte-mentale` dans l'en-tête → le panneau disparaît, le texte du fichier est intact ; revenir à `note` → le panneau et ses cartes reviennent.

#### Frappe autour et dans un passage

- **Taper dedans.** Une lettre tapée au milieu d'un passage → elle fait partie du passage, la carte cite le passage mis à jour, la définition ne change pas.
- **Taper avant.** Une lettre tapée juste avant le passage → elle est dans le texte, hors du passage.
- **Taper après.** Une lettre tapée juste après le passage → elle est dans le texte, hors du passage, après le renvoi.
- **Effacer une partie.** Effacer tout le passage sauf 1 caractère → l'annotation reste, avec ce caractère pour passage.
- **Effacer tout le passage.** Effacer le dernier caractère du passage, ou sélectionner tout le passage et taper un autre texte → l'annotation est retirée aussitôt avec sa définition ; le texte tapé reste, sans surlignage.
- **Effacer un paragraphe.** Supprimer le paragraphe entier qui contient deux passages → les deux annotations sont retirées.
- **Tout sélectionner, tout effacer.** Toutes les annotations sont retirées ; la note est vide, sans définition.
- **Déplacer un bloc.** Déplacer vers le bas un bloc qui contient un passage annoté → l'annotation le suit, la définition ne change pas, l'ordre des cartes suit le nouvel ordre des passages.
- **Annoter pendant l'écriture ailleurs.** Annoter, puis taper dans un autre paragraphe sans fermer la carte → la carte et le texte tapé sont tous deux conservés.
- **Deux colonnes.** La même note ouverte dans deux colonnes : annoter, modifier ou supprimer dans l'une → l'autre colonne montre aussitôt le surlignage et la carte à jour.

#### Sélection refusée

- **Deux blocs.** Une sélection qui va de la fin d'un paragraphe au début du suivant, ou d'une puce à la puce suivante → « Annoter » est grisé, avec la raison en bulle d'aide ; Cmd+Maj+M ne fait rien.
- **Bloc de code.** Une sélection dans un bloc de code ou dans du code en ligne → « Annoter » est grisé, avec la raison.
- **Chevauchement.** Une sélection qui recouvre une partie d'un passage annoté, ou qui contient un passage annoté en entier, ou qui est entièrement à l'intérieur d'un passage (sans en être exactement le texte) → « Annoter » est grisé, avec la raison.
- **Exactement un passage.** La sélection d'un passage annoté, exactement (même début, même fin) → « Annoter » ouvre la carte de cette annotation ; aucun nouveau surlignage n'est créé.
- **Pas de sélection.** Un curseur seul → « Annoter » est grisé.

#### Recherche

- **Mots, annotation seule.** La requête « délai » trouve une note dont seule une annotation contient « délai » → un résultat, marqué « Dans une annotation », avec un extrait de l'annotation, mot trouvé en évidence.
- **Mots, passage.** La requête « devis de mars » trouve la note par son texte → un résultat sans « Dans une annotation » ; l'extrait ne contient ni `==`, ni renvoi, ni définition.
- **Marques invisibles.** Les requêtes `7k2q`, `a-7k2q` et `==` ne trouvent pas la note à cause de ses marques.
- **À cheval sur la fin du passage.** La requête « mars pour des » trouve la note (le texte propre est continu, sans `==` ni renvoi entre « mars » et « pour »).
- **Accents et casse.** La requête « verifier » trouve une annotation « Vérifier », comme elle trouverait le même mot dans le contenu.
- **Sens.** Une question proche du sens d'une annotation (sans en partager les mots) trouve la note, résultat « Dans une annotation ».
- **Modifier ou supprimer.** Après modification d'une annotation, l'ancien texte ne trouve plus la note par la recherche par mots et le nouveau la trouve ; après suppression, aucun des deux (recherche par le sens comprise, une fois l'index à jour).
- **Un résultat par note.** Une note de 100 annotations qui contient le mot cherché dans 10 d'entre elles → un seul résultat pour la note.
- **Texte propre.** L'extrait, l'aperçu de la fenêtre de recherche et l'aperçu de la liste des notes d'une note annotée montrent le passage comme du texte ordinaire : ni `==`, ni `[^a-…]`, ni ligne de définition.

#### Réponses tardives

- **Autre note.** Le panneau demande les annotations de la note A, l'utilisateur ouvre la note B avant la réponse → quand la réponse de A arrive, le panneau montre B et ignore la réponse.
- **Réponses inversées.** A demandée, puis B demandée ; B répond, puis A → le panneau montre B.
- **Autre onglet.** L'utilisateur passe, avant la réponse, à un onglet qui n'est pas une note annotable (canvas, CRM, cahier de recherche, carte mentale) → le panneau n'apparaît pas et la réponse est ignorée sans erreur.
- **Colonne fermée.** La colonne est fermée avant la réponse → aucune erreur, aucun message.
- **Enregistrement d'une carte.** Une modification de carte est envoyée, l'utilisateur change de note avant la réponse → la réponse ne modifie pas la nouvelle note ; aucun message d'erreur.

#### Enregistrement et historique

- **Enregistrement automatique.** Annoter, modifier et supprimer s'enregistrent par l'enregistrement automatique de la note, sans geste de plus ; l'écriture est atomique (fichier temporaire à nom unique, puis renommage).
- **Version.** Une version gardée après des annotations est une copie exacte du texte de la note, définitions comprises ; elle suit les règles ordinaires (5 minutes après la première frappe, ou en quittant la note).
- **Rien de changé.** Valider une carte sans avoir changé son texte → aucune écriture, aucune version.
- **Restaurer.** Restaurer une version qui contient des annotations → le panneau montre ces annotations ; restaurer une version qui n'en contient pas → le panneau est vide ; le texte d'avant la restauration est gardé comme version.
- **Annotation abandonnée.** Annoter, ne rien écrire, Échap → le texte de la note est identique à celui d'avant « Annoter » et aucune version n'est gardée à cause de ce geste.
- **Changement venu de l'extérieur.** Un éditeur externe ajoute à la main `==abc==[^a-1111]` et sa définition → le panneau montre la carte sans fermer la note ; une version du texte précédent est gardée comme pour tout changement extérieur.
- **Renommer, copier, mettre à la corbeille, restaurer.** L'annotation suit la note : passage, renvoi et définition sont intacts dans la note renommée, dans sa copie et dans la note restaurée.

### 2.8 Règles tranchées sur les cas limites (07/12/2026)

Réponses de l'utilisateur aux questions soulevées par le plan de test (recommandations acceptées). Elles complètent la section 2.7 ; en cas de désaccord, cette section l'emporte.

#### Lecture du format

- **Définition sans passage** (orpheline), y compris quand un renvoi `[^a-xxxx]` existe dans le texte sans `==` : ce n'est pas une annotation. Le renvoi reste du texte ordinaire.
- **Deux définitions de même identifiant** : la première est lue, la seconde est ignorée et laissée telle quelle.
- **Deux passages de même identifiant** : le premier est l'annotation, le second reste du texte ordinaire.
- **Passages écrits à la main qui se chevauchent ou s'imbriquent** : le premier valide dans le texte est lu ; les autres sont ignorés ; le texte reste intact.
- **Un passage tient dans un seul bloc** (paragraphe, puce, titre…), comme décidé : un retour à la ligne simple à l'intérieur d'un même paragraphe est permis. Un passage qui traverse deux blocs n'est pas lu, et une sélection qui sort du bloc est refusée.
- **Où est lue une définition** : n'importe où dans la note, si elle commence en colonne 1, hors bloc de code et hors citation. Les nouvelles définitions sont écrites en fin de note.
- **Définition sur plusieurs lignes écrite à la main** : ses lignes de suite indentées font partie de l'annotation (comme GitHub). La carte montre le texte sur une ligne, les lignes jointes par des espaces ; une modification la réécrit sur une seule ligne ; une suppression retire toutes ses lignes.
- **Définition vide écrite à la main** (`[^a-xxxx]:` sans texte) : lue comme une annotation vide.

#### Écriture

- **Disposition** : les définitions d'annotation sont collées (un simple retour à la ligne entre elles). Une ligne vide les sépare du reste de la note, y compris d'une vraie note de bas de page placée en fin de note. Elles sont ajoutées après la dernière ligne non vide, et la note se termine par une fin de ligne.
- **Annoter puis supprimer** sur une note sans fin de ligne finale : la règle « retour exact » est impossible à tenir (`texte` et `texte` suivi d'une fin de ligne donnent le même résultat après « Annoter »). La note garde la fin de ligne finale ajoutée par l'annotation. Pour une note qui avait déjà une fin de ligne finale, le retour est exact.
- **Fins de ligne `CRLF`** : le fichier est écrit en `LF`, comme pour toute frappe. « À l'octet près » vaut pour le texte hors fins de ligne.
- **Annotation orpheline** : elle est retirée **au moment de la frappe qui efface le passage**. Elle n'est jamais retirée à l'ouverture ni à l'enregistrement : une orpheline déjà présente dans le fichier est laissée telle quelle, sans réécriture de la note.

#### Écrire l'annotation

- **Annotation vide** : Entrée sur une carte vide abandonne, comme Échap. Un texte fait seulement d'espaces est vide. Les espaces de bord sont retirés.
- **Avant la validation**, rien n'est écrit dans le fichier : l'annotation en attente n'est qu'un surlignage provisoire. Cliquer ailleurs ou changer d'onglet valide si le texte n'est pas vide, abandonne sinon.
- **Pas de retour à la ligne** dans une carte : Entrée enregistre et Maj+Entrée ne fait rien de plus ; un texte collé voit ses retours à la ligne remplacés par des espaces.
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

- **Texte propre** : il retire seulement les marques et les définitions des annotations. Les vraies notes de bas de page `[^1]` restent comme aujourd'hui, et un `==abc==` sans renvoi garde ses `==`.
- **Résultat de recherche** : « Dans une annotation » n'apparaît que si le mot cherché n'est que dans une annotation ; sinon l'extrait vient du contenu. Au classement, un mot d'annotation compte comme un mot du contenu.

#### Réponses tardives et conflits

- **Réponse de Rust en retard** : ignorée si elle est plus ancienne que le texte tapé depuis. Une carte en modification se ferme si son annotation est supprimée (dans l'autre colonne, par exemple).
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

#### Panneau

- **Clic sur une carte d'annotation** : sur la citation ou le bord, le texte défile jusqu'au passage ; sur le texte de l'annotation, il défile **et** passe en modification. Entrée sur une carte fait la modification et le défilement.
- **Au clavier** : Tab indente dans le texte, donc pour atteindre le panneau on fait Échap puis Tab ; les flèches haut et bas se déplacent d'une carte à l'autre.
- **Mise en évidence** : la carte reste en évidence tant que le curseur est dans son passage ou qu'elle est en modification ; le passage l'est 2,4 s après un clic sur la carte. Avec « réduire les animations », sans fondu.
- **Avant la première lecture**, le panneau ne montre ni invite ni liste ; l'invite « Aucune annotation » n'apparaît qu'après la réponse de lecture.
- **Largeurs** (à partir du plan d'interface) : panneau de 220 à 340 pt à droite du texte dans une colonne d'au moins 36 rem ; en dessous, bande sous le texte de 40 % de la hauteur au plus. Jetons de surlignage et icône « annoter » comme proposés dans le plan d'interface.

#### Recherche

- **Plusieurs mots** : « Dans une annotation » n'apparaît que si tous les mots cherchés ne sont pas dans le texte propre ; l'extrait vient alors de l'annotation.
- **Aperçu de la fenêtre de recherche** : pour un résultat « Dans une annotation », l'aperçu montre l'annotation trouvée en tête.

## 3. Hors périmètre de la première version

- **Claude et le serveur MCP** : aucun outil pour lire, ajouter, modifier ou supprimer une annotation (à reprendre si le coût s'avère faible). Les outils existants voient le texte brut de la note, marques comprises.
- Annoter plusieurs blocs, des annotations qui se chevauchent, des réponses, des auteurs, des dates, des couleurs, « résoudre » une annotation, annoter un cahier de recherche, une carte mentale, un canvas ou un CRM.

## 4. Textes

Les textes de l'interface (« Annoter », « Annoter la sélection », « Supprimer l'annotation », « Annotations », l'invite du panneau, les raisons de « Annoter » grisé, « Dans une annotation ») sont à écrire dans les six catalogues (`locales/`), jamais en dur.

## 5. Vérifié

À écrire avec le plan de test.
