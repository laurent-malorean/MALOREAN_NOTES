# 0180 — Compilation depuis zéro chaque semaine sur GitHub ; la barrière sans modification joue tout ; le lecteur de PDF testé sans attendre le moteur

- **Date** : 2026-12-10
- **Statut** : acceptée, décision de l'utilisateur (« prouver que le projet se compile et passe ses tests ailleurs que sur mon Mac »)
- **Complète** les fiches 0049 (politique de CI), 0059 (mutation par groupes sur GitHub) et 0145 (lecteur de PDF). Page de référence : `doc/developpement/demarrer-depuis-zero.md`.

## Contexte

- Rien ne prouvait que le projet se compile et passe ses contrôles ailleurs que sur le Mac du développeur. Le seul travail GitHub, la mutation de nuit (`mutation.yml`), compile et teste les crates Rust une à une ; il ne joue ni le format, ni Clippy, ni la couverture, ni `cargo deny`, ni l'interface, ni les parcours, ni l'installation de `cargo-llvm-cov`, `cargo-deny`, Node et WebKit.
- L'essai du 03/12 sur un clone neuf (`demarrer-depuis-zero.md`, « Mesures ») a montré que la barrière, sans aucune modification par rapport à `HEAD`, répondait « réussie » en 3 secondes sans rien tester : elle ne choisit ses contrôles que d'après les fichiers changés, et il n'y en avait aucun.
- Le même essai a vu échouer, machine chargée (charge 57), le test d'écran du lecteur de PDF « protégé par un mot de passe », qui passait seul.

## Décision

