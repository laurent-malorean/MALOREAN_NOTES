# Démarrer depuis zéro

Cloner le dépôt, installer les outils, compiler, jouer les contrôles. Cette page dit ce qui est nécessaire, ce qui est facultatif, et ce que le dépôt ne contient pas. Elle a été vérifiée le 03/12 sur un clone neuf du dépôt, avec un dossier de compilation neuf (mesures plus bas).

## Ce qu'il faut (prérequis nécessaires)

- Un Mac sous macOS 13 ou plus récent avec **Xcode** (ou les outils en ligne de commande, `xcode-select --install`) : `swiftc` compile les deux assistants Swift de l'application (`crates/app/build.rs`) ; sans lui l'application se compile quand même, mais l'assistant d'écriture et la saisie vocale sont remplacés par un programme qui s'arrête. Les crates `infrastructure`, `api` et `app` ne se compilent que sur Mac (Accelerate, Tauri, WKWebView).
- **Rust stable** par [rustup](https://rustup.rs) (édition 2024 : 1.85 au moins ; essayé avec 1.100.0), avec les composants `rustfmt`, `clippy` et `llvm-tools-preview` : `rustup component add rustfmt clippy llvm-tools-preview`. Aucun fichier `rust-toolchain` : c'est la version stable qui sert.
- **Node 22** et npm (le travail de GitHub utilise Node 22 ; essayé avec 22.13.1).
- Les outils de contrôle de Rust, à installer une fois : `cargo install cargo-llvm-cov cargo-deny --locked` (la couverture et les licences ; sans eux, la barrière s'arrête avec « outil manquant »).
- Dans `ui/` : `npm ci` (les versions du `package-lock.json`, comme sur GitHub), puis `npx playwright install webkit` (le navigateur des tests d'écran et des parcours, 322 Mo, 6 s mesurées). Sans lui, les tests d'écran échouent avec « Executable doesn't exist … `npx playwright install` ».
- `jq` (livré avec macOS) et `git`.
- Accès réseau pour `cargo` (crates.io), `npm` et le téléchargement de WebKit.

## Facultatif (optimisations et outils à la demande)

- **`CARGO_TARGET_DIR`** : un dossier de compilation hors du dépôt (`~/Library/Caches/malorean-notes-target`), pour ne pas le placer dans un dossier iCloud. Sans lui, Cargo compile dans `target/` du dépôt (ignoré par Git). Rien n'en dépend.
- **`VITEST_MAX_WORKERS=3`** : borne les travailleurs des tests d'écran quand la machine est chargée (voir « Machine chargée »).
- **`scripts/install-hooks.sh`** : branche le crochet `post-commit` (mutation du diff du domaine en arrière-plan, non bloquant). Un clone neuf ne l'a pas ; le crochet demande `cargo-mutants`.
- **`cargo install cargo-mutants --locked`** (version 27.1.0 sur GitHub) : seulement pour `--branche`, `--livraison`, `--echantillon`, `--tout-le-code` et le crochet.
- **PyYAML** (Python 3) et **Ruby** : `scripts/test-ci-mutation-groupes.sh` ne contrôle la forme du travail GitHub de mutation que s'ils sont là ; absents, ils le disent et passent.
- `cargo-nextest` : essayé, non branché (`code.md`, « Temps de la CI »). `shellcheck` : n'est appelé par aucun script.
- Le **modèle de sens** (« E5 petit ») se télécharge depuis les Réglages de l'application, une fois ; ni la compilation, ni les tests, ni la barrière n'en ont besoin. `scripts/essai-application.sh` en recopie une copie depuis l'application de l'utilisateur si elle existe (`~/Library/Application Support/com.malorean.notes/models/e5-small`), sinon l'essai se joue sans modèle (non essayé ici : l'effet sur les scénarios de la colonne « idées » n'est pas mesuré).

## Ce que le dépôt ne contient pas (ignoré par Git ou hors dépôt)

- `ui/node_modules/` : `npm ci`.
- `target/`, `build/` (interface construite, couverture, rapports), `crates/app/binaries/` (assistants Swift) : fabriqués par la compilation.
- `tmp/` : sorties des scripts à la demande (essai, mesure), créé par eux.
- `CLAUDE.local.md` : réglages personnels d'un poste (identité Git, jetons, règles d'heures), jamais commité ; `CLAUDE.md` l'inclut mais fonctionne sans.
- `_SECRET/` : secrets d'un poste ; rien dans le code, les scripts ni les contrôles ne le lit. La barrière vérifie seulement qu'il est dans `.gitignore`.
- `todo.md`, `done.md`, `stats.md` : suivi personnel, ignoré (`CLAUDE.md` et `code.md` les citent : sans eux, le travail suit la consigne reçue).
- `worktrees/` : dossiers de travail des branches (`doc/developpement/travail-en-branches.md`).
- `data_fake/` : les 61 fichiers d'exemple sont versionnés ; les essais faits à la main dedans ne se commitent pas.
- Le tag Git local `ci-verte` (jamais poussé) : un clone neuf ne l'a pas ; seuls `--livraison` et `--echantillon` le lisent, et s'arrêtent avec un message qui dit de le poser (`scripts/ci-verte.sh poser <commit>`).
- `.git/ci-validated-tree`, `.git/ci-mutation/` : états locaux de la CI, créés par elle.
- Des caches d'outils (`~/.cargo`, `~/.npm`, `~/Library/Caches/ms-playwright`) : ils accélèrent, rien n'en dépend sauf le réseau quand ils manquent.

## Les commandes, dans l'ordre

```sh
git clone <dépôt> MALOREAN-NOTES && cd MALOREAN-NOTES
export CARGO_TARGET_DIR=$HOME/Library/Caches/malorean-notes-target   # facultatif
(cd ui && npm ci && npx playwright install webkit)
./scripts/ci.sh --fonction          # tout contrôler depuis un clone neuf (moins de 10 minutes une fois compilé)
(cd ui && npm run build)            # l'interface construite, dans build/ui-dist
ui/node_modules/.bin/tauri build --bundles app --config '{"build":{"beforeBuildCommand":""}}'
```

Le résultat est `target/release/bundle/macos/MALOREAN Notes.app` (dans `$CARGO_TARGET_DIR/release/bundle/macos/` si la variable est fixée). Pour développer, `./scripts/ci.sh` avant chaque commit.

**La barrière d'un clone sans modification joue tout** (fiche 0180). `./scripts/ci.sh` ne contrôle d'habitude que ce qui a changé par rapport à `HEAD` (Rust si `crates/`, `Cargo.*`, `deny.toml` ou `.cargo/` changent ; interface si `ui/` ou `locales/` changent ; scripts si `scripts/` change). Sans aucune modification (clone neuf, ou tout est déjà commité), rien ne dit quoi contrôler : elle joue alors tout (Rust, interface, toutes ses preuves de scripts) et le dit (« la barrière joue tout »). Jusqu'au 10/12/2026, elle répondait « réussie » en 3 secondes sans rien tester. Pour tout prouver, parcours et régression visuelle compris : `./scripts/ci.sh --fonction`.

## Ce que les exécutions GitHub prouvent déjà, et ce qu'elles ne prouvent pas

Deux travaux, chacun sur un clone neuf (`actions/checkout`), sans fichier privé, sans secret ni cache de compilation du Mac (la fabrication de l'application sur GitHub, `application.yml`, a été supprimée le 04/12/2026) :

- **`compilation-depuis-zero.yml`** (fiche 0180 ; chaque dimanche à 05:43 UTC sur `main`, et à la demande : onglet Actions, « Run workflow ») : une machine macOS, les outils installés exactement comme le dit cette page (Rust stable et ses composants, Node 22, `cargo install cargo-llvm-cov cargo-deny --locked`, `npm ci`, `npx playwright install webkit` ; aucun cache), puis `./scripts/ci.sh --fonction` : format, Clippy, tous les tests Rust avec couverture à 95 %, `cargo deny`, types partagés à jour, tests de l'interface, parcours normaux et ralentis, régression visuelle, preuves de tous les scripts de la CI. Un échec fait échouer le travail (e-mail de GitHub) et joint ses rapports (`compilation-depuis-zero-rapports`) ; le résumé de l'exécution donne la machine, les versions des outils, chaque étape de la CI, sa durée et son verdict. `scripts/test-compilation-depuis-zero.sh` vérifie que ses commandes d'installation restent celles de cette page, mot pour mot.
- **`mutation.yml`** (chaque nuit à 02:17 UTC sur `main`, et à la demande) : installe Rust stable (profil minimal) et `cargo-mutants`, puis, par groupe, compile et teste une crate. `domain`, `application` et l'api sur Ubuntu (avec GTK et WebKitGTK 4.1 pour l'api) ; `infrastructure`, `app` (son `essai.rs`) et ce que l'api a de propre au Mac (groupe `api-macos`) sur macOS ; tout chaque nuit (fiche 0184).

Ne se joue jamais sur GitHub : l'essai de l'application réelle (`scripts/essai-application.sh`), la construction du `.app` (`tauri build`), la mesure de performance, la mutation de l'interface. Aucun travail ne se déclenche sur un envoi de code (`push`) ou une demande de fusion : la barrière se joue sur le Mac avant chaque commit, la compilation depuis zéro une fois par semaine.

## Mesures (clone neuf, dossier de compilation neuf, 03/12)

Machine partagée et très chargée pendant l'essai (charge moyenne de 30 à 57, une autre session compilait) : les durées sont des bornes hautes.

- Clone depuis le dépôt local : 0,4 s.
- `npm ci` : 1,7 s (le cache npm du Mac était chaud ; sur un Mac sans cache, le temps dépend du réseau).
- `./scripts/ci.sh`, clone sans modification : 3 s, rien de plus que les contrôles de texte (corrigé le 10/12 : elle joue désormais tout, fiche 0180).
- `./scripts/ci.sh` avec un fichier nouveau sous `crates/` et un sous `ui/` (pour que Rust et l'interface soient contrôlés comme dans un vrai commit), compilation neuve : 435 s ; réussi côté Rust (Clippy : 1 min 04 s de compilation ; tests avec couverture : 3 min 32 s de compilation, puis 51 s ; couverture des lignes 97,84 % pour 95 % exigés ; `cargo deny` : advisories, bans, licences et sources corrects). Un test d'écran du lecteur de PDF (PDF protégé par un mot de passe) a dépassé son délai à la charge 57, puis passé trois fois de suite seul. Cause trouvée le 10/12 (fiche 0180) : le test chargeait à froid le vrai moteur de PDF et son processus de travail, et n'attendait le message qu'une seconde ; il reçoit désormais le verdict du moteur, testé à part avec le vrai pdf.js.
- Le même passage, compilation de Rust en cache : 194 s, réussi (interface : 402 fichiers, 4 661 tests en 107 s, couverture des lignes 99,52 %).
- `npm run build` (interface) : 5 s.
- Dossier de compilation neuf après la barrière : 8,8 Go. Le dossier d'un poste qui a aussi joué `--fonction`, les parcours et la mutation monte à 16 Go.
- Installation de WebKit pour Playwright dans un dossier vide : 6 s, 322 Mo.

Non joués dans cet essai : `--fonction` (parcours Playwright, lecture ralentie), `tauri build` (le `.app`), `scripts/essai-application.sh` (il construit un `.app` d'essai et ouvre la vraie fenêtre : beaucoup de processeur). Rien sur GitHub ne construit le `.app` : sa construction et l'ouverture de la vraie fenêtre avec ses scénarios ne sont jouées que par `scripts/essai-application.sh`, à jouer avant une livraison.

## Machine chargée

Les tests d'écran ont des délais d'attente courts. Sur une machine saturée (une autre compilation en même temps, plusieurs sessions), un test peut échouer par lenteur. Le relancer seul confirme : un échec qui passe seul trois fois n'est pas un défaut du code. Lancer une seule CI à la fois, avec `nice` et `VITEST_MAX_WORKERS=3`.

Pour jouer une seule vérification (un test, un contrôle) sans toute la barrière : l'aide-mémoire de [`code.md`](code.md) (« Jouer une vérification seule »).
