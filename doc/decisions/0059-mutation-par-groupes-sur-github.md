# 0059 — Toute la mutation sur GitHub, en groupes de mutation parallèles ; sur le Mac, pas de mutation en fin de tâche

- **Date** : 2026-11-25
- **Statut** : acceptée, décision de l'utilisateur
- **Remplace** la fiche 0050 (un seul travail de nuit, domaine seul) et la consigne « `--branche` en fin de tâche » de la fiche 0049 / `doc/developpement/travail-en-branches.md`. Complète la fiche 0053 (rejeu des dépassements, inchangé).

## Contexte (mesures)

- Le travail de nuit « mutation-domaine » du 25/11/2026 a échoué sur la limite de 75 minutes : 1 413 erreurs à tester, environ 19 à 22 erreurs par minute mesurées. Le 24/11 : 1 120 erreurs en 60 minutes (997 attrapées, 117 non compilables, 6 dépassements).
- Le domaine a ensuite gagné le module CRM : `cargo mutants --list` donne maintenant **2 039 erreurs pour le seul domaine** (dont 606 pour le CRM), 583 pour `application`, 552 pour `infrastructure`, 578 pour `api` : **3 752** au total. Un travail unique de nuit n'a donc aucune chance de finir.
- La consigne imposait `./scripts/ci.sh --branche` en fin de tâche d'un agent : la mutation du diff de la branche sur le Mac, des heures sur une machine saturée.
- Le dépôt est public : les minutes GitHub ne sont pas comptées.

## Décision

