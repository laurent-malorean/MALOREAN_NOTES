# Plan de test : annoter le texte d'une note

Ce plan couvre chaque critère de `doc/specs/annotations.md` (sections 2.1 à 2.7 et 4) : le niveau de test, les données d'entrée et le résultat attendu. Il ne contient aucun code. Le format écrit dans le fichier est celui de `doc/format/note.md` (« Annotations »).

## Niveaux de test

Les niveaux suivent `doc/developpement/code.md` et `doc/developpement/ajouter-une-action.md` (« Où mettre les tests ») :

- **Domaine** : test unitaire des règles dans `crates/domain` (lecture du format, réécriture, identifiants, texte propre). Une règle métier n'existe qu'à cet endroit : les autres niveaux la vérifient seulement par ce qu'ils en montrent.
- **Cas d'usage** : `crates/application`, avec le faux stockage (écriture sous verrou, historique des versions, recherche, index du sens).
- **Commande** : `crates/api/tests/ipc_commands/`, la commande appelée comme par l'écran (noms, arguments JSON, origine, erreurs).
- **Écran sans navigateur** : `ui/src/**/*.test.ts` (logique pure, aucun `document`).
- **Écran navigateur** : `ui/src/**/*.browser.test.ts`, dans WebKit (éditeur, panneau, menu, clavier, réponses tardives avec faux retardé ou inversé).
- **Parcours** : `ui/e2e/` (Playwright, WebKit, partie Rust remplacée par un faux ; rejoué avec la lecture des notes ralentie).
- **Essai réel** : `scripts/essai-application.sh`, dans la vraie fenêtre, avant la fin de la fonction.

Un critère peut demander deux niveaux : la règle au domaine, son effet à l'écran.

## Notes de départ

- **Note modèle** : `# Courses`, une ligne vide, `Le client a refusé le devis de mars pour des raisons de budget.`, une fin de ligne.
- **Note modèle annotée** : la même, avec `==le devis de mars==[^a-7k2q]` dans la phrase, puis une ligne vide et `[^a-7k2q]: Vérifier si c'est le prix ou le délai.`
- **Note à trois annotations** : trois paragraphes (`Alpha`, `Bravo`, `Charlie`), un passage annoté chacun (`a-1111`, `a-2222`, `a-3333`).
- **Note de cent annotations** : cent paragraphes, un passage annoté chacun, identifiants tous différents (fabriquée par le test, jamais à la main).
- **Positions** : la sélection de l'écran est en unités UTF-16 et le domaine travaille sur du texte UTF-8 ; chaque test de réécriture au domaine reçoit des positions converties et au moins un cas avec un emoji avant le passage.

## 1. Critères de la section 2.1 (annoter un passage)

- **Qui s'annote** : niveau écran navigateur. Entrée : une note ordinaire, une note de `type: kanban`, une note sans en-tête, avec une sélection. Attendu : « Annoter » est offert dans les trois cas. Les quatre autres types sont vérifiés dans « Contenus qui ne s'annotent pas ».
- **Trois façons d'annoter** : niveau écran navigateur, puis parcours. Entrée : sélection de « le devis de mars » dans la note modèle ; clic droit puis « Annoter » ; palette « Annoter la sélection » ; Cmd+Maj+M. Attendu : dans les trois cas, le passage est surligné et une carte vide s'ouvre dans le panneau, le curseur dans son texte.
- **Entrée enregistre, Échap abandonne** : niveau écran navigateur. Entrée : carte vide ouverte, texte « Vérifier », Entrée ; puis la même chose avec Échap. Attendu : avec Entrée, la note modèle annotée du jeu de données avec ce texte ; avec Échap, la note est identique à la note modèle.
- **Un seul bloc** : niveau écran navigateur. Entrée : sélection de la fin d'un paragraphe au début du suivant. Attendu : « Annoter » grisé, bulle d'aide « Sélectionnez un passage dans un seul paragraphe » (texte du catalogue), la note n'est pas modifiée.
- **Pas dans un bloc de code, pas de chevauchement** : niveau écran navigateur. Entrée : sélection dans un bloc de code ; sélection qui touche un passage annoté. Attendu : « Annoter » grisé, avec la raison en bulle d'aide, la note n'est pas modifiée.
- **Passage déjà annoté** : niveau écran navigateur. Entrée : sélection exacte d'un passage annoté. Attendu : sa carte s'ouvre, aucune nouvelle annotation.
- **Sans sélection** : niveau écran navigateur. Entrée : curseur seul. Attendu : « Annoter » grisé ; Cmd+Maj+M sans effet.

## 2. Critères de la section 2.2 (le panneau des annotations)

