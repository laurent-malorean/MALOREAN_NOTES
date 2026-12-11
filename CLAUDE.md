# MALOREAN Notes

Application Mac de notes, toutes en Markdown. Rust + Tauri 2 + CodeMirror 6.

@CLAUDE.local.md

## Documents de référence

- `doc/produit.md` : vision, principes, périmètre.
- `doc/developpement/architecture.md` (+ `architecture.svg`) : couches, organisation du projet, parcours d'une action.
- `doc/developpement/code.md` : règles de qualité et leurs contrôles.
- `doc/developpement/ajouter-une-action.md` : ajouter une action de bout en bout (chaîne d'une action réelle, « Renommer… », jusqu'à l'outil MCP), nombres écrits en dur, fichiers au plafond, où mettre les tests.
- `doc/developpement/design-system.md` : le design system de l'interface (variables du thème, composants, dispositions d'écran) ; une nouvelle fonction réutilise ses composants (fiche 0164).
- `doc/ontology.md` : vocabulaire, à employer partout.
- `doc/developpement/travail-en-branches.md` : une branche et un dossier de travail (`worktrees/<fonction>`) par fonction ; nommage, création, fusion, nettoyage.
- `doc/developpement/derive.md` : la dérive du projet (fiche 0168) : `scripts/mesure-derive.sh` mesure lignes, fichiers, outils MCP, commandes et exceptions ; avertissement (jamais un refus) au-delà de +15 % de `derive-reference.json`, en fin de fonction et dans le résumé de la mutation de nuit ; la référence ne change que sur demande.
- `doc/developpement/demarrer-depuis-zero.md` : cloner, installer les outils, compiler et contrôler depuis un clone neuf ; prérequis nécessaires et facultatifs.
- `doc/decisions/` : fiches des décisions d'architecture.
- `doc/specs/` : spécifications fonctionnelles validées, une par fonction.
- `doc/format/` : formats de fichier, un par type de contenu (note, cahier de recherche, carte mentale, canvas, CRM) et l'espace de travail ; seule description du format, les specs y renvoient.
- `doc/mcp/` : les outils du serveur MCP pour les IA, la liste puis une page par partie ; à tenir à jour avec chaque outil ajouté ou changé.
- `doc/README.md` : sommaire de la documentation.

## Méthode

- **Ontologie d'abord** : un nouveau mot s'ajoute à `doc/ontology.md` avant d'apparaître dans le code.
- **Vocabulaire unique** : un seul mot par notion, partout (écrans, documents, code, tests) ; pas de synonymes ; le mot vient de `doc/ontology.md`.
- **TDD** : écrire le test qui échoue, puis le code minimal qui le fait passer, puis nettoyer. Pas de code de production sans test qui l'exige.
- **Aucun texte en dur** dans l'interface : tout texte vu de l'utilisateur vient du catalogue `locales/` par `t("clé")` (`doc/decisions/0110`, `doc/developpement/code.md`) ; le contrôle de la CI refuse un texte en dur de plus.
- Documentation à jour dans le même commit que l'évolution.

## Organisation du travail

