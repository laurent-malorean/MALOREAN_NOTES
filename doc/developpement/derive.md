# Dérive du projet

Une mesure reproductible de la taille et de la complexité du dépôt, et un **avertissement** quand un indicateur monte de plus de 15 % par rapport à une référence versionnée. Ce n'est jamais un refus : aucun commit, aucune fin de fonction, aucune mutation de nuit n'échoue à cause de la dérive. Les choix sont dans `doc/decisions/0168-derive-du-projet.md`.

## Ce que le script mesure

`scripts/mesure-derive.sh` ne lit que le dépôt (jamais un fichier hors dépôt) ; il ignore `worktrees/`, `node_modules/`, `target/`, `build/`, `bindings/`, les dossiers `generated/` et les essais de l'utilisateur (`data_fake/`). Même dépôt, mêmes chiffres, mêmes octets.

- **Lignes de production et de test**, par crate Rust (`crates/<crate>/`) et pour l'interface (`ui/`) : les lignes des fichiers `.rs` et `.ts`, blanches et commentaires compris. Un fichier de test est : Rust, sous un dossier `tests/` ou `testing/`, ou nommé `tests.rs` ou `*_tests.rs` ; interface, `*.test.ts` (dont `*.browser.test.ts`), sous `e2e/` ou `test-support/`. Les scénarios de l'essai de l'application réelle (fiche 0054) sont du test : `crates/app/src/essai*.rs` et tout `ui/src/essai/`. Dans un fichier de production Rust, un module écrit dans le fichier (`#[cfg(test)]` puis `mod x { … }` fermé en colonne 0) compte comme test.
- **Lignes de CSS de l'interface** (`ui/**/*.css`), comptées à part : ni code de production ni test. Elles n'entrent ni dans le nombre ni dans la longueur des fichiers. Une référence qui n'a pas encore ce compte (écrite avant lui) ne le compare pas : aucune ligne d'avertissement plutôt qu'une hausse depuis 0.
- **Fichiers** : le nombre de fichiers `.rs` et `.ts` (les mêmes que le contrôle de longueur de `scripts/ci.sh`), la longueur médiane (deux fichiers du milieu : la moyenne des deux), et les 10 plus gros (à longueur égale, l'ordre des chemins).
- **Outils MCP** : les variantes de l'énumération `AppTool` (`crates/domain/src/app_tools.rs`), un outil chacune ; un test du dépôt vérifie qu'elle concorde avec `AppTool::ALL`.
- **Commandes de l'interface** : les entrées de `generate_handler![ … ]` de `crates/api/src/commands.rs`, une commande chacune.
- **Exceptions aux règles** : le total de `node scripts/controle-exceptions.mjs --inventaire` (avec et sans motif) : le contrôle des exceptions reste le seul à savoir les reconnaître.

## Mode d'emploi

- `scripts/mesure-derive.sh` : affiche la mesure.
- `scripts/mesure-derive.sh --json` : la même mesure en JSON.
- `scripts/mesure-derive.sh --avertir` : compare à la référence et dit une ligne par indicateur en hausse de plus de 15 % (« le plus gros fichier de l'application passe de 480 à 590 lignes (chemin) (+23 %) »), ou qu'il n'y en a aucune. Rend toujours 0. Lancé en fin de fonction (`./scripts/ci.sh --fonction`, quelques secondes) et dans le résumé de la mutation de nuit (`scripts/mutation-resume.sh`) ; pas dans la barrière de commit.
- `scripts/mesure-derive.sh --ecrire-reference` : réécrit `doc/developpement/derive-reference.json` avec la mesure du moment. **Seul moyen de changer la référence, et seulement sur demande de l'utilisateur** : une hausse voulue (nouvelle fonction) se valide en refaisant la référence dans le commit qui la justifie, avec les chiffres de ce document.
- `scripts/test-mesure-derive.sh` : les preuves (dépôt factice : chiffres exacts, seuil, référence absente ou illisible, déterminisme, code de sortie 0) ; jouées par la barrière quand ces scripts changent, et à `--fonction`.

## Ce que l'avertissement veut dire

Un indicateur est signalé quand sa valeur dépasse **strictement** 115 % de la référence (115 % exactement ne dit rien ; une référence de 0 signale toute hausse ; une crate absente de la référence compte pour 0). Une baisse ne dit jamais rien. L'avertissement n'est ni un défaut ni un refus : il dit que le projet a grossi plus vite que prévu depuis la dernière référence, et invite à regarder si c'est voulu (une fonction livrée) ou une dérive (fichiers qui gonflent, exceptions qui s'accumulent, commandes sans usage). La décision revient à l'utilisateur ; elle se traduit, ou non, par une nouvelle référence.

Une référence absente ou illisible (JSON cassé, version inconnue, nombre manquant) donne elle aussi une ligne lisible, jamais un échec.

## Chiffres de la référence

Mesurés avec `scripts/mesure-derive.sh --ecrire-reference` (fiche 0168).

- crate `api` : 18059 lignes de production, 25547 de test ;
- crate `app` : 708 lignes de production, 3302 de test ;
- crate `application` : 12824 lignes de production, 21270 de test ;
- crate `domain` : 16803 lignes de production, 17922 de test ;
- crate `infrastructure` : 10170 lignes de production, 12734 de test ;
- interface (`ui/`) : 45691 lignes de production, 85798 de test.

Fichiers `.rs` et `.ts` : 1545, longueur médiane 136 lignes. Les 10 plus gros :

- 600 lignes : `crates/api/src/session/meaning/tests.rs`
- 600 lignes : `crates/domain/src/attachment_name.rs`
- 600 lignes : `crates/domain/src/segments.rs`
- 600 lignes : `ui/src/app/claude-column.browser.test.ts`
- 600 lignes : `ui/src/app/commands.browser.test.ts`
- 600 lignes : `ui/src/bridge/bridge.browser.test.ts`
- 599 lignes : `crates/api/tests/ipc.rs`
- 599 lignes : `ui/e2e/fake-backend.ts`
- 598 lignes : `crates/application/src/use_cases/crm/actions_tests.rs`
- 598 lignes : `ui/src/bridge/index.ts`

Outils MCP : 75. Commandes de l'interface : 152. Exceptions aux règles : 183.