- **Toujours montré** : niveau écran navigateur et parcours. Entrée : note ordinaire ouverte. Attendu : le panneau est à droite du texte, dans la colonne ; il n'a pas de bouton pour le cacher (aucun bouton de fermeture, aucune commande de palette pour le cacher).
- **À côté du plan** : niveau écran navigateur. Entrée : Cmd+Maj+O avec le panneau montré. Attendu : le plan et le panneau sont tous deux visibles ; le panneau reste après la fermeture du plan.
- **Une carte par annotation, dans l'ordre des passages** : niveau écran navigateur. Entrée : note à trois annotations dont les définitions sont écrites dans l'ordre inverse. Attendu : trois cartes dans l'ordre des passages du texte.
- **Contenu d'une carte** : niveau écran navigateur. Entrée : passage de 1 caractère, de 40 caractères, de 300 caractères. Attendu : la carte cite le passage entre guillemets sur une seule ligne, coupé avec « … » quand il est long ; le texte de l'annotation est en dessous. La limite de coupure est mesurée et notée.
- **Panneau vide** : niveau écran navigateur. Entrée : note sans annotation. Attendu : l'invite « Aucune annotation. Sélectionnez un passage, puis Annoter. » (texte du catalogue), aucune carte.
- **Clic sur une carte** : niveau écran navigateur. Entrée : note de cent annotations, clic sur la carte de la 80e. Attendu : le texte défile jusqu'au passage, qui est mis brièvement en évidence.
- **Clic dans un passage** : niveau écran navigateur. Entrée : clic dans le 80e passage. Attendu : sa carte est mise en évidence et le panneau défile jusqu'à elle.
- **Au clavier** : niveau écran navigateur et parcours. Entrée : Tab depuis le texte ; Entrée sur une carte ; Cmd+Maj+M dans un passage annoté. Attendu : chaque carte est atteinte par Tab (`scripts/controle-tabulation.sh` reste vert) ; Entrée ouvre la modification ; Cmd+Maj+M ouvre la carte du passage.
- **Suit l'onglet actif** : niveau écran navigateur. Entrée : une colonne avec deux notes en onglets. Attendu : le panneau montre les cartes de l'onglet actif et change avec lui, sans mélange.

## 3. Critères de la section 2.3 (modifier, supprimer)

- **Modifier** : niveau écran navigateur, puis domaine. Entrée : clic dans le texte d'une carte, nouveau texte, Entrée ; puis un clic ailleurs ; puis Échap. Attendu : Entrée et clic ailleurs enregistrent, Échap rend l'ancien texte. Au domaine, voir « Écriture ».
- **Retour à la ligne** : niveau domaine et écran navigateur. Entrée : texte collé `ligne 1` retour `ligne 2`. Attendu : `ligne 1 ligne 2` sur une seule ligne dans le fichier.
- **Supprimer** : niveau écran navigateur, domaine et parcours. Entrée : bouton « Supprimer l'annotation » de la carte. Attendu : le surlignage disparaît, le texte du passage reste, aucune confirmation ; le bouton a son nom et sa bulle d'aide (`ui/e2e/boutons-sans-nom.spec.ts`).
- **Passage effacé** : niveau écran navigateur et domaine. Entrée : effacement de tout le passage. Attendu : l'annotation est retirée aussitôt avec sa définition (détails dans « Frappe autour et dans un passage »).
- **Passage modifié, frappe avant ou après** : niveau écran navigateur. Voir « Frappe autour et dans un passage ».
- **Même enregistrement que la frappe** : niveau cas d'usage et écran navigateur. Voir « Enregistrement et historique ».

## 4. Critères de la section 2.4 (recherche)

- **Une note trouvée par ses annotations** : niveau cas d'usage (recherche par mots et par le sens avec le faux moteur de sens). Voir « Recherche » pour les données.
- **« Dans une annotation »** : niveau écran navigateur. Entrée : résultat issu d'une annotation seule. Attendu : l'étiquette « Dans une annotation » (catalogue), l'extrait de l'annotation avec le mot en évidence.
- **Texte propre** : niveau domaine. Entrée : la note modèle annotée. Attendu : `Le client a refusé le devis de mars pour des raisons de budget.` sans `==`, sans renvoi, sans définition.

## 5. Critères de la section 2.5 (dans le fichier)

- **Format** : niveau domaine. Entrée : la note modèle, annoter « le devis de mars » avec « Vérifier si c'est le prix ou le délai. ». Attendu : la note modèle annotée, à l'identifiant près ; aucun autre fichier, aucune base n'est créée (test du faux stockage : une seule écriture, sur le fichier de la note).
- **Voyage avec la note** : niveau cas d'usage. Voir « Renommer, copier, mettre à la corbeille, restaurer » dans « Enregistrement et historique ».
- **Note sans annotation non réécrite** : niveau cas d'usage. Voir « Note sans annotation » dans « Écriture ».
- **Annotation écrite à la main** : niveau domaine. Entrée : la note modèle annotée, tapée dans un éditeur externe. Attendu : même carte que si l'application l'avait écrite.

## 6. Critères de la section 2.6 (maquette) et de la section 4 (textes)