- `todo.md` ne liste que ce qui est à produire (fonctions, bugs, code de qualité) ; les règles de développement vont dans `CLAUDE.md` et `doc/developpement/code.md` ; l'ordre des prochaines tâches est dans `CLAUDE.local.md`.
- **Bugs d'abord** : la section « Bugs » de `todo.md` passe avant toute nouvelle fonction.
- **Sans `todo.md` ni `CLAUDE.local.md`** (suivi et réglages personnels, ignorés par Git : absents d'un clone neuf) : travailler d'après la consigne reçue ; il n'y a ni case à cocher, ni section « Bugs », ni ordre des prochaines tâches à consulter.
- **Une fonction = une branche et un dossier de travail** (`worktrees/<fonction>`, voir `doc/developpement/travail-en-branches.md`) : plusieurs agents peuvent avancer en même temps, chacun dans son dossier ; seul l'agent principal fusionne dans `main`.
- **Un agent par tâche**, avec une consigne qui se suffit à elle-même ; les agents travaillent l'un après l'autre, jamais deux en même temps sur la même branche.
- Chaque tâche : TDD, mini CI, commit, case cochée dans `todo.md` aussitôt.
- Une tâche marquée « à préciser » ou « à discuter » attend l'utilisateur : ne pas la coder.

## Terminé veut dire (référentiel d'ingénierie, repris le 02/12 d'après l'historique des bugs du projet)

Une fonction n'est terminée que si, en plus de ses tests :

- **Interface** : elle réutilise les composants et les dispositions du design system (`doc/developpement/design-system.md`, fiche 0164), ou en ajoute un au bon niveau, documenté et avec son contrat, jamais une copie locale ; tous les états (survol, focus clavier, grisé, erreur, vide) sont montrés ; tout se fait au clavier, et tout bouton, lien, case à cocher, bouton radio ou curseur est atteint par Tab (WebKit les saute sans `tabindex` : composants de base, `reachable(…)` sur la ligne de création, `tabindex="0"` dans un gabarit ; vérifié par `scripts/controle-tabulation.sh` dans la barrière, fiche 0166) ; thème clair ET sombre ; fenêtres de 900×600, 1100×700 et 1500×900 ; six langues (textes longs) ; aucun texte tronqué, recouvert ou inatteignable ; tout bouton-icône a son nom et sa bulle d'aide ; un libellé lisible sur son fond (jamais une couleur de la palette pour un bouton d'action dangereuse : jetons de `ui/src/theme.css`). Après un changement transversal de l'interface (barre, menus, fenêtres, nouvelle fonction qui s'ouvre dans le vrai moteur), `scripts/essai-application.sh` est joué avant de dire « terminé » : un scénario en échec est un vrai défaut ou un scénario périmé, jamais assoupli pour faire passer.
- **Réponses tardives** : un menu, une fenêtre ou un panneau qui attend une réponse de Rust se ferme et ignore la réponse si son contexte a disparu ou changé (test avec réponse retardée ou inversée). Une relecture de la note ouverte ne remplace que ce qui diffère (`differingPart`, jamais tout le texte : refusé par ESLint) et une lecture du disque dépassée par un enregistrement est refaite, jamais montrée (fiche 0183).
- **Back** : toute écriture de fichier est atomique (fichier temporaire à nom unique, puis renommage) ; tout chemin reçu (écran, MCP, Claude) devient un type du domaine avant usage et reste dans l'espace de travail (liens symboliques, casse, `..`) ; une règle métier n'existe qu'à un endroit, appelée par l'écran, par les outils MCP et par Claude (jamais réécrite d'un côté) ; un réglage n'a qu'une valeur par défaut, celle de Rust, et la documentation la reprend.
- **Contrats** : un type ou un outil ajouté côté Rust est généré ou vérifié côté écran et côté MCP, jamais recopié à la main sans test de concordance.
- **Vérifié par l'agent, pas par l'utilisateur** (échec du 09/12 : neuf vérifications avaient été laissées à l'utilisateur dans `todo.md` alors que l'agent pouvait les faire lui-même) : tout ce qu'un agent peut vérifier lui-même (test, parcours, scénario de l'essai de l'application réelle, photo de la régression visuelle, capture d'écran de la vraie fenêtre) est vérifié par lui, de façon automatique et rejouable, avant de dire « terminé ». Seul reste à l'utilisateur ce qu'aucun outil ne peut faire (geste physique du trackpad, avis sur un texte traduit, choix de goût) ; chaque point qui lui est laissé dit pourquoi l'agent ne peut pas le faire.
- **Bug corrigé** : un test qui échoue avant la correction et passe après ; les autres endroits qui partagent la cause sont cherchés dans le même travail. **Si la même cause revient une 2e fois** (même zone, même famille), on ne corrige plus localement : on traite la cause commune (primitive, composant, contrat ou contrôle automatique de la barrière), on la documente dans une fiche de décision et on met la règle ci-dessus à jour.
- Une règle écrite ici sans contrôle automatique reste une consigne : quand un bug montre qu'elle a été oubliée, ajouter le contrôle à `./scripts/ci.sh`, pas seulement un rappel.

