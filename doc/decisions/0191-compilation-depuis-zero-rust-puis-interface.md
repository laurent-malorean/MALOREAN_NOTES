# 0191 — Compilation depuis zéro : Rust puis l'interface, et un relevé de la machine qui ne s'arrête plus

- **Date** : 2026-12-11
- **Statut** : acceptée (demande de l'utilisateur après le deuxième navigateur figé sur GitHub)
- **Complète** la fiche 0180 (compilation depuis zéro), qui laissait ce choix « à décider si l'hypothèse 1 se confirme ».

## Contexte

- **Exécution 48722146806 (11/12, 05:38 UTC)** : même échec que le 10/12. WebKit ne répond plus à la sonde de Vitest (« browser orchestrator did not respond to a heartbeat ping for 30000ms ») ; 241 fichiers de tests de l'interface ne sont pas joués. Le rapporteur des fichiers non joués (fiche 0180) les a bien nommés et a fait échouer le passage.
- **Charge** : 10,54 sur une minute au départ de la CI, 18,56 sur cinq minutes, sur une machine GitHub de 3 cœurs. Elle vient de l'installation des outils (`cargo install`), puis de la CI elle-même, qui joue Rust et l'interface en même temps. L'étape « Rust et interface, en parallèle » a duré de 05:42:45 à 05:58:14 : Rust se compilait sans cache pendant toute la durée des tests d'écran.
- **Relevé de la machine cassé** : `machine.log` ne contenait qu'un seul relevé, suivi de « ps: stdout: Broken pipe ». Cause :
  - GitHub joue l'étape avec `bash -e`, et l'étape ajoutait `set -o pipefail`. La boucle du relevé, lancée en arrière-plan, héritait des deux.
  - `ps -Arco … | head -9` : `head` se ferme après 9 lignes, `ps` écrit encore et reçoit « Broken pipe ». Avec `pipefail`, le tube échoue ; avec `-e`, la boucle s'arrête au premier relevé.
  - Second défaut, caché par l'échec de la CI : en fin d'étape, `kill $!` visait la boucle déjà morte. `kill` échouait, donc l'étape aurait échoué même avec une CI réussie.
  - Reproduit sur le Mac avec le texte exact de l'étape, joué par `bash -e`, la CI remplacée par une attente de 2 s et le relevé toutes les 0,2 s : 2 relevés au lieu d'environ 8, et l'étape en échec (« kill: No such process »).

## Décision

1. **Rust puis l'interface sur la machine de la compilation depuis zéro.** `scripts/ci.sh` lit `CI_SEQUENTIEL=1` : Rust se joue d'abord, puis l'interface, jamais en même temps. Le travail GitHub la pose sur l'étape de la fin de fonction (`env: CI_SEQUENTIEL: 1`). Sans elle, rien ne change : sur le Mac du développeur, Rust et l'interface restent en parallèle.
   - Pourquoi une variable plutôt que l'ordre des étapes du workflow : la fin de fonction est un seul appel à `./scripts/ci.sh --fonction`. Séparer Rust et l'interface en deux étapes demanderait deux nouvelles options et réécrirait l'enchaînement des contrôles. La variable ne touche qu'un endroit, `run_both`, par où passent la barrière et `--fonction`.
   - L'interface se joue même si Rust échoue, comme en parallèle : le verdict nomme les deux résultats.
   - En plus, la sortie s'affiche au fil de l'eau (en parallèle, chaque moitié s'affiche à sa fin) : le journal de GitHub, horodaté par ligne, dit quand chaque étape a commencé.
   - Prix : la fin de fonction s'allonge de la durée de l'interface (environ 15 minutes de Rust à froid mesurées le 11/12, puis l'interface). Le délai du travail (150 minutes) suffit.
2. **Nombre de pages de Vitest : non borné.** Vitest 5.1 prend par défaut « nombre de cœurs moins un » (`getDefaultMaxWorkers`), soit 2 pages sur la machine GitHub de 3 cœurs. Le projet « écran, gestes réels » en demande 4 (fiche 0180, `GESTURE_PAGES`), mais Vitest ne dépasse jamais le maximum général : 2 aussi. Il n'y a donc rien à borner.
3. **Le relevé de la machine tourne dans son propre sous-processus**, sans `-e` ni `pipefail` (`set +e +o pipefail`) : une commande du relevé en échec ne l'arrête plus. Les processus sont lus par `sed -n 1,9p`, qui lit tout et ne coupe jamais le tube. L'arrêt du relevé en fin d'étape (`kill "$releve" 2>/dev/null || true`) ne fait jamais échouer l'étape.
4. **Preuves** :
   - `scripts/test-compilation-depuis-zero.sh` joue pour de vrai l'étape de la fin de fonction (sur macOS, où `memory_pressure` existe), avec `bash -e` comme GitHub. La CI est remplacée par une attente de 2 s et le relevé se fait toutes les 0,2 s. La preuve exige au moins 4 relevés, une étape réussie et plus aucun relevé après la fin de l'étape. Elle vérifie aussi `CI_SEQUENTIEL: 1` sur l'étape.
   - `scripts/test-ci-gate.sh` (scénario 9) : avec `CI_SEQUENTIEL=1` et un faux `cargo` lent, tous les appels de `cargo` précèdent le premier appel de `npx`. Un échec de Rust refuse la CI, et l'interface se joue quand même.

## Mesures (11/12/2026, Mac)

- Ancien texte de l'étape (relevé toutes les 0,2 s, CI remplacée par 2 s) : 2 relevés, étape en échec. Nouveau texte : la preuve passe (au moins 4 relevés, étape réussie, relevé arrêté avec l'étape).
- Nouveau texte avec le vrai rythme (5 s) et la CI remplacée par 16 s : 4 relevés (21:43:15, 21:43:20, 21:43:25, 21:43:30), aucun « Broken pipe », étape réussie.

## Ce qui reste à voir

- Le prochain lancement (après l'envoi sur `main` : onglet Actions, « compilation-depuis-zero », « Run workflow ») dira si WebKit tient quand Rust ne tourne plus en même temps. Le relevé de la machine, désormais complet, départagera sinon les hypothèses de la fiche 0180.