- **Disposition conforme à la maquette** : vérification manuelle (voir la fin du plan) et parcours de mise en page. Entrée : note à deux annotations, fenêtre de 1 100 × 700. Attendu : le texte à gauche avec les passages surlignés, le panneau à droite avec une carte par annotation, le bouton de suppression à l'angle de chaque carte.
- **Textes dans les six catalogues** : niveau écran sans navigateur et barrière. Entrée : les clés « Annoter », « Annoter la sélection », « Supprimer l'annotation », « Annotations », l'invite du panneau, chaque raison de « Annoter » grisé, « Dans une annotation ». Attendu : présentes dans `locales/` en de, en, es, fr, it et pt-BR avec les mêmes paramètres (`scripts/controle-textes.mjs`), aucun texte en dur (`scripts/textes-en-dur.json` reste à zéro) ; parcours de langues et de mise en page (`ui/e2e/languages-layout.spec.ts`) sans texte coupé ni débordant.

## 7. Critères de la section 2.7 (cas limites)

### Lecture du format

- **Passage sans définition** : niveau domaine. Entrée : `Texte ==abc==[^a-1111] fin`, aucune définition. Attendu : zéro annotation ; octets inchangés ; au niveau écran, panneau vide.
- **Passage vide** : niveau domaine. Entrée : `Texte ====[^a-1111] fin` et `[^a-1111]: x`. Attendu : zéro annotation.
- **Surlignage sans renvoi** : niveau domaine et cas d'usage. Entrée : `Texte ==abc== fin`. Attendu : zéro annotation, aucune écriture.
- **Définition orpheline** : niveau domaine. Entrée : `Texte` puis `[^a-9zzz]: reste`. Attendu : zéro annotation (le retrait de la ligne est traité dans les points à clarifier).
- **Vraie note de bas de page** : niveau domaine. Entrée : `Texte[^1]`, `[^1]: source`, plus la note à trois annotations ; annoter un autre passage, modifier, supprimer. Attendu : les lignes `[^1]` sont identiques à l'octet après chaque geste ; `[^a]` et `[^abcd]` sont traités comme `[^1]`.
- **Identifiant mal formé** : niveau domaine, un cas par entrée. Entrée : `==abc==[^a-12]`, `==abc==[^a-12345]`, `==abc==[^a-AB12]`, `==abc==[^b-1111]`, chacun avec sa définition `[^…]: x`. Attendu : zéro annotation, zéro carte.
- **Bloc de code** : niveau domaine. Entrée : `==abc==[^a-1111]` dans un bloc entouré de trois accents graves ; dans un bloc indenté de 4 espaces ; dans du code en ligne. Attendu : zéro annotation ; le contenu du bloc est intact. Cas voisin : un bloc de code entre deux paragraphes annotés ne change ni l'ordre ni le nombre des cartes.
- **Code en ligne entouré en entier** : niveau domaine. Entrée : ``==`x`==[^a-1111]`` et sa définition. Attendu : une annotation, passage `` `x` ``.
- **Passages côte à côte** : niveau domaine. Entrée : `==a==[^a-1111]==b==[^a-2222]` et deux définitions. Attendu : deux annotations, dans cet ordre.
- **Passage sur deux blocs** : niveau domaine. Entrée : `==a`, ligne vide, `b==[^a-1111]`, avec définition. Attendu : zéro annotation.
- **Ordre des cartes** : niveau domaine et écran navigateur. Entrée : note à trois annotations, définitions en ordre inverse. Attendu : ordre des passages.
- **Même texte deux fois** : niveau domaine et écran navigateur. Entrée : « le devis » écrit dans deux paragraphes, sélection du second (positions), annoter. Attendu : seul le second est entouré de `==` ; la carte cite « le devis » ; le clic sur la carte défile jusqu'au second.
- **Passage dans un titre, une puce, une citation** : niveau domaine. Entrée : `# Titre mot`, `- puce mot`, `> citation mot`, annoter « mot ». Attendu : `# Titre ==mot==[^a-…]`, `- puce ==mot==[^a-…]`, `> citation ==mot==[^a-…]` ; une carte par cas.
- **Note sans en-tête, avec en-tête** : niveau domaine. Entrée : la note modèle annotée avec, puis sans, `---`, `tags: [x]`, `---` en tête. Attendu : même carte ; lignes de l'en-tête intactes après annoter, modifier et supprimer ; `tags: [==a==[^a-1111]]` dans l'en-tête n'est pas lu.
- **En-tête non fermé** : niveau domaine. Entrée : première ligne `---`, sans fermeture, puis une annotation valide. Attendu : annotation lue ; `---` reste du texte.
- **Fins de ligne CRLF** : niveau domaine. Entrée : la note modèle annotée avec `\r\n`. Attendu : le passage et le texte de l'annotation ne contiennent aucun `\r`. L'écriture sur une note CRLF est traitée dans les points à clarifier.
- **Définition sur la dernière ligne sans retour à la ligne** : niveau domaine. Entrée : note qui se termine par `[^a-1111]: texte` sans fin de ligne. Attendu : texte lu `texte`.
- **Définitions déjà présentes** : niveau domaine. Entrée : fin de note `[^1]: source` puis `[^a-1111]: texte` ; annoter un autre passage. Attendu : les deux définitions sont intactes, la nouvelle est ajoutée sans toucher `[^1]` (disposition exacte : voir les points à clarifier).
- **Unicode** : niveau domaine, puis écran navigateur. Entrée : passage `café ☕ 日本語 👩‍💻`, avec `é` en un caractère puis en `e` plus accent combinant, précédé d'un emoji sur la même ligne ; annotation du même genre. Attendu : passage et annotation lus tels quels ; sélection d'écran (UTF-16) et position du domaine (UTF-8) désignent le même texte ; surlignage exact.
- **Caractères de Markdown dans l'annotation** : niveau domaine. Entrée : `voir [[Autre note]], **gras**, #étiquette | a [b]`. Attendu : écrit et relu identique ; la carte montre le texte tel quel (voir aussi les points à clarifier sur les liens).
- **Annotation très longue** : niveau domaine et cas d'usage. Entrée : annotation de 500, puis de 5 000 caractères. Attendu : une seule ligne de définition, relue à l'identique.
- **Cent annotations** : niveau domaine et écran navigateur. Entrée : note de cent annotations. Attendu : cent cartes, ordre des passages, cent identifiants différents. Le temps d'ouverture est mesuré (voir les vérifications manuelles).