## CI : barrière à chaque commit, mutation ciblée et non bloquante (doc/decisions/0049)

- **Barrière de commit** : avant chaque commit de code, `./scripts/ci.sh` (moins de 3 minutes). **Un commit qui ne touche que de la documentation (fichiers Markdown, `doc/`, `CLAUDE.md`) ne lance aucune CI** : le code est inchangé, la CI n'aurait rien à vérifier ; il se commite directement, même si une autre CI tourne. Secrets exclus, vocabulaire, longueur des fichiers, mise en forme, lints sans avertissement, dépendances, graphe des dépendances entre crates (`scripts/controle-graphe-crates.sh`, fiche 0148), écritures de notes sous verrou (`scripts/controle-ecritures-de-notes.sh`, fiche 0150), créations de dossiers par un seul cas d'usage (`scripts/controle-creations-de-dossiers.sh`, fiche 0171), motif écrit de chaque exception aux règles (`scripts/controle-exceptions.mjs` : `reason = "…"`, ` -- pourquoi` ou `// motif : …`, voir `doc/developpement/code.md`), tests avec couverture (Rust ≥ 95 %, interface : seuils de Vitest). **Elle autorise le commit et le push** ; si elle échoue : ne pas commiter, corriger, relancer. Jamais de contournement (`--no-verify`, test désactivé, lint levé sans raison).
- **La mutation n'est plus une barrière** : après un commit qui touche `crates/domain`, le crochet `post-commit` (posé une fois par `scripts/install-hooks.sh`) mute le diff du domaine en arrière-plan (coupure 30 s) ; `./scripts/ci.sh --verdict` donne le résultat. Un survivant s'écrit dans la liste de suivi (`.git/ci-mutation/suivi.txt`) à traiter ; **il ne refuse jamais un commit**. Le reste du code (application, api, infrastructure, interface) n'est pas muté à chaque commit : seulement à la demande (`--echantillon`, `--mutation-interface`) ou à la livraison.
- **Fin de fonction** : `./scripts/ci.sh --fonction` (moins de 10 minutes) : la barrière en entier, couverture globale, tous les parcours (normaux et lecture ralentie), sans mutation. `--copie` la joue sur une copie figée pendant qu'on continue.
- **Livraison** : `./scripts/ci.sh --livraison` (moins de 25 minutes) : la fin de fonction, puis la mutation du domaine et un échantillon (un dixième, une erreur par fonction) du diff Rust depuis le tag local `ci-verte` ; à son succès, `ci-verte` avance à HEAD. `--tout-le-code` (mutation de tout le code, plus de 2 heures) est exceptionnel : jamais lancé par une règle.
- **Fin de tâche d'un agent** (10 minutes au plus sur le Mac) : `./scripts/ci.sh` (barrière, à chaque commit) puis `./scripts/ci.sh --fonction`, **sans mutation**. La mutation se joue sur GitHub, par groupes parallèles (`.github/workflows/mutation.yml`, groupes décrits dans `scripts/mutation-groupes.json`, chacun de 15 à 40 minutes visées sur Linux, environ 30 sur macOS, doc/decisions/0059, 0149 et 0184) ; un survivant se corrige à la tâche suivante (jamais une barrière). `./scripts/ci.sh --branche` (mutation du diff de la branche sur le Mac) reste possible à la demande, jamais imposé.
- **Mutation de nuit par groupes sur GitHub** (doc/decisions/0059) : toute la mutation du Rust (domaine, application, infrastructure, api, et `essai.rs` de la crate `app`) se joue chaque nuit (02:17 UTC) et à la demande (onglet Actions, « Run workflow », entrée facultative « groupe », ou `nuit-<k>`), un groupe de mutation par machine, 150 minutes au plus (étape coupée à 150, travail à 160 ; l'api en parties de 25 erreurs, fiches 0149 et 0184) ; **machines et nuits de mutation** (doc/decisions/0184) : sur macOS ce qui dépend de macOS (infrastructure, app, export PDF et menus de l'api : groupe `api-macos`), sur Linux tout le reste (domaine, application, le reste de l'api) ; tout fichier propre à macOS (`objc2`, `ns_window`, `cfg(target_os…)`) est muté sur macOS, vérifié par `scripts/test-ci-mutation-groupes.sh` ; chaque machine a son nombre de nuits, aujourd'hui une seule (16 travaux macOS par nuit ; 5 machines macOS gratuites en même temps, GitHub abandonne un travail resté environ 6 heures sans machine ; au plus 44 travaux macOS et 120 Linux par nuit, vérifié par la même preuve) ; un survivant fait échouer son groupe (e-mail) ; le résumé de l'exécution donne le bilan de chaque groupe.
- **Rejeu des dépassements** (doc/decisions/0053) : les erreurs dont le test dépasse le délai sont rejouées une fois avec un délai x 4 par `scripts/ci.sh` et la CI de nuit sur Linux (jamais sur macOS, doc/decisions/0184 : 185 minutes de machine pour 4 dépassements tranchés sur 225) ; un survivant du rejeu est un survivant, un dépassement persistant est un avertissement chiffré ; le crochet post-commit ne rejoue rien. Chaque programme de test de la mutation est arrêté seul au-delà de 1,5 Go (`scripts/borne-memoire.sh`, doc/decisions/0182) : compté attrapé, la machine survit.
- **Compilation depuis zéro sur GitHub** (doc/decisions/0180) : chaque dimanche (05:43 UTC) et à la demande (onglet Actions, « Run workflow »), `.github/workflows/compilation-depuis-zero.yml` prend un clone neuf sur macOS, installe les outils comme le dit `doc/developpement/demarrer-depuis-zero.md` (aucun cache, aucun secret ; `scripts/test-compilation-depuis-zero.sh` garde les deux d'accord) et joue `./scripts/ci.sh --fonction` ; un échec fait échouer le travail (e-mail), le résumé donne versions, étapes, durée et verdict. **La barrière sans aucune modification par rapport à `HEAD` (clone neuf, tout commité) joue tout** (Rust, interface, toutes ses preuves de scripts), jamais « réussie » sans rien tester ; `--fonction` joue aussi les preuves de tous les scripts de la CI.
- **Mesure de performance** (à la demande ; ni dans la barrière ni dans `--fonction`, aucun seuil ni contrôle de régression, fiche 0155) : `scripts/mesure-performance.sh` génère des espaces de 1 000 et 10 000 notes, les mesure avec les vrais adaptateurs et écrit un rapport hors du dépôt ; chiffres de référence : `doc/developpement/performance.md`. À lancer machine calme (`--attendre-calme`) : une mesure sous charge est fausse.
- **Essai de l'application réelle** (à la demande, avant une livraison ; ni dans la barrière ni dans `--fonction`) : `scripts/essai-application.sh` construit le vrai `.app` d'essai, le lance sur un espace de travail temporaire et lit le rapport que l'application écrit après avoir joué ses scénarios dans sa vraie fenêtre (fiche 0054).
- **Écrire les tests qui tuent les erreurs introduites en même temps que le code** : chaque valeur littérale, borne et cas limite a un test qui l'affirme. Constats, durées et pièges : `doc/developpement/code.md`, section « Temps de la CI ».
- L'envoi (push) ne relance pas la CI.

## Palette des 10 couleurs

- **Intouchable sans l'accord de l'utilisateur** : la palette (rouge, orange, jaune, vert, turquoise, bleu, violet, rose, marron, ardoise ; valeurs dans `ui/src/theme.css`, décrites dans `doc/specs/carte-mentale.md`) est commune à plusieurs produits (carte mentale, canvas, CRM, liste des notes). Aucun agent ni aucune tâche ne change l'une de ses valeurs ni n'en ajoute une : seul l'utilisateur décide de la modifier. Besoin d'un contraste ou d'une teinte à part : le dire à l'utilisateur, ne pas toucher à la palette.

## Secrets

- Aucun secret dans le code ni dans l'historique. `_SECRET/` reste toujours dans `.gitignore`.