1. **Toute la mutation du Rust passe sur GitHub**, en **groupes de mutation** parallèles (mot de l'ontologie) : une grande partie fonctionnelle, mutée seule sur sa machine, **25 minutes au plus** (visé : 10 à 20), jamais 2 heures. Quatre crates couvertes : `domain`, `application`, `infrastructure`, `api` ; la crate `app` (l'assemblage de Tauri) l'est depuis le 04/12/2026 pour son `essai.rs` seulement (groupe `app-autres`, machine macOS, coupure 300 s : ses tests comptent les essais d'attaque des outils, longs) ; son `main.rs` reste exclu de la mutation (`.cargo/mutants.toml`), comme il l'est de la couverture : pas de test automatique, ses erreurs survivraient toutes.
2. **Une seule source de vérité** : `scripts/mutation-groupes.json` (nom, crate, fichiers par motifs de cargo-mutants `--file`). Le groupe « autres » de chaque crate n'a pas de fichiers : il mute tout fichier qu'aucun autre groupe de la crate ne nomme (`--exclude` de leurs motifs). Un fichier neuf entre donc dans un groupe, sans qu'on y pense, et n'échappe jamais. `scripts/test-ci-mutation-groupes.sh` vérifie que chaque fichier de production des cinq crates tombe dans exactement un groupe (par le calcul des motifs, puis contre la liste de fichiers de cargo-mutants lui-même) ; il est joué par la barrière quand les scripts ou le travail GitHub changent, et par `--fonction`.
3. **Le travail** `.github/workflows/mutation.yml` (remplace `mutation-domaine.yml`) : planning 02:17 UTC et `workflow_dispatch` (entrée facultative « groupe » pour n'en lancer qu'un). Trois tâches : `matrice` (lit le fichier de groupes, produit la matrice JSON lue par `fromJSON`), `mutation` (un groupe par machine, `fail-fast: false`, `timeout-minutes: 25`, étape de mutation coupée à 22 minutes pour que le bilan soit toujours joint), `resume` (`if: always()`, étape « Summary » : erreurs, attrapées, survivantes, dépassements, durée de chaque groupe, groupe sans bilan signalé). Même réglage qu'avant : `--all-features --jobs 4 --test-workspace=false`, coupure 30 s (domaine) ou 90 s (ailleurs, comme `SAMPLE_TIMEOUT`), rejeu des dépassements (`scripts/mutation-rejeu.sh`), un survivant fait échouer son groupe, un dépassement persistant avertit. Chaque groupe joint son bilan en artefact `mutation-<groupe>` (avec `bilan.json`). La logique d'un groupe est dans `scripts/mutation-groupe.sh` (testable avec un faux cargo-mutants), le résumé dans `scripts/mutation-resume.sh`. **Résumé lisible (03/12)** : `mutation-groupe.sh` écrit `statut.txt` à côté du bilan (`en-cours` au départ, `echec` si l'outil ou le rejeu échoue, `fini` avec le bilan) ; sans bilan, le résumé dit « coupé par GitHub » (`en-cours` resté tel quel : l'étape a été tuée), « échec avant la fin » ou « sans bilan » (aucun artefact), jamais réussi ni attrapé. Le total donne les cinq nombres (erreurs, attrapées, survivantes, non compilables, dépassements persistants) et le taux d'attrapées sur « erreurs moins non compilables », pour les groupes avec bilan seulement ; les groupes sans résultat sont nommés à part et le résumé est dit « incomplet ».
4. **Machines** : `domain` et `application` sur `ubuntu-latest` (aucune dépendance au Mac) ; `infrastructure` et `api` sur `macos-latest` (le moteur de calcul du sens utilise Accelerate, Tauri et les menus demandent macOS). Gratuit aussi pour un dépôt public.
5. **Sur le Mac, par tâche, 10 minutes au plus** : la fin d'une tâche d'un agent est `./scripts/ci.sh` (barrière à chaque commit) puis `./scripts/ci.sh --fonction`, **sans mutation**. `./scripts/ci.sh --branche` reste, à la demande, jamais imposé. Un survivant que GitHub trouve se corrige à la tâche suivante (règle du 23/11 : la mutation n'est jamais une barrière).

## Les groupes et leurs nombres d'erreurs (mesurés par `scripts/mutation-groupes.sh compter`, 25/11/2026)

Nombres d'erreurs listées par `cargo mutants --list` : ils surestiment ce qui est réellement testé (les erreurs non compilables en moins : par exemple 534 listées pour 356 testées sur `api`).

- Domaine, 2 039 erreurs en 12 groupes :
  - `domaine-notes-texte` 226 (note, titre, en-tête, étiquettes, liens, recherche) ;
  - `domaine-notes-fichiers` 196 (dossiers, noms de fichier, enregistrement, conflits, historique, export, journal, type de contenu, modèles, classement) ;
  - `domaine-sens` 228 (sens, vecteurs, segments, différences) ;
  - `domaine-pieces-jointes` 174 (pièces jointes, pages web) ;
  - `domaine-canvas` 146 ;
  - `domaine-carte-cahier` 201 (carte mentale, cahier de recherche) ;
  - `domaine-claude` 32 (Claude, outils de l'application, clé de branchement) ;
  - `domaine-ecriture-json` 230 ;
  - `domaine-crm-journee` 218 (journée, semaine, Kanban, compteurs, filtres) ;
  - `domaine-crm-actions` 177 (actions, étapes) ;
  - `domaine-crm-fiches` 211 (en-tête, personnes, sociétés, projets, références, noms, palette) ;
  - `domaine-autres` 0 aujourd'hui.
- Application, 583 erreurs en 4 groupes : `application-magasins` 218, `application-cas-d-usage` 183, `application-faux` 182 (faux en mémoire des tests), `application-autres` 0.
- Infrastructure, 552 erreurs en 6 groupes : `infrastructure-notes` 113, `infrastructure-index` 118, `infrastructure-divers` 131 (modèles de sens, historique, surveillance, préférences), `infrastructure-claude` 130, `infrastructure-sockets-systeme` 60, `infrastructure-autres` 0. Plus petits que le domaine : leurs tests sont plus lents (environ 43 s par erreur mesurés pour `infrastructure`).
- API, 578 erreurs en 6 groupes : `api-outils-lecture` 100, `api-outils-ecran` 81, `api-claude-reglages` 122, `api-commandes` 148, `api-session` 127, `api-autres` 0.

Soit 28 groupes, de 32 à 230 erreurs listées (au plus 230, la cible étant 250). Le domaine, qui compile vite, est groupé à 175 à 230 erreurs (environ 10 à 12 minutes au débit mesuré de 19 à 22 erreurs par minute, plus l'installation) ; `infrastructure` et `api`, plus lents, à 60 à 150.

## Mise à jour du 30/11/2026 : les groupes trop longs se jouent en parties

- **Constat** : la nuit du 30/11, sept groupes ont dépassé les 57 minutes de leur étape (`domaine-autres` 599 erreurs, `api-autres` 738, `api-session` 165, `api-outils-lecture` 170, `api-outils-ecran` 110, `api-claude-reglages` 130, `infrastructure-autres` 146) : sans bilan, donc sans verdict. Débits relevés dans les journaux : environ 5 secondes par erreur sur Linux (`domaine-autres` : 599 erreurs en 55 minutes, `application-cas-d-usage` : 457 en 37 minutes plus 7 de rejeu), mais 20 à 40 secondes de compilation par erreur sur macOS, jusqu'à 383 s pour une commande de Tauri (`api-claude-reglages`). Chaque dépassement persistant coûte en plus 4 x sa coupure au rejeu (360 s sur `application-faux` : 13 minutes de rejeu pour 9 erreurs).
- **Décision** : un groupe peut porter le champ `parties` (entier, au moins 2). Il est alors joué en N travaux de mêmes fichiers, `<nom>-<k>sur<N>` (k de 1 à N), chacun avec `cargo mutants --shard <k-1>/<N>` (tranches consécutives de la liste des erreurs, la même pour tout le monde : leur réunion est le groupe entier, sans doublon). Le nom du groupe seul (entrée « groupe » du travail GitHub) lance toutes ses parties ; un nom de partie en lance une seule. Les fichiers ne changent pas : le contrôle d'exhaustivité reste celui des fichiers, et le groupe « autres » se joue lui aussi en parties (un fichier neuf y tombe sans qu'on y pense).
- **Taille visée d'une partie** (erreurs listées) : au plus environ 160 pour `domain` et `application` (Linux, 5 s l'erreur : environ 15 minutes) ; au plus 40 pour `api` et `infrastructure` (macOS) ; à resserrer ou relâcher après la première nuit mesurée.
- **Parties retenues** : `domaine-notes-texte` 2 (306 erreurs), `domaine-canvas` 2 (328), `domaine-carte-cahier` 2 (309), `domaine-autres` 4 (637), `application-cas-d-usage` 3 (459), `application-faux` 2 (262), `infrastructure-autres` 4 (146), `api-outils-lecture` 5 (171), `api-outils-ecran` 4 (110), `api-claude-reglages` 4 (130), `api-session` 5 (165), `api-autres` 22 (744) : 79 travaux au lieu de 32. Les macOS passent par groupes de 5 au plus en même temps : la nuit s'allonge, chaque travail reste court.
- **Rejeu** (fiche 0053) : cargo-mutants applique `--shard` après `--iterate` ; le rejeu d'une partie retire donc `--shard` de ses arguments et se restreint aux dépassements de la passe par un `--re` ancré et échappé pour chacun (`scripts/mutation-rejeu.sh`). Le rejeu ne rejoue plus les survivants (un survivant rejoué avec un délai plus long reste un survivant).

## Mise à jour du 02/12/2026 : l'api recalibrée (fiche 0149)

- La nuit du 02/12 : 23 groupes de l'api coupés à 57 minutes (une erreur viable coûte 456 s de compilation, 25 programmes de test à lier à chaque erreur). La fiche 0149 réunit ces programmes, passe l'api à des parties de 20 erreurs au plus (77 travaux) et la coupure à 150 minutes (travail à 160) ; `domain` et `application` restent sur Linux, `infrastructure` et `api` sur macOS (raisons dans la fiche).

## Mise à jour du 10/12/2026 : nuits de mutation (fiche 0184)

- Les 08 et 09/12, 29 et 22 travaux macOS n'ont jamais eu de machine (5 au plus en même temps ; GitHub abandonne après 5 h 53 à 6 h 19 d'attente). Tout macOS demande environ 8 h 30 de machine par nuit : les travaux macOS se jouent désormais en deux nuits, Linux chaque nuit ; l'api passe à des parties de 25 erreurs (70 travaux au lieu de 83), `infrastructure` fusionne deux paires de petits groupes ; 84 travaux macOS, 42 par nuit. Détail et mesures dans la fiche 0184.

