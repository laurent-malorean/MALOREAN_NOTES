# Plan de test : annoter le texte d'une note

Ce plan couvre chaque critère de `doc/specs/annotations.md` (sections 2.1 à 2.9 et 4 ; les sections 2.8 et 2.9 l'emportent sur 2.1 à 2.6) : le niveau de test, les données d'entrée et le résultat attendu. Il ne contient aucun code. Le format écrit dans le fichier est celui de `doc/format/note.md` (« Annotations »). Ce qui reste ouvert est en section 8 ; la section 9 relie chaque tâche du plan technique (`doc/changes/annotations/technical-plan.md`) à ses cas.

## Niveaux de test

Les niveaux suivent `doc/developpement/code.md` et `doc/developpement/ajouter-une-action.md` (« Où mettre les tests ») :

- **Domaine** : test unitaire des règles dans `crates/domain` (lecture du format, réécriture, identifiants, texte propre). Une règle métier n'existe qu'à cet endroit : les autres niveaux la vérifient seulement par ce qu'ils en montrent.
- **Cas d'usage** : `crates/application`, avec le faux stockage (écriture sous verrou, historique des versions, recherche, index du sens).
- **Adaptateur** : `crates/infrastructure/tests/adapters/` (index SQLite, migration).
- **Commande** : `crates/api/tests/ipc_commands/`, la commande appelée comme par l'écran (noms, arguments JSON, origine, erreurs) ; `crates/api/tests/ipc_menu.rs` pour le menu natif.
- **Écran sans navigateur** : `ui/src/**/*.test.ts` (logique pure, aucun `document`).
- **Écran navigateur** : `ui/src/**/*.browser.test.ts`, dans WebKit (éditeur, panneau, menu, clavier, réponses tardives avec faux retardé ou inversé, horloge simulée).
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

- **Qui s'annote** : écran navigateur. Entrée : une note ordinaire, une note de `type: kanban`, une note sans en-tête, avec une sélection. Attendu : « Annoter » est offert dans les trois cas. Les autres contenus sont dans la section 7, « Contenus qui ne s'annotent pas ».
- **Trois façons d'annoter** : écran navigateur, puis parcours. Entrée : sélection de « le devis de mars » dans la note modèle ; clic droit puis « Annoter » ; palette « Annoter la sélection » ; Cmd+Maj+M ; menu natif « Édition ». Attendu : dans les quatre cas, le passage est surligné (surlignage provisoire) et une carte d'annotation vide s'ouvre dans le panneau, le curseur dans son texte ; le fichier n'est pas écrit.
- **Entrée enregistre, Échap abandonne** : écran navigateur. Entrée : carte d'annotation vide ouverte, texte « Vérifier », Entrée ; puis la même chose avec Échap. Attendu : avec Entrée, la note modèle annotée avec ce texte ; avec Échap, la note est identique à la note modèle.
- **Un seul bloc** : écran navigateur. Entrée : sélection de la fin d'un paragraphe au début du suivant. Attendu : « Annoter » grisé dans le menu, bulle d'aide et pied du menu « Sélectionnez un passage dans un seul paragraphe » (texte du catalogue) ; palette : message d'information à l'exécution ; Cmd+Maj+M : le même message ; la note n'est pas modifiée.
- **Pas dans un bloc de code, pas de chevauchement** : écran navigateur. Entrée : sélection dans un bloc de code ; sélection qui touche un passage annoté. Attendu : mêmes comportements que ci-dessus avec leur raison.
- **Passage déjà annoté** : écran navigateur. Entrée : sélection exacte d'un passage annoté. Attendu : sa carte d'annotation s'ouvre, aucune nouvelle annotation.
- **Sans sélection** : écran navigateur. Entrée : curseur seul, clic droit ; palette ; Cmd+Maj+M. Attendu : le clic droit garde le menu du Mac ; la palette montre la commande grisée avec sa raison ; Cmd+Maj+M affiche un message d'information.

## 2. Critères de la section 2.2 (le panneau des annotations)

- **Toujours montré** : écran navigateur et parcours. Entrée : note ordinaire ouverte. Attendu : le panneau est à droite du texte, dans la colonne ; il n'a pas de bouton pour le cacher (aucun bouton de fermeture, aucune commande de palette pour le cacher).
- **À côté du plan** : écran navigateur. Entrée : Cmd+Maj+O avec le panneau montré. Attendu : le plan et le panneau sont tous deux visibles ; le panneau reste après la fermeture du plan.
- **Une carte d'annotation par annotation, dans l'ordre des passages** : écran navigateur. Entrée : note à trois annotations dont les définitions sont écrites dans l'ordre inverse. Attendu : trois cartes d'annotation dans l'ordre des passages du texte.
- **Contenu d'une carte d'annotation** : écran navigateur. Entrée : passage de 1 caractère, de 40 caractères, de 300 caractères. Attendu : la carte d'annotation cite le passage entre guillemets sur une seule ligne, coupé avec « … » quand il est long ; le texte de l'annotation est en dessous. La limite de coupure est une constante nommée, testée par ses deux côtés.
- **Panneau vide** : écran navigateur. Entrée : note sans annotation, après la réponse de lecture. Attendu : l'invite « Aucune annotation. Sélectionnez un passage, puis Annoter. » (texte du catalogue), aucune carte d'annotation. Avant la réponse : ni invite ni liste (section 7, « Réponses tardives »).
- **Clic sur une carte d'annotation, clic dans un passage, mise en évidence, clavier** : section 7, « Commande, panneau et mise en évidence ».
- **Suit l'onglet actif** : écran navigateur. Entrée : une colonne avec deux notes en onglets. Attendu : le panneau montre les cartes d'annotation de l'onglet actif et change avec lui, sans mélange.

## 3. Critères de la section 2.3 (modifier, supprimer)

- **Modifier** : écran navigateur, puis domaine. Entrée : clic dans le texte d'une carte d'annotation, nouveau texte, Entrée ; puis un clic ailleurs ; puis Échap. Attendu : Entrée et clic ailleurs enregistrent, Échap rend l'ancien texte. Au domaine, voir « Écriture ».
- **Retour à la ligne** : domaine et écran navigateur. Entrée : texte collé `ligne 1` retour `ligne 2` ; Maj+Entrée. Attendu : `ligne 1 ligne 2` sur une seule ligne dans le fichier ; Maj+Entrée ne fait rien de plus.
- **Supprimer** : écran navigateur, domaine et parcours. Entrée : bouton « Supprimer l'annotation » de la carte d'annotation. Attendu : le surlignage disparaît, le texte du passage reste, aucune confirmation ; le bouton a son nom et sa bulle d'aide (`ui/e2e/boutons-sans-nom.spec.ts`).
- **Passage effacé, passage modifié, frappe avant ou après** : écran navigateur et domaine, section 7, « Frappe autour et dans un passage ».
- **Même enregistrement que la frappe** : cas d'usage et écran navigateur, section 7, « Enregistrement et historique ».

## 4. Critères de la section 2.4 (recherche)

- **Une note trouvée par ses annotations** : cas d'usage (par mots et par le sens avec le faux moteur de sens). Données : section 7, « Recherche ».
- **« Dans une annotation »** : écran navigateur. Entrée : résultat issu d'une annotation seule. Attendu : l'étiquette « Dans une annotation » (catalogue), l'extrait de l'annotation avec le mot en évidence.
- **Texte propre** : domaine. Entrée : la note modèle annotée. Attendu : `Le client a refusé le devis de mars pour des raisons de budget.` sans `==`, sans renvoi, sans définition d'annotation.

## 5. Critères de la section 2.5 (dans le fichier)

- **Format** : domaine. Entrée : la note modèle, annoter « le devis de mars » avec « Vérifier si c'est le prix ou le délai. ». Attendu : la note modèle annotée, à l'identifiant près ; aucun autre fichier, aucune base n'est créée (faux stockage : une seule écriture, sur le fichier de la note).
- **Voyage avec la note** : cas d'usage. Voir « Renommer, copier, mettre à la corbeille, restaurer » (section 7).
- **Note sans annotation non réécrite** : cas d'usage. Voir « Note sans annotation » (section 7).
- **Annotation écrite à la main** : domaine. Entrée : la note modèle annotée, tapée dans un éditeur externe. Attendu : même carte d'annotation que si l'application l'avait écrite.

## 6. Critères de la section 2.6 (maquette) et de la section 4 (textes)

- **Disposition conforme à la maquette** : parcours de mise en page et vérification manuelle (section 10). Entrée : note à deux annotations, fenêtre de 1 100 × 700. Attendu : le texte à gauche avec les passages surlignés, le panneau à droite avec une carte d'annotation par annotation, le bouton de suppression à l'angle de chaque carte.
- **Textes dans les six catalogues** : écran sans navigateur et barrière. Entrée : les clés « Annoter », « Annoter la sélection » (palette et menu natif), « Supprimer l'annotation », « Annotations », l'invite du panneau, chaque raison de refus (dont l'emplacement et le balisage coupé), le message de Cmd+Maj+M, « Dans une annotation ». Attendu : présentes dans `locales/` en de, en, es, fr, it et pt-BR avec les mêmes paramètres (`scripts/controle-textes.mjs`), aucun texte en dur (`scripts/textes-en-dur.json` reste à zéro) ; `ui/e2e/languages-layout.spec.ts` sans texte coupé ni débordant.

## 7. Critères de la section 2.7 (cas limites) et des sections 2.8 et 2.9

### Lecture du format

- **Passage sans définition** : domaine. Entrée : `Texte ==abc==[^a-1111] fin`, aucune définition. Attendu : zéro annotation ; octets inchangés ; à l'écran, panneau vide.
- **Passage vide** : domaine. Entrée : `Texte ====[^a-1111] fin` et `[^a-1111]: x`. Attendu : zéro annotation.
- **Surlignage sans renvoi** : domaine et cas d'usage. Entrée : `Texte ==abc== fin`. Attendu : zéro annotation, aucune écriture.
- **Définition orpheline** : domaine. Entrée : `Texte` puis `[^a-9zzz]: reste`. Attendu : zéro annotation, octets inchangés.
- **Renvoi sans `==`** : domaine. Entrée : `Texte[^a-1111] fin` et `[^a-1111]: reste`. Attendu : zéro annotation ; le renvoi reste dans le texte ordinaire ; octets inchangés.
- **Vraie note de bas de page** : domaine. Entrée : `Texte[^1]`, `[^1]: source`, plus la note à trois annotations ; annoter un autre passage, modifier, supprimer. Attendu : les lignes `[^1]` sont identiques à l'octet après chaque geste ; `[^a]` et `[^abcd]` sont traités comme `[^1]`.
- **Identifiant mal formé** : domaine, un cas par entrée. Entrée : `==abc==[^a-12]`, `==abc==[^a-12345]`, `==abc==[^a-AB12]`, `==abc==[^b-1111]`, chacun avec sa définition. Attendu : zéro annotation.
- **Bloc de code** : domaine. Entrée : `==abc==[^a-1111]` dans un bloc entouré de trois accents graves ; de `~~~` ; indenté de 4 espaces après une ligne vide, hors liste ; dans du code en ligne. Attendu : zéro annotation ; contenu intact. Cas voisin : un bloc de code entre deux paragraphes annotés ne change ni l'ordre ni le nombre des cartes d'annotation.
- **Bloc indenté dans une liste** : domaine. Entrée : `- élément`, puis `    suite ==abc==[^a-1111] fin` (4 espaces), avec sa définition. Attendu : une annotation lue.
- **Code en ligne entouré en entier** : domaine. Entrée : ``==`x`==[^a-1111]`` et sa définition. Attendu : une annotation, passage `` `x` ``.
- **Passages côte à côte** : domaine. Entrée : `==a==[^a-1111]==b==[^a-2222]` et deux définitions. Attendu : deux annotations, dans cet ordre.
- **Retour à la ligne simple dans un paragraphe** : domaine et écran navigateur. Entrée : `Texte ==a` / `b==[^a-1111] fin` avec sa définition. Attendu : une annotation ; la carte d'annotation cite le passage sur une ligne ; le surlignage couvre les deux lignes ; octets inchangés.
- **Passage sur deux blocs** : domaine. Entrée : `==a`, ligne vide, `b==[^a-1111]` ; puis deux puces consécutives. Attendu : zéro annotation, octets inchangés.
- **Blocs ambigus** : domaine. Entrée : `- a ==b` puis `c==[^a-1111]` non indentée ; `> a ==b` puis `c==[^a-1111]` sans `>` ; en contraste `> a ==b` puis `> c==[^a-1111]`. Attendu : zéro annotation pour les deux premiers, une pour le dernier ; octets inchangés.
- **Deux définitions de même identifiant** : domaine. Entrée : `[^a-1111]: premier` puis `[^a-1111]: second`, un passage `a-1111`. Attendu : texte `premier` ; modifier ne change que la première ligne ; supprimer retire la première et laisse la seconde intacte.
- **Deux passages de même identifiant** : domaine et texte propre. Entrée : `==a==[^a-1111] et ==b==[^a-1111]`, une définition. Attendu : une seule annotation, sur `a` ; `b` garde ses `==` et son renvoi, y compris dans le texte propre ; supprimer l'annotation ne touche pas au second passage.
- **Passages qui s'enchevêtrent** : domaine. Entrée : `==a ==b==[^a-1111] c==[^a-2222]` avec ses deux définitions. Attendu : au plus une annotation lue, octets inchangés, aucune erreur. La lecture exacte est un point ouvert (section 8) : le cas est complété après la réponse.
- **Où est lue une définition** : domaine. Entrée : définition au milieu de la note, en colonne 1 ; puis indentée d'une espace ; dans une citation `> [^a-1111]: x` ; dans un bloc de code ; dans l'en-tête. Attendu : lue seulement dans le premier cas.
- **Définition sur plusieurs lignes** : domaine. Entrée : `[^a-1111]: début` puis `    suite`. Attendu : texte `début suite` ; modifier la réécrit sur une ligne ; supprimer retire les deux lignes ; reste intact.
- **Définition vide** : domaine et écran navigateur. Entrée : `[^a-1111]:` sans texte, avec son passage. Attendu : une annotation, carte d'annotation au texte vide ; valider sans changement n'écrit rien.
- **Ordre des cartes d'annotation** : domaine et écran navigateur. Entrée : note à trois annotations, définitions en ordre inverse. Attendu : ordre des passages.
- **Même texte deux fois** : domaine et écran navigateur. Entrée : « le devis » écrit dans deux paragraphes, sélection du second (positions), annoter. Attendu : seul le second est entouré de `==` ; la carte d'annotation cite « le devis » ; le clic sur elle défile jusqu'au second.
- **Passage dans un titre de niveau 2, une puce, une citation** : domaine. Entrée : `## Titre mot`, `- puce mot`, `> citation mot`, annoter « mot ». Attendu : `## Titre ==mot==[^a-…]`, `- puce ==mot==[^a-…]`, `> citation ==mot==[^a-…]` ; une carte d'annotation par cas.
- **Passage écrit à la main dans le titre `#`** : domaine et cas d'usage. Entrée : `# Titre ==mot==[^a-1111]` avec sa définition. Attendu : zéro annotation ; la ligne du titre reste telle qu'écrite ; le titre affiché, le nom de fichier et le renommage se comportent comme pour un titre ordinaire.
- **Note sans en-tête, avec en-tête** : domaine. Entrée : la note modèle annotée avec, puis sans, `---`, `tags: [x]`, `---` en tête. Attendu : même carte d'annotation ; lignes de l'en-tête intactes après annoter, modifier et supprimer ; `tags: [==a==[^a-1111]]` dans l'en-tête n'est pas lu.
- **En-tête non fermé** : domaine. Entrée : première ligne `---`, sans fermeture, puis une annotation valide. Attendu : annotation lue ; `---` reste du texte.
- **Fins de ligne CRLF** : domaine. Entrée : la note modèle annotée avec `\r\n`. Attendu : le passage et le texte de l'annotation ne contiennent aucun `\r`.
- **Définition sur la dernière ligne sans retour à la ligne** : domaine. Entrée : note qui se termine par `[^a-1111]: texte` sans fin de ligne. Attendu : texte lu `texte`.
- **Définitions déjà présentes** : domaine. Entrée : fin de note `[^1]: source` puis `[^a-1111]: texte` ; annoter un autre passage. Attendu : les deux définitions sont intactes, la nouvelle est ajoutée selon la disposition de « Écriture ».
- **Unicode** : domaine, puis écran navigateur. Entrée : passage `café ☕ 日本語 👩‍💻`, avec `é` en un caractère puis en `e` plus accent combinant, précédé d'un emoji sur la même ligne ; annotation du même genre. Attendu : passage et annotation lus tels quels ; sélection d'écran (UTF-16) et position du domaine (UTF-8) désignent le même texte ; surlignage exact.
- **Caractères de Markdown dans l'annotation** : domaine et cas d'usage. Entrée : `voir [[Autre note]], **gras**, #étiquette | a [b]`. Attendu : écrit et relu identique ; la carte d'annotation montre le texte tel quel, sans lien cliquable ; « Autre note » n'a pas de lien entrant depuis cette note (« Liens vers cette note »), `étiquette` n'est ni dans la liste des étiquettes ni dans le graphe.
- **Annotation très longue** : domaine et cas d'usage. Entrée : annotation de 500, puis de 5 000 caractères. Attendu : une seule ligne de définition, relue à l'identique ; la carte d'annotation montre tout le texte (le panneau défile).
- **Cent annotations** : domaine et écran navigateur. Entrée : note de cent annotations. Attendu : cent cartes d'annotation, ordre des passages, cent identifiants différents. Le temps d'ouverture est mesuré (section 10).

### Écriture

- **Annoter** : domaine. Entrée : note modèle, sélection « le devis de mars », texte « Vérifier ». Attendu : la note modèle annotée avec `[^a-xxxx]` tiré au hasard et `[^a-xxxx]: Vérifier` après la dernière ligne non vide, séparée par une ligne vide, la note se terminant par une fin de ligne ; comparaison à l'octet de tout le reste. Le générateur est injecté pour fixer l'identifiant.
- **Définitions collées** : domaine. Entrée : annoter deux fois de suite ; annoter une note qui se termine par `[^1]: source` ; annoter une note dont une définition d'annotation est au milieu. Attendu : les définitions d'annotation sont collées sans ligne vide entre elles ; une ligne vide sépare `[^1]: source` de la nouvelle ; la nouvelle définition va après la dernière ligne non vide, jamais à côté de celle du milieu.
- **Modifier** : domaine. Entrée : note à trois annotations, nouveau texte de la deuxième. Attendu : la différence avec l'original tient dans une seule ligne.
- **Supprimer** : domaine. Entrée : note à trois annotations, supprimer la deuxième ; puis supprimer la seule annotation de la note modèle annotée. Attendu : `Bravo` reste en place sans `==` ni renvoi, une définition en moins, les deux autres collées, tout le reste identique ; pour la seule annotation, la ligne vide de séparation disparaît aussi.
- **Annoter puis supprimer** : domaine. Entrée : la note modèle ; puis `texte` sans fin de ligne finale. Attendu : retour à la note modèle à l'octet ; pour `texte`, résultat `texte` plus une fin de ligne (la fin de ligne ajoutée reste) ; test de propriété : le texte hors fins de ligne est identique.
- **Fins de ligne CRLF** : domaine. Entrée : la note modèle annotée en `\r\n`, annoter ailleurs. Attendu : fichier écrit en `LF` ; le texte hors fins de ligne est identique.
- **Annotation vide** : domaine et écran navigateur. Entrée : Entrée sur une carte d'annotation vide ; texte `   ` ; texte `  Vérifier  ` ; carte d'annotation existante vidée puis Entrée. Attendu : abandon dans les deux premiers cas (rien d'écrit) ; `Vérifier` écrit sans espaces de bord ; dans le dernier cas, l'ancien texte est rendu.
- **Pas de retour à la ligne** : domaine et écran navigateur. Entrée : texte à deux lignes collé ; Maj+Entrée. Attendu : une seule ligne, une espace à la place du retour à la ligne ; Maj+Entrée sans effet.
- **Avant la validation** : écran navigateur et cas d'usage. Entrée : « Annoter », carte d'annotation ouverte, texte saisi ou non. Attendu : zéro écriture du faux stockage avant la validation, texte de la note identique ; clic ailleurs avec texte : écrit ; clic ailleurs sans texte : abandon ; changement d'onglet, fermeture de la colonne avec texte : écrit ; sortie de l'application : rien écrit.
- **Identifiant** : domaine. Entrée : 1 000 tirages ; puis un générateur qui renvoie d'abord un identifiant déjà écrit (annotation, orpheline, renvoi sans `==`), puis un neuf. Attendu : tous suivent `a-` plus 4 caractères de `a-z0-9` ; le neuf est retenu, jamais un doublon.
- **Identifiants nombreux** : domaine. Entrée : cent annotations ajoutées l'une après l'autre. Attendu : cent identifiants différents.
- **Note sans annotation** : cas d'usage et parcours. Entrée : ouvrir, défiler, sélectionner, « Annoter » refusé, fermer. Attendu : zéro écriture du faux stockage, même contenu, aucune version. Variante : note qui ne contient qu'une vraie note de bas de page.
- **Orpheline déjà présente** : cas d'usage et écran navigateur. Entrée : fichier avec `[^a-9zzz]: reste` seule, puis avec un passage dont la définition manque ; ouvrir, enregistrer sans changement, taper dans un autre paragraphe. Attendu : l'orpheline reste telle quelle ; zéro écriture sans frappe ; après la frappe ailleurs, seule la frappe est écrite.
- **Frappe ailleurs** : écran navigateur. Entrée : taper dans un autre paragraphe d'une note annotée. Attendu : les lignes `[^a-…]:` et les passages ne changent pas.
- **Plusieurs annotations** : domaine. Entrée : note à trois annotations, annoter, modifier et supprimer la première. Attendu : les deux autres sont intactes.

### Contenus qui ne s'annotent pas

- **Contenus refusés** : écran navigateur, un cas par contenu. Entrée : un cahier de recherche, une carte mentale, un canvas, une fiche du CRM, l'agenda 12 avec un événement, un reporting, avec du texte sélectionné ; clic droit ; palette. Attendu : aucun choix « Annoter » dans le menu, aucun panneau, commande de palette grisée avec sa raison.
- **Cmd+Maj+M dans un contenu refusé** : écran navigateur. Attendu : point ouvert (section 8) ; en attendant, aucune annotation n'est créée et le fichier est intact.
- **Texte du même motif** : domaine et écran navigateur. Entrée : `==abc==[^a-1111]` et sa définition dans chacun de ces contenus. Attendu : rien de surligné, rien de lu, fichier intact.
- **Type inconnu** : domaine. Entrée : `type: kanban` en en-tête. Attendu : note ordinaire, annotable.
- **Changement de type** : écran navigateur et parcours. Entrée : passer `type: note` à `type: carte-mentale` puis revenir. Attendu : panneau absent puis de retour avec ses cartes d'annotation ; fichier intact.

### Frappe autour et dans un passage

- **Taper dedans** : écran navigateur et domaine. Entrée : lettre `X` au milieu de « le devis de mars ». Attendu : `==le deXvis de mars==[^a-7k2q]`, définition intacte, carte d'annotation à jour.
- **Taper avant, taper après** : écran navigateur. Entrée : `X` juste avant, puis juste après le passage (positions limites, début et fin de ligne, début et fin de note). Attendu : `X` est hors des `==` ; après le renvoi pour la frappe après.
- **Retour arrière après le passage** : écran navigateur. Entrée : curseur juste après le passage, Retour arrière. Attendu : la dernière lettre du passage est effacée, le renvoi saute ; l'annotation reste. Passage d'une lettre : l'annotation est retirée.
- **Marques toujours masquées** : écran navigateur. Entrée : curseur au début, au milieu, à la fin du passage, sur sa ligne. Attendu : le texte affiché ne contient jamais `==`, renvoi ni définition ; flèches et Début/Fin sautent les marques.
- **Effacer une partie** : écran navigateur. Entrée : effacer tout le passage sauf 1 caractère. Attendu : annotation conservée, passage d'un caractère.
- **Effacer tout le passage** : écran navigateur et domaine. Entrée : effacer le dernier caractère ; puis sélectionner tout le passage et taper `Z`. Attendu : annotation et définition retirées dans la transaction de la frappe ; `Z` reste, sans surlignage ; un seul Cmd+Z rend tout.
- **Couper, copier** : écran navigateur. Entrée : Cmd+X puis Cmd+C sur un passage annoté ; coller. Attendu : presse-papiers en texte simple sans marque ; couper retire l'annotation ; coller ne crée jamais d'annotation.
- **Effacer un paragraphe** : écran navigateur. Entrée : paragraphe avec deux passages, supprimé. Attendu : deux annotations retirées.
- **Tout sélectionner, tout effacer** : écran navigateur. Entrée : note à trois annotations, Cmd+A, Suppr. Attendu : note vide, aucune définition.
- **Entrée dans un passage de paragraphe** : écran navigateur. Entrée : Entrée au milieu d'un passage de paragraphe. Attendu : l'annotation reste.
- **Entrée dans un passage de puce** : écran navigateur avec faux retardé. Entrée : Entrée au milieu d'un passage de puce ; écriture automatique avant la réponse de lecture. Attendu : après la réponse, annotation retirée avec sa définition, texte conservé ; le fichier écrit entre-temps (passage invalide, orpheline inerte) est ensuite corrigé ; Cmd+Z : un ou deux pas, jamais plus de deux, ne relance aucun retrait.
- **Collage ou découpe qui rend le passage invalide** : écran navigateur. Entrée : coller un texte qui contient `==` au milieu d'un passage ; couper un passage en deux blocs. Attendu : annotation retirée, texte collé conservé.
- **Collage d'une syntaxe venue d'ailleurs** : écran navigateur. Entrée : coller `==x==[^a-1111]` dans une note qui a déjà `a-1111`. Attendu : lu comme un fichier écrit à la main (le premier passage valide garde l'identifiant) ; rien n'est neutralisé.
- **Annuler** : écran navigateur. Entrée : Cmd+Z après « Annoter » ; après la suppression d'un passage par le bouton ; après l'effacement d'un passage. Attendu : un pas à chaque fois ; l'annotation revient avec son texte et son identifiant.
- **Déplacer un bloc** : écran navigateur (`ui/src/editor/blocks/`). Entrée : déplacer le bloc `Alpha` sous `Bravo`. Attendu : cartes d'annotation `Bravo`, `Alpha`, `Charlie` ; définitions intactes ; un bloc ajouté sous le dernier bloc visible ne s'insère jamais dans les définitions.
- **Annoter pendant l'écriture ailleurs** : écran navigateur. Entrée : « Annoter », texte saisi, clic et frappe dans un autre paragraphe ; puis la même chose avec une carte d'annotation vide. Attendu : annotation validée et frappe conservée ; carte vide : abandon et frappe conservée.
- **Deux colonnes** : écran navigateur et parcours. Entrée : même note dans deux colonnes ; annoter, modifier, supprimer dans la première. Attendu : la seconde suit après chaque geste.

### Sélection refusée

- **Menu, palette, raccourci** : écran navigateur. Entrée : chaque refus ci-dessous. Attendu : menu du clic droit : « Annoter » grisé, raison en bulle d'aide et au pied du menu ; palette : message d'information à l'exécution (commande grisée seulement pour contenu non annotable et sans sélection) ; Cmd+Maj+M : le même message d'information ; texte de la note intact.
- **Deux blocs** : paragraphe à paragraphe ; puce à puce. Attendu : refusé avec raison. Deux lignes d'un même paragraphe : permis.
- **Bloc de code** : sélection dans un bloc, puis dans du code en ligne. Attendu : refusé avec raison.
- **Chevauchement** : sélection qui recouvre la moitié d'un passage ; qui en contient un entier ; qui est à l'intérieur d'un passage sans en être exactement le texte. Attendu : refusé avec raison.
- **Exactement un passage** : sélection exacte, puis sélection exacte avec une espace de chaque côté. Attendu : carte d'annotation existante ouverte, aucun nouveau surlignage, note intacte.
- **Marques dans la sélection** : sélection qui contient `==` ; qui finit par `\`. Attendu : refusé avec raison.
- **Balisage coupé** : sélection qui commence dans un gras (puis un code en ligne, un lien, une image) et finit dehors, et l'inverse. Attendu : refusé. Sélection qui contient la construction entière avec ses marques : permise. Italique coupé : permis. Sélection à l'intérieur d'un gras ou du texte d'un lien : point ouvert (section 8).
- **Emplacements refusés** : sélection dans l'en-tête, une cellule de tableau, `[[Lien]]`, une adresse web, un commentaire HTML. Attendu : refusé avec raison.
- **Titre de la note** : sélection dans `# Titre`. Attendu : refusé ; dans `## Titre`, une puce, une citation, du gras, de l'italique : permis.
- **Espaces de bord** : sélection `" le devis "`. Attendu : permis ; le passage écrit exclut les espaces de bord (elles restent hors des `==`).

### Recherche

- **Mots, annotation seule** : cas d'usage. Entrée : note modèle annotée, requête « délai ». Attendu : un résultat, « Dans une annotation », extrait de l'annotation avec « délai » en évidence.
- **Mots, passage** : cas d'usage. Entrée : requête « devis de mars ». Attendu : un résultat, sans « Dans une annotation » ; extrait en texte propre.
- **Mot dans le contenu et dans une annotation** : cas d'usage. Entrée : « budget » écrit dans le texte et dans une annotation. Attendu : pas de « Dans une annotation », extrait du contenu ; l'ordre de la liste est le même que sans l'annotation.
- **Plusieurs mots** : cas d'usage. Entrée : « devis délai » (« délai » seulement dans l'annotation) ; « devis budget » (tous deux dans le contenu). Attendu : « Dans une annotation » avec extrait de l'annotation pour le premier ; pas de marque pour le second.
- **Marques invisibles** : cas d'usage. Entrée : requêtes `7k2q`, `a-7k2q`, `==`. Attendu : aucun résultat.
- **À cheval sur la fin du passage** : cas d'usage. Entrée : « mars pour des ». Attendu : un résultat.
- **Accents et casse** : cas d'usage. Entrée : « verifier », « VÉRIFIER ». Attendu : même résultat que pour un mot du contenu.
- **Sens** : cas d'usage avec le faux moteur de sens. Entrée : annotation « À reprendre avant lundi » ; question « urgent pour le début de semaine ». Attendu : la note est trouvée, « Dans une annotation ».
- **Modifier ou supprimer** : cas d'usage. Entrée : modifier « délai » en « budget », rechercher les deux mots ; supprimer, rechercher. Attendu : ancien mot sans résultat, nouveau mot trouvé ; après suppression, aucun. Une demande de mise à jour de l'index du sens est faite après chaque écriture.
- **Un résultat par note** : cas d'usage. Entrée : note de cent annotations dont dix contiennent le mot. Attendu : un résultat.
- **Aperçu de la fenêtre de recherche** : écran navigateur. Entrée : résultat « Dans une annotation », puis résultat du contenu. Attendu : annotation trouvée en tête de l'aperçu puis texte propre, pour le premier ; texte propre seul pour le second.
- **Texte propre** : domaine, puis écran navigateur. Entrée : note modèle annotée. Attendu : extrait, aperçu de la fenêtre de recherche et aperçu de la liste sans `==`, sans `[^a-7k2q]`, sans définition d'annotation.
- **Texte propre, ce qui reste** : domaine. Entrée : `Texte[^1]` et `[^1]: source` ; `==abc==` sans renvoi ; deuxième passage d'un identifiant en double. Attendu : syntaxe conservée dans les trois cas.
- **Montée de version de l'index de recherche** : adaptateur. Entrée : un index à la version actuelle, avec segments et vecteurs, ouvert par la nouvelle version. Attendu : migration sur place vers la version suivante ; segments et vecteurs conservés (aucun appel du modèle de sens pendant la migration) ; les clés des segments existants ne changent pas ; une note annotée à la main avant la mise à jour est reprise à sa prochaine écriture ou par « Reconstruire l'index » ; le contrat des deux index du sens vérifie le nouveau champ.

### Réponses tardives

- **Autre note** : écran navigateur, faux retardé. Entrée : demande pour A, ouverture de B, réponse de A. Attendu : panneau de B, réponse de A ignorée.
- **Réponses inversées** : écran navigateur. Entrée : A puis B demandées, B répond puis A. Attendu : panneau de B.
- **Plus ancienne que la frappe** : écran navigateur. Entrée : lecture demandée, frappe, réponse. Attendu : réponse ignorée ; la lecture demandée par la frappe est montrée.
- **Geste en retard** : écran navigateur. Entrée : « Annoter » validé, frappe avant la réponse ; puis sélection supprimée avant la réponse. Attendu : demande refaite une fois sur le texte courant et annotation écrite au bon endroit ; second cas : abandon sans message.
- **Avant la première lecture** : écran navigateur, faux retardé. Entrée : note ouverte, réponse pas encore arrivée ; puis réponse de A reçue après l'ouverture de B. Attendu : ni invite ni liste ; l'invite n'apparaît qu'après une réponse vide ; la réponse de A n'affiche rien sous B.
- **Autre onglet** : écran navigateur. Entrée : passage à un canvas, à un CRM, à un cahier de recherche, à une carte mentale avant la réponse. Attendu : pas de panneau, aucune erreur.
- **Colonne fermée** : écran navigateur. Entrée : fermeture avant la réponse. Attendu : aucune erreur, aucun message.
- **Enregistrement d'une carte d'annotation** : écran navigateur. Entrée : modification de carte d'annotation envoyée, changement de note, réponse tardive. Attendu : la nouvelle note n'est pas modifiée, aucun message d'erreur. Fait partie du contrat du composant du panneau (`ui/test-support/contract.ts`).
- **Carte d'annotation en modification supprimée ailleurs** : écran navigateur, deux colonnes. Attendu : la carte d'annotation en modification se ferme sans rien appliquer.
- **Note modifiée sur le disque** : cas d'usage et parcours. Entrée : changement externe pendant un texte non enregistré. Attendu : règles ordinaires (version, copie de conflit) ; annotations relues.

### Commande, panneau et mise en évidence

- **Commande de palette et menu natif** : écran navigateur et commande. Entrée : palette avec sélection permise ; menu natif « Édition ». Attendu : « Annoter la sélection » agit comme le menu ; le menu natif la liste avec Corriger, Reformuler, Résumer la sélection (`crates/api/tests/ipc_menu.rs`, `ui/src/state/app-menu.ts`) ; la liste des commandes (`ui/src/app/commands-catalog.browser.test.ts`) la contient.
- **Clic droit sans sélection** : écran navigateur. Entrée : clic droit curseur seul ; avec Alt. Attendu : menu du Mac, aucun choix « Annoter » ; avec sélection : menu unique avec les choix de l'aide à l'écriture et « Annoter », qui garde ses états (grisé tant que l'assistant ne répond pas, pied « Alt+clic droit »).
- **Clic sur une carte d'annotation** : écran navigateur. Entrée : note de cent annotations, clic sur la citation de la 80e ; clic sur son texte ; Entrée sur la carte. Attendu : le texte défile jusqu'au passage (début en haut si le passage est plus haut que la vue, sinon centré) ; la carte reste au repos pour la citation ; passe en modification pour le texte et pour Entrée.
- **Clic dans un passage** : écran navigateur. Entrée : clic dans le 80e passage. Attendu : sa carte d'annotation est mise en évidence et le panneau défile jusqu'à elle.
- **Clic dans un passage, panneau masqué** (10/12/2026) : écran navigateur (vrai clic) et essai de l'application réelle. Entrée : panneau masqué, clic dans un passage ; de nouveau là où est déjà le curseur ; curseur entré au clavier ; Ctrl+clic et Cmd+clic ; note qu'on ne fait que lire. Attendu : le panneau se montre sur la carte du passage, mise en évidence, et le réglage « montré » est gardé ; rien ne se montre au clavier, au Ctrl+clic, au Cmd+clic ni dans une note qu'on ne fait que lire.
- **Mise en évidence** : écran navigateur, horloge simulée. Entrée : curseur dans un passage ; carte d'annotation en modification ; clic sur une carte d'annotation. Attendu : carte en évidence tant que le curseur est dans son passage ou qu'elle est en modification ; passage en évidence 2,4 s (borne testée à 2,3 s et 2,5 s) ; avec « réduire les animations », aucun fondu.
- **Clavier** : écran navigateur et parcours. Entrée : Tab dans le texte ; Échap puis Tab ; flèches haut et bas ; Cmd+Maj+M dans un passage. Attendu : Tab indente ; Échap puis Tab atteint le panneau ; les flèches passent d'une carte d'annotation à l'autre ; Cmd+Maj+M ouvre la carte d'annotation du passage ; `scripts/controle-tabulation.sh` reste vert.
- **Largeur de la colonne** : écran navigateur, trois tailles de fenêtre. Entrée : colonne de 36 rem et de 35,9 rem ; fenêtre de 900 × 600, 1 100 × 700, 1 500 × 900 ; ouverture de la colonne Claude Code. Attendu : côte à côte (220 à 340 pt) à partir de 36 rem, sinon bande de 40 % au plus ; mesures notées ; ni carte d'annotation en modification ni défilement perdus au passage de l'un à l'autre.
- **Compteurs et plan** : écran navigateur. Entrée : `## Titre ==mot==[^a-1111]` avec sa définition. Attendu : plan et compteur de mots sans marques ni définition.

### Enregistrement et historique

- **Enregistrement automatique** : cas d'usage. Entrée : annoter, modifier, supprimer. Attendu : écriture de note sous verrou, atomique (`scripts/controle-ecritures-de-notes.sh` vert) ; aucun appel direct à l'écriture.
- **Version** : cas d'usage. Entrée : annoter, attendre le délai de 5 minutes simulé, ou quitter la note. Attendu : une version identique au texte de la note, définitions comprises ; pas de version si le texte est identique à la dernière.
- **Différences des versions** : cas d'usage et écran navigateur. Entrée : deux versions dont la seconde a une annotation. Attendu : les différences montrent `==`, renvoi et définition tels qu'écrits.
- **Rien de changé** : écran navigateur et cas d'usage. Entrée : Entrée sur une carte d'annotation sans changement, y compris à définition vide. Attendu : zéro écriture, zéro version.
- **Restaurer** : cas d'usage et parcours. Entrée : restaurer une version qui a des annotations, puis une qui n'en a pas. Attendu : panneau à jour ; texte d'avant gardé en version.
- **Annotation abandonnée** : écran navigateur et cas d'usage. Entrée : « Annoter », Échap. Attendu : texte identique à celui d'avant, zéro écriture, aucune version.
- **Changement venu de l'extérieur** : cas d'usage et parcours. Entrée : le faux stockage reçoit un texte avec une annotation ajoutée à la main. Attendu : carte d'annotation affichée sans fermer la note ; version du texte d'avant gardée.
- **Renommer, copier, mettre à la corbeille, restaurer** : cas d'usage. Entrée : note à trois annotations passée par chaque action ; puis renommage d'une note dont un titre `##` porte un passage annoté. Attendu : passages, renvois et définitions intacts ; seule la ligne du titre `#` change au renommage.
- **Impression, PDF, copie en texte mis en forme** : écran sans navigateur (retrait mécanique) et navigateur (trois lieux). Entrée : note modèle annotée imprimée, exportée en PDF, copiée en texte mis en forme ; export Markdown. Attendu : passage en texte ordinaire, sans `==`, renvoi, définition, surlignage ni panneau ; le Markdown est le fichier tel quel.

## 8. Points ouverts

Aucun point ouvert : les 11 points soulevés par le deuxième passage ont été tranchés le 07/12/2026 (recommandations retenues), voir `doc/specs/annotations.md`, § 2.10. **À faire par le développeur, tâche par tâche** : écrire les cas de ces règles avec leurs critères du § 2.7.

## 9. Tâches du plan technique et cas de test

Chaque tâche est désignée par son intitulé ; les cas sont ceux des sections 1 à 7.

- **Documentation : ontologie, format, design system** : aucun test ; le vocabulaire de ce plan est celui de l'ontologie.
- **Libérer les fichiers pleins** : aucun cas nouveau ; les tests existants restent verts.
- **Types de base et hasard partagé** : identifiant mal formé, identifiant, identifiants nombreux, type inconnu, contenus refusés (agenda 12, reporting).
- **Positions UTF-8 et UTF-16** : unicode, retour à la ligne simple dans un paragraphe, positions des sections « Notes de départ ».
- **Blocs et zones exclues de la lecture** : bloc de code, bloc indenté dans une liste, blocs ambigus, passage dans un titre, passage écrit à la main dans le titre `#`, où est lue une définition, note sans en-tête, avec en-tête, en-tête non fermé.
- **Lecture des passages dans un seul bloc** : passage sans définition, passage vide, surlignage sans renvoi, passages côte à côte, retour à la ligne simple, passage sur deux blocs, deux passages de même identifiant, passages qui s'enchevêtrent, code en ligne entouré en entier.
- **Lecture des définitions et assemblage** : définition orpheline, renvoi sans `==`, vraie note de bas de page, deux définitions de même identifiant, définition sur plusieurs lignes, définition vide, ordre des cartes d'annotation, CRLF, dernière ligne, définitions déjà présentes, caractères de Markdown, annotation très longue, cent annotations.
- **Cas partagés entre Rust et le faux de test** : tous les cas de « Lecture du format », rejoués par le faux des parcours.
- **Texte d'annotation et cible d'une sélection** : annotation vide, pas de retour à la ligne, espaces de bord, exactement un passage, deux blocs, bloc de code, chevauchement.
- **Refus de balisage et d'emplacement** : marques dans la sélection, balisage coupé, emplacements refusés, titre de la note.
- **Annoter** : annoter, définitions collées, annoter puis supprimer, CRLF, identifiant.
- **Modifier, supprimer, retrait d'une orpheline** : modifier, supprimer, plusieurs annotations, orpheline déjà présente, deux définitions de même identifiant, définition sur plusieurs lignes.
- **Texte propre et textes d'annotation** : texte propre, ce qui reste, marques invisibles.
- **Types échangés et conversions** : unicode, passage sur plusieurs lignes, emoji avant le passage.
- **Méthodes de Session, commandes et test de commande** : les cas des gestes au niveau commande (annoter, modifier, supprimer, refus avec leur raison).
- **Pont de l'interface** : mêmes cas, côté écran sans navigateur et navigateur ; réponses tardives.
- **Recherche par mots** : toute la section « Recherche » sauf le sens et la montée de version ; caractères de Markdown (liens).
- **Recherche par le sens : segments d'annotation** : sens, modifier ou supprimer, montée de version de l'index de recherche.
- **Liens et titre** : caractères de Markdown dans l'annotation, passage dans un titre de niveau 2, passage écrit à la main dans le titre `#`, renommer.
- **Affichage seul** : marques toujours masquées, avant la première lecture, retour à la ligne simple, lien de référence de l'aperçu en direct.
- **Positions de frappe** : taper dedans, avant, après, retour arrière après le passage, Suppr. avant le passage (point ouvert).
- **Suppressions et passage vidé** : effacer une partie, tout le passage, couper, paragraphe, tout sélectionner, annuler, déplacer un bloc.
- **Passage devenu invalide** : Entrée dans un passage de paragraphe et de puce, collage et découpe, plus ancienne que la frappe, un ou deux pas de Cmd+Z.
- **Presse-papiers** : copier, couper, collage d'une syntaxe venue d'ailleurs.
- **Gestes de l'éditeur** : avant la validation, annoter pendant l'écriture ailleurs, geste en retard, annotation abandonnée, clic sur une carte d'annotation (défilement), mise en évidence.
- **Compteurs, plan, impression** : compteurs et plan, impression, PDF, copie en texte mis en forme.
- **Jetons, icône et classe pour lecteurs d'écran** : états de la section 10, thèmes, non-régression du menu contextuel.
- **Composants partagés : bulle d'un choix grisé et palette grisée** : menu, palette, raccourci (raisons), clic droit sans sélection.
- **Composant « panneau des annotations »** : panneau vide, contenu d'une carte d'annotation, clavier (Échap puis Tab, flèches), mise en évidence, avant la première lecture.
- **Colonne en deux zones et liaison** : toujours montré, à côté du plan, suit l'onglet actif, largeur de la colonne, deux colonnes, réponses tardives (toutes), changement de type.
- **Cartes : modifier, supprimer, aller au passage** : modifier, supprimer, clic sur une carte d'annotation, clic dans un passage, clavier, carte en modification supprimée ailleurs.
- **Menu de la sélection, palette, raccourci** : trois façons d'annoter, commande de palette, menu natif « Édition », clic droit sans sélection, sélection refusée, contenus refusés.
- **Textes : revue des six langues** : textes dans les six catalogues, section 10 (langues).
- **Recherche : « Dans une annotation »** : « Dans une annotation », aperçu de la fenêtre de recherche, plusieurs mots.
- **Parcours Playwright** : trois façons d'annoter, deux colonnes, restauration, changement de type, validation par changement d'onglet, passage coupé par Entrée dans une puce, note sans annotation, lecture ralentie.
- **Essai de l'application réelle** : section 10, parcours de bout en bout.
- **Documentation de fin de fonction** : aucun test ; la section « Vérifié » de la spécification reprend les résultats de ce plan.

## 10. Vérifications manuelles

Chacune se joue sur le vrai moteur (`scripts/essai-application.sh`) ou, à défaut, dans l'application lancée, avec une note à trois annotations puis la note de cent annotations. Le résultat s'écrit avec sa mesure ; un chiffre estimé n'est pas accepté.

### Fenêtres

- **900 × 600, 1 100 × 700 et 1 500 × 900** : pour chacune, ouvrir la note modèle annotée, la note à trois annotations et la note de cent annotations. Mesurer et noter la largeur du panneau en points, la largeur restante du texte, la hauteur visible d'une carte d'annotation. Attendu : aucun texte tronqué, recouvert ni inatteignable (hors la coupure voulue « … » du passage cité) ; aucun défilement horizontal ; la barre de défilement du panneau est atteinte à la souris et au clavier.
- **Colonne étroite** : deux colonnes côte à côte dans 900 × 600 : le panneau en bande reste lisible dans chacune ; noter la largeur minimale utilisable mesurée et la hauteur de la bande (40 % au plus) ; passer de la bande au côte à côte en ouvrant la colonne Claude Code.

### Thèmes

- **Clair et sombre** : pour chaque thème, relever le contraste mesuré (rapport) du surlignage du passage avec le texte, du texte d'une carte d'annotation avec son fond, de la carte mise en évidence avec ses voisines, du bouton « Supprimer l'annotation » avec son fond. Aucune valeur de la palette des 10 couleurs n'est changée ; le bouton de suppression utilise un jeton de `ui/src/theme.css`.
- **Passage sur une sélection, sur un lien, sur du gras, sur une puce, dans un titre** : le surlignage reste lisible dans chaque cas, dans les deux thèmes.

### Langues

- **Six langues** (de, en, es, fr, it, pt-BR) : pour chacune, vérifier le menu « Annoter », le menu natif « Édition », la palette, le titre « Annotations », l'invite du panneau vide, les raisons de refus (le texte le plus long, en allemand, mesuré), le message de Cmd+Maj+M, « Dans une annotation » dans la recherche et son aperçu, le nom et la bulle d'aide de « Supprimer l'annotation ». Attendu : aucun texte tronqué, passé à la ligne dans un bouton, ni débordant (`ui/e2e/layout-overflow.ts` donne la mesure) ; aucun texte d'une autre langue à l'écran.
- **Texte de l'utilisateur** : passage et annotation en japonais, en arabe (écriture de droite à gauche) et en emoji : la carte d'annotation les montre sans coupure au milieu d'un caractère.

### Clavier

- **Tab seul** : sans souris, annoter un passage (sélection avec Maj plus flèches, Cmd+Maj+M), écrire, Entrée, sortir du texte par Échap puis Tab, passer d'une carte d'annotation à l'autre par les flèches, entrer dans sa modification par Entrée, atteindre le bouton de suppression, supprimer. Noter le nombre de touches pour aller du texte à la première carte et à la centième ; aucun élément du panneau ne doit être sauté (`scripts/controle-tabulation.sh`).
- **Focus visible** : sur chaque carte d'annotation, sur son texte en modification et sur son bouton de suppression, le contour de focus est visible dans les deux thèmes ; retour du focus dans le texte à la fermeture de la carte.
- **Échap** : annule la modification en cours, ne ferme rien d'autre, ne change pas le texte.

### États

- **Survol** : une carte d'annotation, le bouton de suppression, un passage surligné dans le texte.
- **Grisé** : « Annoter » avec une sélection sur deux blocs, dans un bloc de code, sur un chevauchement, dans le titre, dans un tableau ; palette grisée sans sélection et dans un contenu non annotable ; la bulle d'aide et le pied du menu donnent chaque raison (lue, mesurée en caractères, dans les six langues).
- **Erreur** : écriture de la note refusée (fichier en lecture seule sur le disque) ; l'erreur suit le comportement des autres écritures de note ; aucune carte d'annotation ne reste dans un état faux.
- **Vide** : note sans annotation (invite), carte d'annotation nouvellement ouverte et vide, panneau d'une note dont toutes les annotations viennent d'être supprimées.
- **Mise en évidence** : carte mise en évidence par un clic dans le texte ; passage mis en évidence par un clic sur une carte (durée mesurée, attendue 2,4 s) ; avec « Réduire les animations » du Mac activé : aucun fondu, mise en évidence toujours visible.

### Tailles

- **Annotation de 500 caractères** : écrire, enregistrer, relire. Noter la hauteur de la carte d'annotation mesurée dans chaque fenêtre ; vérifier que la carte reste atteinte au clavier, que le texte est lisible en entier (défilement du panneau) et que le fichier garde une seule ligne de définition.
- **Note de 100 annotations** : mesurer le temps d'ouverture de la note, le temps entre le clic sur une carte lointaine et le passage visible, le temps d'une frappe dans le texte (latence ressentie), le temps d'un geste « Annoter » sur la 101e. Les chiffres sont notés avec la machine au calme (`scripts/mesure-performance.sh --attendre-calme` pour la méthode) ; aucun seuil n'est imposé par ce plan.
- **Passage de 1 caractère** : annoter une lettre : le surlignage est visible, le clic sur la lettre ouvre la carte d'annotation, la carte cite « a » sans « … ».
- **Passage de plusieurs centaines de caractères** : annoter 300, puis 800 caractères d'un seul paragraphe ; la carte d'annotation coupe la citation avec « … » sur une ligne ; le surlignage couvre le passage sur plusieurs lignes d'écran sans masquer le texte ; le défilement jusqu'au passage montre son début.

### Parcours de bout en bout dans l'application réelle

- Créer une note, écrire trois paragraphes, annoter un passage de chacun, modifier la deuxième annotation, supprimer la première, fermer la note, la rouvrir, relire le fichier dans un éditeur externe : il contient `==…==[^a-…]` et les deux définitions, rien d'autre de changé.
- Ouvrir dans l'application un fichier écrit à la main avec `==…==[^a-…]` : les cartes d'annotation apparaissent sans réécriture du fichier (date de modification inchangée).
- Rechercher par mots, puis par le sens, un mot qui n'est que dans une annotation : la note est trouvée, « Dans une annotation ».
- Imprimer et copier en texte mis en forme une note annotée : le passage sort sans marques ni définitions.