1. **Travail GitHub `compilation-depuis-zero.yml`** : chaque samedi à 05:43 UTC (dimanche jusqu'au 11/12/2026) (loin de la mutation de nuit, partie à 02:17 UTC et longue de 160 minutes au plus par groupe) et à la demande (« Run workflow »). Une machine `macos-latest` (les crates `infrastructure`, `api` et `app` ne se compilent que sur Mac), un clone neuf (`persist-credentials: false`), droits en lecture seule, **aucun secret, aucun cache** : Rust stable et `rustfmt`, `clippy`, `llvm-tools-preview` par `rustup`, Node 22, `cargo install cargo-llvm-cov cargo-deny --locked`, `npm ci`, `npx playwright install webkit`, exactement les commandes de `demarrer-depuis-zero.md`. Puis `./scripts/ci.sh --fonction`, sa sortie copiée hors du dépôt (`$RUNNER_TEMP` : un fichier écrit dans le dépôt pendant la CI la ferait échouer, « le code a changé pendant la CI »), `pipefail` pour que l'échec de la CI fasse échouer l'étape malgré `tee`. Un échec fait échouer le travail (GitHub envoie un e-mail) et joint les rapports (`compilation-depuis-zero-rapports` : sortie de la CI, photos de la régression visuelle, captures de Vitest et de Playwright). L'étape « Summary », toujours jouée, écrit le verdict, le commit, la machine (version de macOS, cœurs), les versions de Rust, Node, `cargo-llvm-cov` et `cargo-deny`, la durée de la CI et chacune de ses étapes (lignes `▶`, `✓`, `✗`, `⚠`). Délai du travail : 150 minutes (compilation et installation des outils sans cache).
2. **`--fonction` joue tout** : en plus de ce qu'il jouait, les preuves des scripts de la CI eux-mêmes (`test-ci-gate`, `test-ci-menage`, `test-ci-rejeu`, `test-ci-copie`, `test-essai-application`) et celles du travail (`test-compilation-depuis-zero`), qui ne passaient que dans la barrière quand un script changeait. Elles ne se rejouent pas dans les dépôts jetables de ces preuves (sans `Cargo.toml`), où elles s'appelleraient sans fin.
3. **La barrière sans modification joue tout** : quand aucun fichier ne changerait par rapport à `HEAD` (clone neuf, ou tout est déjà commité ; aussi sans `HEAD` lisible), rien ne dit quoi contrôler. Elle joue alors Rust, l'interface et toutes ses preuves de scripts, comme si tout avait changé, et le dit (« la barrière joue tout »). Avec une modification, rien ne change : seulement ce qu'elle touche. Un commit de documentation seule garde sa voie légère.
4. **`scripts/test-compilation-depuis-zero.sh`** contrôle le travail (barrière quand les scripts ou `.github/workflows/` changent, et `--fonction`) : YAML lisible (PyYAML, sinon Ruby), planning hebdomadaire hors de 02:00 à 04:59 UTC, lancement à la demande, macOS, lecture seule, aucun secret, aucun cache, clone sans jeton, commandes d'installation présentes mot pour mot dans le travail ET dans `demarrer-depuis-zero.md`, Node 22, fin de fonction avec `pipefail` et sortie dans `$RUNNER_TEMP`, résumé `if: always()`. `actionlint` n'est pas installé sur le Mac du développeur : il n'est pas branché.
5. **Le test du lecteur de PDF « protégé par un mot de passe » ne charge plus le vrai moteur** : il attendait le message une seconde (délai par défaut de `vi.waitFor`), pendant laquelle le vrai pdf.js devait se charger à froid, démarrer son processus de travail, lire le fichier et tenter de le déchiffrer. Sur une machine chargée, ce chargement dépasse la seconde : c'est lui que le test mesurait, pas le lecteur. Le lecteur reçoit désormais un moteur qui refuse le PDF pour cette raison (`PdfFailed("password")`), comme le vrai le fait ; la détection du mot de passe par le vrai pdf.js reste prouvée par `pdf-engine.browser.test.ts`, sur le vrai fichier protégé, par une promesse attendue sans délai court. Même cause, même correction pour « un fichier illisible » (`PdfFailed("unreadable")`). Aucun délai n'a été allongé.

## Mesures (10/12/2026, Mac à 10 cœurs, `yes > /dev/null` sur tous les cœurs en plus des autres agents)

- **Lecteur de PDF, ancienne et nouvelle version côte à côte** (la version d'avant recopiée dans un fichier de test provisoire, retiré ensuite), `yes > /dev/null` lancé trois fois par cœur (30 processus) pendant tout le passage :
  - 10 passages des seuls tests du lecteur de PDF, charge moyenne de 68 à 90 : ancienne version, « protégé par un mot de passe » en 103 à 159 ms et « illisible » en 103 à 156 ms ; nouvelle version, 52 à 56 ms et 51 à 56 ms ; 20 réussites sur 20 de chaque côté.
  - 3 passages de tous les tests d'écran (Vitest, WebKit), charge moyenne de 73 à 145 : ancienne version, 210 à 316 ms et 211 à 369 ms ; nouvelle version, 52 à 55 ms et 51 à 55 ms, toujours réussis. La détection du mot de passe par le vrai pdf.js (`pdf-engine.browser.test.ts`) : 122 à 375 ms sur les 13 passages, sous le délai du test (15 s en mode navigateur), toujours réussie.
  - L'échec du 03/12 (charge 57, suite entière) n'a pas été reproduit sous cette charge : la preuve est que le temps de l'ancien test suit la charge (×3 entre 68 et 145) parce qu'il attend le vrai moteur, avec une marge fixe d'une seconde, alors que le nouveau ne dépend plus d'elle (52 à 56 ms partout).
- Pendant les 2e et 3e passages de toute la suite, 24 tests de clic et de survol (boutons, fenêtres de dialogue, cahier de recherche, agenda) ont échoué (aucun au 1er passage). Ces passages étaient lancés hors de `scripts/ci.sh`, donc sans `caffeinate` (`code.md`, « Temps de la CI », session du Mac inactive) ; leur cause n'est pas cherchée ici.

## Autre test lié au temps, trouvé pendant la fin de fonction (10/12)

- « Au clavier : Échap puis Tab passe du texte à la première carte » (panneau des annotations) a échoué une fois pendant `--fonction`, machine chargée par d'autres agents : le focus restait dans l'éditeur. Cause : CodeMirror ne laisse Tab quitter l'éditeur que dans les 2 secondes qui suivent Échap (horloge `Date.now`) ; la touche Tab, envoyée par le navigateur de test, arrivait plus tard. Preuve : la même suite de touches avec 2,1 s d'attente entre Échap et Tab échoue de la même façon avec l'horloge réelle et réussit avec l'horloge figée.
- Correction : l'horloge (`Date` seule) est figée le temps des deux touches ; le test vérifie le chemin au clavier, pas la vitesse de la frappe. Aucun délai allongé. Sous la même charge (30 `yes`, charge moyenne de 17 à 117), 10 passages réussis sur 10, en 77 à 488 ms.

## Navigateur figé au deuxième lancement (10/12, exécution 48491359705, commit 3852fa7e)

- **Constat** : machine `macos-26-arm64`. Les tests d'écran ont commencé à 07:01:56 UTC, pendant que Clippy compilait Rust (la CI joue Rust et l'interface en même temps). Le projet Vitest « écran » a joué 21 fichiers, puis « The browser orchestrator did not respond to a heartbeat ping for 30000ms » : Vitest a abandonné ce projet et ses 229 fichiers restants, sans les nommer ni les compter en échec (« Test Files 225 passed (454) »). Le projet « écran, gestes réels » est passé ensuite (41 fichiers). La couverture est tombée à 74,78 % des lignes, faute des fichiers non joués.
- **Mécanisme prouvé** : Vitest envoie une sonde (ping WebSocket) toutes les 15 s et coupe le navigateur après deux sondes restées sans réponse. C'est le processus réseau de WebKit qui tient la connexion et répond, pas la page. Le prouvent ces mesures sur le Mac :
  - une page qui bloque son fil 40 s passe sans erreur ;
  - le processus des pages ne tient aucune connexion avec Vitest ; seul le processus réseau en tient une ;
  - le processus réseau gelé 50 s donne exactement la même erreur, et les fichiers suivants du projet ne sont pas joués.
- **Le commit 7ab1b64f (groupe des gestes réels) n'est pas la cause** :
  - le blocage a eu lieu dans le premier groupe, dans le projet « écran », dont la configuration n'a pas changé (même nombre de pages) ;
  - le commit ajoute seulement un second WebKit, préparé dès le départ et inactif jusqu'à son groupe : mesuré à 61 Mo et 0 % de processeur.
- **Non reproduit sur le Mac**, avec une sonde par seconde ajoutée pour la mesure puis retirée :
  - 3 passages de toute l'interface avec couverture, 2 pages, en priorité d'arrière-plan (`taskpolicy -c background`), charge de 8 à 11 au départ ;
  - le processus réseau a toujours répondu en 2,2 s au plus, loin des 30 s.
- **Hypothèses, de la plus probable à la moins probable** :
  1. La machine GitHub (3 cœurs, 7 Go d'après l'image ; les cœurs sont dans le résumé de l'exécution, pas dans le journal) est saturée par la compilation de Rust, jouée en même temps : mémoire, échange ou disque. Le processus réseau de WebKit n'y est plus servi pendant 30 s.
  2. Un blocage propre à WebKit, au hasard.
  
  Le journal ne permet pas de trancher : la sortie de la CI n'a pas d'heure par ligne, et rien ne dit ce que faisait la machine à ce moment-là.
- **Corrections** :
  1. **Un fichier non joué n'est plus muet.** Un rapporteur de Vitest (`ui/test-support/unplayed-files.ts`) compte et nomme, par projet, les fichiers restés en attente ou interrompus. Il fait aussi échouer le passage : « ✗ 229 fichiers de test n'ont pas été joués jusqu'au bout… ». La ligne commence par `✗` : le résumé de l'exécution GitHub la reprend.
  2. **Le travail relève la machine toutes les 5 s** pendant la fin de fonction : charge, mémoire libre, échange et les 8 processus les plus gourmands. Le relevé est écrit dans `$RUNNER_TEMP/machine.log` et joint aux rapports d'échec. Le résumé donne aussi la mémoire de la machine. Au prochain blocage, le relevé départagera les hypothèses.
  
  Aucun délai n'a été allongé et aucun test n'a été désactivé.
- **Décidé le 11/12 (fiche 0191)**, après un second blocage (exécution 48722146806) : la machine de la compilation depuis zéro joue Rust puis l'interface (`CI_SEQUENTIEL=1`), et le relevé de la machine, qui s'arrêtait au premier relevé, est réparé.

## Limites et ce qui reste à voir au premier lancement

- Le premier vrai lancement se fera après la fusion dans `main` (planning et bouton « Run workflow » ne lisent que `main`). Durée, réussite et éventuels écarts de la machine GitHub ne sont pas encore mesurés.
- **Régression visuelle** (fiche 0175) : les photos de référence ont été prises sur le Mac du développeur ; une autre version de macOS ou de WebKit peut rendre les polices autrement et faire échouer les seize photos. Si c'est le cas, le travail le montre (photos obtenues et différences jointes) et la décision revient à l'utilisateur (accepter des photos par machine, ou fixer la version de macOS du travail).
- Une machine GitHub a 3 ou 4 cœurs : les délais des tests d'écran et des parcours y seront mis à l'épreuve comme sur une machine chargée.
- Sans aucun cache, chaque lancement recompile tout et réinstalle `cargo-llvm-cov` et `cargo-deny` : c'est voulu (preuve d'un clone neuf), au prix de la durée.