### Écriture

- **Annoter** : niveau domaine. Entrée : note modèle, sélection « le devis de mars », texte « Vérifier ». Attendu : la note modèle annotée avec `[^a-xxxx]` tiré au hasard et `[^a-xxxx]: Vérifier` ; comparaison à l'octet de tout le reste. Le générateur est injecté pour fixer l'identifiant.
- **Modifier** : niveau domaine. Entrée : note à trois annotations, nouveau texte de la deuxième. Attendu : la différence avec l'original tient dans une seule ligne.
- **Supprimer** : niveau domaine. Entrée : note à trois annotations, supprimer la deuxième. Attendu : `Bravo` reste en place sans `==` ni renvoi, une définition en moins, tout le reste identique.
- **Annoter puis supprimer** : niveau domaine, sur la note modèle. Attendu : retour à la note modèle à l'octet. Le même cas sans fin de ligne finale est dans les points à clarifier.
- **Retour à la ligne dans l'annotation** : niveau domaine. Entrée : texte à deux lignes. Attendu : une seule ligne, une espace à la place du retour à la ligne.
- **Identifiant** : niveau domaine. Entrée : 1 000 tirages ; puis un générateur qui renvoie d'abord un identifiant déjà écrit (annotation, orpheline, renvoi sans `==`), puis un neuf. Attendu : tous suivent `a-` plus 4 caractères de `a-z0-9` ; le neuf est retenu, jamais un doublon.
- **Identifiants nombreux** : niveau domaine. Entrée : cent annotations ajoutées l'une après l'autre. Attendu : cent identifiants différents.
- **Note sans annotation** : niveau cas d'usage et parcours. Entrée : ouvrir, défiler, sélectionner, « Annoter » refusé, fermer. Attendu : zéro écriture du faux stockage, même contenu, aucune version dans l'historique. Variante : note qui ne contient qu'une vraie note de bas de page.
- **Frappe ailleurs** : niveau écran navigateur. Entrée : taper dans un autre paragraphe d'une note annotée. Attendu : les lignes `[^a-…]:` et les passages ne changent pas.
- **Plusieurs annotations** : niveau domaine. Entrée : note à trois annotations, annoter, modifier et supprimer la première. Attendu : les deux autres sont intactes.

### Contenus qui ne s'annotent pas

- **Quatre types** : niveau écran navigateur, un cas par type. Entrée : un cahier de recherche, une carte mentale, un canvas, une fiche du CRM, avec du texte sélectionné ; clic droit ; Cmd+Maj+M. Attendu : aucun choix « Annoter » dans le menu, aucun effet du raccourci, aucun panneau. La palette est traitée dans les points à clarifier.
- **Texte du même motif** : niveau domaine et écran navigateur. Entrée : `==abc==[^a-1111]` et sa définition dans chacun des quatre contenus. Attendu : rien de surligné, rien de lu, fichier intact.
- **Type inconnu** : niveau domaine. Entrée : `type: kanban` en en-tête. Attendu : note ordinaire, annotable.
- **Changement de type** : niveau écran navigateur et parcours. Entrée : passer `type: note` à `type: carte-mentale` puis revenir. Attendu : panneau absent puis de retour avec ses cartes ; fichier intact.

### Frappe autour et dans un passage

