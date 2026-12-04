# 0115 — Version pour Mac Intel : un second `.dmg`, macOS 13 minimum, compilation croisée sur GitHub

> **Fabrication supprimée le 04/12/2026** : la matrice GitHub, les deux `.dmg` et `scripts/fabriquer-dmg.sh` ont été retirés du dépôt (voir la fiche 0083). Restent : macOS 13.0 minimum, le contrôle de la construction (`scripts/controle-macos-minimum.sh`, joué par `scripts/essai-application.sh`) et la compilation possible pour Intel.

Date : 28/11/2026. Statut : acceptée, validée par l'utilisateur le 28/11. Complète la fiche 0083 (application sur GitHub). Spécification : `doc/specs/mac-intel-et-macos-13.md`.

## Contexte

Le travail GitHub de la fiche 0083 fabrique un seul `.dmg`, pour Apple Silicon (`macos-latest`). Le Mac de l'utilisateur à faire tourner (MacBook 12 pouces de 2015 à 2017) est un Mac Intel bloqué sur macOS 13. Constats relevés dans le code, non joués :

- Les deux assistants Swift se compilent déjà pour macOS 12 minimum, avec l'architecture de la cible (`CARGO_CFG_TARGET_ARCH` : `arm64`, sinon `x86_64`), et leur nom de programme annexe porte le triplet de la cible (`binaries/<nom>-<TARGET>`) : ils suivent une compilation croisée sans changement.
- Sur un macOS plus ancien que 26, ils répondent « macOS trop ancien » : l'aide à l'écriture et la saisie vocale sont déjà grisées avec leur raison.
- L'interface est compilée pour Safari 16 (`ui/vite.config.ts`), qui correspond au moteur web de macOS 13.
- Aucun macOS minimum n'est déclaré (ni `bundle.macOS.minimumSystemVersion`, ni `MACOSX_DEPLOYMENT_TARGET`) ; seule la cible `aarch64-apple-darwin` est installée sur le Mac de développement.
- La recherche par le sens utilise `candle` avec Accelerate, présent aussi sur Intel.

## Décision

1. **Deux fichiers, pas de binaire universel.** Un `.dmg` par processeur : `MALOREAN-Notes-<numéro>-aarch64.dmg` (inchangé) et `MALOREAN-Notes-<numéro>-x86_64.dmg`. Le `.app` garde son nom `MALOREAN Notes.app` et son identifiant. Raison : chaque téléchargement reste petit, chaque version se contrôle seule, et la fiche 0083 avait déjà écarté le binaire universel. Cela remplace la ligne « binaire universel » de `doc/developpement/code.md`, § 13, pour la livraison.
2. **Compilation croisée sur `macos-latest`.** La tâche `fabriquer` du travail `application.yml` devient une matrice de deux cibles (`aarch64-apple-darwin`, `x86_64-apple-darwin`) sur le même Mac de GitHub ; la cible Intel s'ajoute par `rustup target add x86_64-apple-darwin` et se construit par `tauri build --target x86_64-apple-darwin`. Le travail ne dépend d'aucun Mac Intel de GitHub. Le résultat de chaque cible est sous `target/<cible>/release/bundle/dmg` : l'étape « Nommer le `.dmg` » le cherche là.
3. **macOS minimum : 13.0, pour les deux versions.** `MACOSX_DEPLOYMENT_TARGET = "13.0"` dans la section `[env]` de `.cargo/config.toml` (Rust et ses dépendances, sur le Mac comme sur GitHub) et `bundle.macOS.minimumSystemVersion = "13.0"` dans `crates/app/tauri.conf.json` (macOS refuse alors d'ouvrir l'application plus bas). Une seule valeur, pour ne pas avoir deux supports différents à tester. Les assistants Swift gardent leur propre minimum (12.0) : ils savent dire « macOS trop ancien ».
4. **Un contrôle de construction** : un script lit le macOS minimum écrit dans le programme de l'application et dans chaque assistant (`vtool -show-build`, champ `minos`) et échoue si l'un est plus haut que 13.0 ; il vérifie aussi l'architecture (`lipo -archs`). Il tourne après la construction, dans la tâche `fabriquer`, et dans `scripts/essai-application.sh` pour la construction locale. Il attrape une API ou une dépendance qui relèverait le minimum sans qu'on le voie.
5. **La Release porte les deux `.dmg`** ; sa description dit comment choisir (« Puce Apple » : `aarch64` ; « Processeur Intel » : `x86_64`). La tâche `publier` joint tous les fichiers de `livraison/`.
6. **Pas de tests joués sur Intel.** La CI de GitHub et le Mac de développement restent sur Apple Silicon. La version Intel se vérifie à la main sur le MacBook, avec la liste du § 7 de la spécification, avant d'annoncer qu'elle marche ; un point qui échoue devient un bug dans `todo.md`.
7. **Pas d'interrupteur « actif / inactif » à la main** pour l'aide à l'écriture et la saisie vocale : l'état « indisponible, avec sa raison » existe déjà et vient du Mac. La règle (partie grisée, jamais cachée) est écrite dans la spécification pour toute partie future.

## Conséquences

- `scripts/test-version-coherente.sh` contrôle la forme du travail GitHub (`--bundles app,dmg`, aucune option d'essai, ordre des tâches) : il s'adapte à la matrice et vérifie les deux noms de fichier.
- À faire en même temps que le code : `README.md` (« Ce qu'il faut » : Apple Silicon ou Intel, macOS 13 minimum), `doc/developpement/architecture.md` (« Fabriquer une version »), `doc/developpement/code.md` § 13, et l'ontologie (déjà ajoutée).
- Risques à lever sur le MacBook : une API de macOS ou de WebKit absente sous macOS 13 (l'interface ou une des crates `objc2`), la vitesse et la mémoire de la recherche par le sens sur un processeur Intel ancien, la compatibilité de Claude Code avec macOS 13.
- Durée de la tâche `fabriquer` avec deux cibles : à mesurer au premier essai (« Run workflow », sans tag).