## Limites

- **Les durées sur GitHub ne sont pas encore mesurées** pour `application`, `infrastructure` et `api` : le premier passage (à lancer à la main, onglet Actions) dit quels groupes dépassent 25 minutes ; on les coupe alors en deux dans le fichier de groupes (une ligne à changer, la matrice suit).
- **Mise à jour du 27/11/2026 : le plafond d'un groupe passe de 25 à 60 minutes** (étape de mutation coupée à 57 minutes). Ce n'est pas une limite de GitHub (6 heures par travail ; les minutes d'un dépôt public ne sont pas comptées) : c'est un réglage du projet, relevé après les mesures en local (`doc/ci/mutation.md`), où plusieurs groupes de `infrastructure` dépassent 25 minutes.
- Un groupe dont les tests sont lents peut dépasser son plafond (25 minutes à l'origine, 60 depuis le 27/11) : il est alors rouge sans verdict de mutation (le résumé le dit : « sans bilan »). Le temps d'installation de cargo-mutants (quelques minutes à froid, gardé en cache ensuite) compte dans les 25 minutes.
- **`infrastructure` et `api` sur macOS n'ont pas été essayés sur GitHub** : si leurs tests de base échouent sur la machine de GitHub (fenêtre, menus, `ipc_menu`), le groupe sort en erreur de l'outil (code 4) ; à traiter alors groupe par groupe.
- GitHub limite les machines simultanées d'un dépôt public (environ 20 au total, 5 pour macOS) : les groupes en trop attendent leur tour, la durée totale de la nuit est celle des plus longues files, pas celle d'un groupe.
- **Le verdict arrive après coup** : un survivant est connu le lendemain matin (e-mail), pas à la fin de la tâche. C'est le prix d'une fin de tâche en moins de 10 minutes.
- Le planning n'est actif que depuis la branche `main`. Le cache de cargo-mutants est par système et architecture. Le YAML a été validé par Ruby (YAML puis jq), pas par `actionlint` (non installé sur le Mac).

## Complément du 28/12 : relance des groupes sans machine

- **Constat** (nuits des 27 et 28/12) : 3 puis 5 groupes macOS annulés sans avoir tourné, avec ce message de GitHub : « The job was not acquired by Runner of type hosted even after multiple attempts » (machines macOS arm64 en nombre insuffisant). Aucun verdict pour ces groupes, et la nuit échoue (e-mail) pour une raison qui n'est pas le code.
- **Décision** : `.github/workflows/mutation-relance.yml` se déclenche à la fin de chaque exécution de `mutation`. Après une nuit programmée (premier essai seulement), il relance seul, par l'entrée « groupe », chaque groupe annulé sans nom de machine. La liste vient de `scripts/mutation-relance.sh groupes` : conclusion « cancelled » et aucune machine, sans « matrice » ni « resume ». Un groupe qui a tourné (survivant, coupé, annulé en cours) n'est jamais relancé. Une exécution lancée à la main ou par la relance ne déclenche aucune relance : une seule relance, jamais de boucle. Le résumé dit d'un groupe sans bilan « le plus souvent aucune machine attribuée par GitHub ; relancé seul après une nuit programmée ».
- **Preuves** : `scripts/test-ci-mutation-groupes.sh` (scénario 5 bis : liste tirée de plusieurs pages, forme du travail, actions épinglées).
- **Limite** : la relance ne crée pas de machine. Si GitHub n'en a toujours pas, le groupe relancé est de nouveau annulé ; seule une machine payante ou une machine du développeur raccordée à GitHub lèverait la limite (choix de l'utilisateur).