- **Taper dedans** : niveau écran navigateur et domaine. Entrée : lettre `X` au milieu de « le devis de mars ». Attendu : `==le deXvis de mars==[^a-7k2q]`, définition intacte, carte à jour.
- **Taper avant** : niveau écran navigateur. Entrée : `X` juste avant le passage. Attendu : `X` est hors des `==`.
- **Taper après** : niveau écran navigateur. Entrée : `X` juste après le passage. Attendu : `X` est après le renvoi. Les positions limites sont dans les points à clarifier.
- **Effacer une partie** : niveau écran navigateur. Entrée : effacer tout le passage sauf 1 caractère. Attendu : annotation conservée, passage d'un caractère.
- **Effacer tout le passage** : niveau écran navigateur et domaine. Entrée : effacer le dernier caractère ; puis sélectionner tout le passage et taper `Z`. Attendu : annotation et définition retirées aussitôt ; `Z` reste, sans surlignage.
- **Effacer un paragraphe** : niveau écran navigateur. Entrée : paragraphe avec deux passages, supprimé. Attendu : deux annotations retirées.
- **Tout sélectionner, tout effacer** : niveau écran navigateur. Entrée : note à trois annotations, Cmd+A, Suppr. Attendu : note vide, aucune définition.
- **Déplacer un bloc** : niveau écran navigateur (`ui/src/editor/blocks/`). Entrée : déplacer le bloc `Alpha` sous `Bravo`. Attendu : cartes `Bravo`, `Alpha`, `Charlie` ; définitions intactes.
- **Annoter pendant l'écriture ailleurs** : niveau écran navigateur. Entrée : « Annoter », puis frappe dans un autre paragraphe sans valider. Attendu : carte et frappe conservées.
- **Deux colonnes** : niveau écran navigateur et parcours. Entrée : même note dans deux colonnes ; annoter, modifier, supprimer dans la première. Attendu : la seconde suit après chaque geste.

### Sélection refusée

- **Deux blocs** : niveau écran navigateur. Entrée : paragraphe à paragraphe ; puce à puce. Attendu : « Annoter » grisé avec raison ; Cmd+Maj+M sans effet.
- **Bloc de code** : niveau écran navigateur. Entrée : sélection dans un bloc, puis dans du code en ligne. Attendu : grisé avec raison.
- **Chevauchement** : niveau écran navigateur. Entrée : sélection qui recouvre la moitié d'un passage ; qui en contient un entier ; qui est à l'intérieur d'un passage sans en être exactement le texte. Attendu : grisé avec raison.
- **Exactement un passage** : niveau écran navigateur. Entrée : sélection exacte. Attendu : carte existante ouverte, aucun nouveau surlignage, note intacte.
- **Pas de sélection** : déjà couvert par « Sans sélection » (section 2.1).

### Recherche

- **Mots, annotation seule** : niveau cas d'usage. Entrée : note modèle annotée, requête « délai ». Attendu : un résultat, « Dans une annotation », extrait de l'annotation avec « délai » en évidence.
- **Mots, passage** : niveau cas d'usage. Entrée : requête « devis de mars ». Attendu : un résultat, sans « Dans une annotation » ; extrait en texte propre.
- **Marques invisibles** : niveau cas d'usage. Entrée : requêtes `7k2q`, `a-7k2q`, `==` sur la note modèle annotée. Attendu : aucun résultat.
- **À cheval sur la fin du passage** : niveau cas d'usage. Entrée : requête « mars pour des ». Attendu : un résultat.
- **Accents et casse** : niveau cas d'usage. Entrée : « verifier », « VÉRIFIER ». Attendu : même résultat que pour un mot du contenu.
- **Sens** : niveau cas d'usage avec le faux moteur de sens. Entrée : annotation « À reprendre avant lundi » ; question « urgent pour le début de semaine » (le faux moteur la rapproche). Attendu : la note est trouvée, « Dans une annotation ».
- **Modifier ou supprimer** : niveau cas d'usage. Entrée : modifier « délai » en « budget », rechercher les deux mots ; supprimer, rechercher. Attendu : ancien mot sans résultat, nouveau mot trouvé ; après suppression, aucun. Index du sens : une demande de mise à jour est faite après chaque écriture (`worker.request()`).
- **Un résultat par note** : niveau cas d'usage. Entrée : note de cent annotations dont dix contiennent le mot. Attendu : un résultat.
- **Texte propre** : niveau domaine, puis écran navigateur. Entrée : note modèle annotée. Attendu : extrait, aperçu de la fenêtre de recherche et aperçu de la liste sans `==`, sans `[^a-7k2q]`, sans ligne de définition.

### Réponses tardives

- **Autre note** : niveau écran navigateur, faux retardé. Entrée : demande pour A, ouverture de B, réponse de A. Attendu : panneau de B, réponse de A ignorée.
- **Réponses inversées** : niveau écran navigateur. Entrée : A puis B demandées, B répond puis A. Attendu : panneau de B.
- **Autre onglet** : niveau écran navigateur. Entrée : passage à un canvas, à un CRM, à un cahier de recherche, à une carte mentale avant la réponse. Attendu : pas de panneau, aucune erreur.
- **Colonne fermée** : niveau écran navigateur. Entrée : fermeture avant la réponse. Attendu : aucune erreur, aucun message.
- **Enregistrement d'une carte** : niveau écran navigateur. Entrée : modification de carte envoyée, changement de note, réponse tardive. Attendu : la nouvelle note n'est pas modifiée, aucun message d'erreur. Ce critère fait partie du contrat des composants (`ui/test-support/contract.ts`) si le panneau devient un composant assemblé.

### Enregistrement et historique

- **Enregistrement automatique** : niveau cas d'usage. Entrée : annoter, modifier, supprimer. Attendu : écriture via l'écriture de note sous verrou, atomique (`scripts/controle-ecritures-de-notes.sh` vert) ; aucun appel direct à l'écriture.
- **Version** : niveau cas d'usage. Entrée : annoter, attendre le délai de 5 minutes simulé, ou quitter la note. Attendu : une version identique au texte de la note, définitions comprises ; pas de version si le texte est identique à la dernière.
- **Rien de changé** : niveau écran navigateur et cas d'usage. Entrée : Entrée sur une carte sans changement. Attendu : zéro écriture, zéro version.
- **Restaurer** : niveau cas d'usage et parcours. Entrée : restaurer une version qui a des annotations, puis une qui n'en a pas. Attendu : panneau à jour ; texte d'avant gardé en version.
- **Annotation abandonnée** : niveau écran navigateur et cas d'usage. Entrée : « Annoter », Échap. Attendu : texte identique à celui d'avant ; aucune version ; voir les points à clarifier sur l'état intermédiaire du fichier.
- **Changement venu de l'extérieur** : niveau cas d'usage et parcours. Entrée : le faux stockage reçoit un texte avec une annotation ajoutée à la main. Attendu : carte affichée sans fermer la note ; version du texte d'avant gardée.
- **Renommer, copier, mettre à la corbeille, restaurer** : niveau cas d'usage. Entrée : note à trois annotations passée par chaque action. Attendu : passages, renvois et définitions intacts dans la note résultante.

## 8. Points à clarifier

Ces questions viennent de la lecture de la spécification et du format. Aucune règle n'a été inventée : tant qu'elles ne sont pas tranchées, les critères concernés ne sont écrits que pour la partie claire.

- ⚠ À clarifier : un renvoi `[^a-xxxx]` sans `==` (texte `abc[^a-1111]`) qui a sa définition `[^a-1111]: x` est-il une annotation orpheline à retirer, alors qu'il y a un renvoi dans le texte ?
- ⚠ À clarifier : quand une annotation orpheline est-elle retirée : à l'ouverture de la note, au premier enregistrement de la note, ou seulement quand le passage est effacé en tapant ? Retirer à l'ouverture réécrit une note que l'utilisateur n'a pas touchée (conflit avec « une note sans annotation n'est jamais réécrite » et avec le principe « l'application n'écrit que ce que l'utilisateur tape »).
- ⚠ À clarifier : deux définitions `[^a-1111]:` différentes dans la même note : laquelle est lue, et que devient l'autre en cas de modification ou de suppression ?
- ⚠ À clarifier : deux passages `==x==[^a-1111]` et `==y==[^a-1111]` portent le même identifiant : une seule annotation (laquelle ?), deux cartes ou aucune ?
- ⚠ À clarifier : lecture de deux passages écrits à la main qui se chevauchent ou s'imbriquent (`==a ==b==[^a-1111] c==[^a-2222]`) : lesquels sont lus, ou aucun ?
- ⚠ À clarifier : un passage écrit sur deux lignes d'un même paragraphe (retour à la ligne simple, hors bloc) est-il valide, à la lecture et à la sélection ? Le format dit « ne contient pas de retour à la ligne de bloc », ce qui ne tranche pas la ligne simple, ni la citation (`> ` en tête de la 2e ligne) ni la puce à suite.
- ⚠ À clarifier : une définition `[^a-1111]:` placée au milieu de la note (pas en fin), dans un bloc de code, indentée ou dans une citation, est-elle lue ?
- ⚠ À clarifier : une définition écrite à la main sur plusieurs lignes (lignes de suite indentées, comme GitHub l'autorise) : seule la première ligne est-elle l'annotation ? Que deviennent les lignes de suite à la suppression et à la modification ?
- ⚠ À clarifier : disposition exacte des définitions écrites : ligne vide ou simple retour à la ligne entre deux définitions d'annotation ; ligne vide entre une vraie note de bas de page placée en fin de note et la première définition ajoutée ; endroit si la note finit par plusieurs lignes vides ; la dernière définition porte-t-elle une fin de ligne finale ?
- ⚠ À clarifier : annoter puis supprimer sur une note qui ne se termine pas par une fin de ligne : la note retrouve-t-elle exactement son absence de fin de ligne ? Et quand la dernière définition est retirée, la ligne vide de séparation l'est-elle aussi ?
- ⚠ À clarifier : fins de ligne CRLF : le format dit qu'une note modifiée par la frappe est enregistrée en `LF`, la spécification dit que tout le reste reste identique à l'octet près. Annoter une note CRLF écrit-il la définition en `CRLF` et conserve-t-il les `CRLF` existantes, ou convertit-il toute la note en `LF` ?
- ⚠ À clarifier : une annotation vide : Entrée sur une carte vide enregistre-t-elle une annotation vide, abandonne-t-elle (comme Échap), ou est-elle refusée ? Une annotation faite uniquement d'espaces compte-t-elle comme vide ? Les espaces de bord du texte de l'annotation sont-ils conservés ? Et une définition vide écrite à la main (`[^a-1111]:`) est-elle une annotation ?
- ⚠ À clarifier : entre « Annoter » et la validation de la carte, que contient le fichier : le passage et une définition vide sont-ils déjà écrits (donc enregistrables automatiquement, versions comprises) ou rien n'est écrit avant Entrée ? Que devient une carte vide quand on ferme la note, change d'onglet, quitte l'application ou clique ailleurs ?
- ⚠ À clarifier : comment taper un retour à la ligne dans une carte, puisque Entrée enregistre ? (Maj+Entrée ? aucun, seul le collage en contient ?)
- ⚠ À clarifier : limite de longueur d'une annotation, et affichage de son texte dans la carte quand il est long (la spécification ne coupe que le passage cité) : la carte montre-t-elle tout, ou coupe-t-elle ?
- ⚠ À clarifier : caractères du passage qui cassent la syntaxe Markdown : un passage qui contient `==` (`a==b`) ou qui finit par `\`, ou qui commence ou finit par une espace, est-il refusé, ajusté (espaces de bord exclus du passage), ou échappé ? Ce que fait « Annoter » quand la sélection coupe un balisage en ligne (`**gras**`, `` `code` ``, un lien `[[…]]`, `[texte](url)`, une image) est également à dire : refus, ou extension de la sélection ?
- ⚠ À clarifier : « Annoter » dans l'en-tête, dans une cellule de tableau, dans un lien `[[…]]` ou son texte, dans une URL, dans un commentaire `<!-- -->` : permis ou grisé ? La spécification ne cite que le bloc de code.
- ⚠ À clarifier : passage dans le titre `# …` : le titre de la note (liste, onglet, nom de fichier, liens `[[titre]]`) contient-il les `==` et le renvoi, ou le texte propre ?
- ⚠ À clarifier : la palette de commandes montre-t-elle « Annoter la sélection » grisée ou n'a-t-elle pas la commande dans un cahier de recherche, une carte mentale, un canvas ou un CRM ? (La spécification ne parle que de « ni raccourci ni choix de menu ».)
- ⚠ À clarifier : touche Entrée, collage multi-lignes ou découpe de bloc à l'intérieur d'un passage (Entrée au milieu du passage coupe le paragraphe en deux, donc le passage en deux blocs) : que devient l'annotation ? De même pour un collage qui contient `==`.
- ⚠ À clarifier : position exacte du curseur « juste avant » et « juste après » quand `==` et le renvoi sont masqués dans l'éditeur : caractère tapé au début du passage, à la fin du passage, entre le dernier caractère et le renvoi, juste après le renvoi ; effet de Retour arrière et de Suppr. juste après le passage (efface-t-il le renvoi d'un bloc, le dernier caractère du passage ?). Les `==` et le renvoi sont-ils visibles quand le curseur est dans le passage ?
- ⚠ À clarifier : annuler (Cmd+Z) : annuler « Annoter » retire-t-il le passage et la définition en un seul pas ? Annuler la suppression d'un passage entier rend-il l'annotation et son texte ? Annuler et rétablir changent-ils l'ordre ou l'identifiant ?
- ⚠ À clarifier : copier-coller d'un passage annoté (`==x==[^a-1111]` avec ou sans sa définition) dans la même note (identifiant en double), dans une autre note (définition absente) ou dans un contenu non annotable ; et couper-coller d'un passage annoté dans la même note.
- ⚠ À clarifier : le texte propre ne contient « ni renvois, ni définitions » : cela vise-t-il seulement les annotations (`a-xxxx`) ou aussi les vraies notes de bas de page `[^1]` et `[^1]: …` ? Un surlignage `==abc==` sans renvoi garde-t-il ses `==` dans le texte propre ?
- ⚠ À clarifier : une note qui contient le mot cherché dans son contenu ET dans une annotation : le résultat dit-il « Dans une annotation », et quel extrait montre-t-il ? Le mot dans une annotation est-il compté pour le classement comme un mot du contenu ?
- ⚠ À clarifier : un lien `[[Autre note]]` ou une étiquette `#étiquette` écrits dans une annotation comptent-ils dans « Liens vers cette note », dans la liste des étiquettes et dans le graphe des liens ? Le texte d'une carte est-il du Markdown rendu ou du texte brut ?
- ⚠ À clarifier : la note est modifiée à la frappe pendant que la carte est ouverte et que la liste des annotations est en cours de demande à Rust : la réponse, devenue plus ancienne que le texte, est-elle ignorée ou réappliquée ? Et la note ouverte dans deux colonnes : une carte en cours de modification dans l'une est-elle fermée quand l'autre supprime l'annotation ?
- ⚠ À clarifier : annoter dans une note modifiée sur le disque pendant que l'écran garde un texte non enregistré : le conflit suit-il les règles ordinaires des changements venus de l'extérieur ?

## 9. Vérifications manuelles

Chacune se joue sur le vrai moteur (`scripts/essai-application.sh`) ou, à défaut, dans l'application lancée, avec une note à trois annotations puis la note de cent annotations. Le résultat s'écrit avec sa mesure ; un chiffre estimé n'est pas accepté.

### Fenêtres

- **900 × 600, 1 100 × 700 et 1 500 × 900** : pour chacune, ouvrir la note modèle annotée, la note à trois annotations et la note de cent annotations. Mesurer et noter la largeur du panneau en points, la largeur restante du texte, la hauteur visible d'une carte. Attendu : aucun texte tronqué, recouvert ni inatteignable (hors la coupure voulue « … » du passage cité) ; aucun défilement horizontal ; la barre de défilement du panneau est atteinte à la souris et au clavier.
- **Colonne étroite** : deux colonnes côte à côte dans 900 × 600 : le panneau reste lisible dans chacune ; noter la largeur minimale utilisable mesurée.

### Thèmes

- **Clair et sombre** : pour chaque thème, relever le contraste mesuré (rapport) du surlignage du passage avec le texte, du texte d'une carte avec son fond, de la carte mise en évidence avec ses voisines, du bouton « Supprimer l'annotation » avec son fond. Le surlignage reste visible sans la palette des 10 couleurs modifiée (aucune valeur de palette n'est changée) ; le bouton de suppression utilise un jeton de `ui/src/theme.css`.
- **Passage sur une sélection, sur un lien, sur du gras, sur une puce, dans un titre** : le surlignage reste lisible dans chaque cas, dans les deux thèmes.

### Langues

- **Six langues** (de, en, es, fr, it, pt-BR) : pour chacune, changer la langue de l'interface et vérifier le menu « Annoter », la palette, le titre « Annotations », l'invite du panneau vide, les raisons de « Annoter » grisé (le texte le plus long, en allemand, mesuré), « Dans une annotation » dans la recherche, le nom et la bulle d'aide de « Supprimer l'annotation ». Attendu : aucun texte tronqué, passé à la ligne dans un bouton, ni débordant (`ui/e2e/layout-overflow.ts` donne la mesure) ; aucun texte d'une autre langue à l'écran.
- **Texte de l'utilisateur** : passage et annotation en japonais, en arabe (écriture de droite à gauche) et en emoji : la carte les montre sans coupure au milieu d'un caractère.

### Clavier

- **Tab seul** : sans souris, annoter un passage (sélection au clavier avec Maj plus flèches, Cmd+Maj+M), écrire, Entrée, atteindre chaque carte par Tab, entrer dans sa modification par Entrée, atteindre le bouton de suppression par Tab, supprimer. Noter le nombre de Tab pour aller du texte à la première carte et d'une carte à la suivante ; aucun élément du panneau ne doit être sauté (`scripts/controle-tabulation.sh`).
- **Focus visible** : sur chaque carte, sur son texte en modification et sur son bouton de suppression, le contour de focus est visible dans les deux thèmes ; retour du focus dans le texte à la fermeture de la carte.
- **Échap** : annule la modification en cours, ne ferme rien d'autre, ne change pas le texte.

### États

- **Survol** : une carte, le bouton de suppression, un passage surligné dans le texte.
- **Grisé** : « Annoter » avec une sélection sur deux blocs, dans un bloc de code, sur un chevauchement et sans sélection, avec la bulle d'aide donnant chaque raison (lue, mesurée en caractères, dans les six langues).
- **Erreur** : écriture de la note refusée (fichier en lecture seule sur le disque) ; l'erreur suit le comportement des autres écritures de note ; aucune carte ne reste dans un état faux.
- **Vide** : note sans annotation (invite), carte nouvellement ouverte et vide, panneau d'une note dont toutes les annotations viennent d'être supprimées.
- **Mise en évidence** : carte mise en évidence par un clic dans le texte ; passage mis en évidence par un clic sur une carte ; durée de la mise en évidence mesurée et notée.

### Tailles

- **Annotation de 500 caractères** : écrire, enregistrer, relire. Noter la hauteur de la carte mesurée dans chaque fenêtre ; vérifier que la carte reste atteinte au clavier, que le texte est lisible en entier (défilement du panneau) et que le fichier garde une seule ligne de définition.
- **Note de 100 annotations** : mesurer le temps d'ouverture de la note, le temps entre le clic sur une carte lointaine et le passage visible, le temps d'une frappe dans le texte (latence ressentie), le temps d'un geste « Annoter » sur la 101e. Les chiffres sont notés avec la machine au calme (`scripts/mesure-performance.sh --attendre-calme` pour la méthode) ; aucun seuil n'est imposé par ce plan.
- **Passage de 1 caractère** : annoter une lettre : le surlignage est visible, le clic sur la lettre ouvre la carte, la carte cite « a » sans « … ».
- **Passage de plusieurs centaines de caractères** : annoter 300, puis 800 caractères d'un seul paragraphe ; la carte coupe la citation avec « … » sur une ligne ; le surlignage couvre le passage sur plusieurs lignes d'écran sans masquer le texte ; le défilement jusqu'au passage montre son début.

### Parcours de bout en bout dans l'application réelle

- Créer une note, écrire trois paragraphes, annoter un passage de chacun, modifier la deuxième annotation, supprimer la première, fermer la note, la rouvrir, relire le fichier dans un éditeur externe : il contient `==…==[^a-…]` et les deux définitions, rien d'autre de changé.
- Ouvrir dans l'application un fichier écrit à la main avec `==…==[^a-…]` : les cartes apparaissent sans réécriture du fichier (date de modification inchangée).
- Rechercher par mots, puis par le sens, un mot qui n'est que dans une annotation : la note est trouvée, « Dans une annotation ».
