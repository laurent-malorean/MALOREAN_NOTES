# 0181 — Essai de l'application réelle : la page reste vue même hors de l'écran visible

- **Date** : 2026-12-10
- **Statut** : acceptée
- **Complète** la fiche 0054 (essai de l'application réelle) ; remplace, pour les blocages de l'essai, la piste des réponses tardives.

## Contexte

Le 09/12 au soir, l'essai de l'application réelle se bloquait 4 fois sur 10 : l'application ne finissait jamais ses scénarios et le script l'arrêtait au bout de 300 s, sans rapport. Trois corrections de réponses tardives (note ouverte pendant une modification extérieure, chargement de colonne, corbeille d'un dossier) avaient été fusionnées le jour même pour ce problème : l'échec est passé d'une fois sur quinze à quatre fois sur dix. La cause n'était donc pas là.

## Ce qui a été mesuré (nuit du 09 au 10/12)

Le journal de l'essai (`journal-essai.txt`) dit désormais, pour chaque scénario, son début, sa fin et la visibilité de la page ; un scénario qui ne finit pas fait écrire à Rust un rapport partiel qui le nomme (fiche 0054, section « Scénario bloqué »).

- **Témoin (code de `main`)** : la fenêtre d'essai s'ouvre hors de l'écran visible (l'utilisateur travaille dans une application en plein écran ou sur un autre bureau ; vérifié par la liste des fenêtres de macOS : aucune fenêtre de l'essai à l'écran). La page est `hidden` dès le premier scénario. Les six premiers scénarios réussissent quand même (chacune de leurs étapes attend une réponse de Rust, qui réveille la page) ; « Lecteur de PDF : lire un PDF joint à une note » se bloque à chaque fois : il attend un dessin de la page, sans réponse de Rust, et WebKit, qui tient la page pour cachée, ne la fait plus tourner. Même le délai de 90 s du scénario, compté par une minuterie de la page, ne se déclenche pas. Trois passages sur trois bloqués de cette façon (rapport partiel au bout de 120 s). Deux passages avec le seul réglage décrit plus bas, sans relecture de la visibilité : page `hidden`, même scénario bloqué.
- **Corrigé, mêmes conditions** (fenêtre hors de l'écran visible) : la page reste `visible` du premier au dernier scénario, 49 scénarios réussis sur 49 en 61 s.

La piste d'une fenêtre cachée avait été écartée le 04/12 parce que la fenêtre était alors visible au début et à la fin des scénarios échoués : c'était vrai pour les échecs de ce jour-là, pas pour les blocages du 09/12.

## Décision

- **L'application d'essai garde sa page vue** : au lancement d'un essai, Rust coupe pour sa page la détection de la fenêtre recouverte de WebKit (réglage `_setWindowOcclusionDetectionEnabled:` du `WKWebView`, macOS 10.14.4 et suivants), puis cache et remontre la vue pour que WebKit relise tout de suite la visibilité (sans cela, une page déjà tenue pour cachée le restait : mesuré, page `hidden` malgré le réglage, deux passages sur deux). Le journal de l'essai le dit (« page gardée vue de WebKit : oui »). Code : `crates/app/src/essai_window.rs`, appelé par `essai_progress.rs`.
- **Seulement dans l'application d'essai** (fonctionnalité Cargo `essai`) : l'application livrée garde le comportement de WebKit, qui ralentit à raison une fenêtre que l'on ne voit pas.
- **Un scénario n'est pas assoupli** : le scénario du lecteur de PDF attendait un état juste ; c'est la page de l'essai qui ne tournait plus.
- **Cause commune** : toute attente d'un état de l'écran (dessin, image, minuterie) sans réponse de Rust se bloquait sur une page cachée ; la correction est au niveau de la page, pas d'un scénario. Et un blocage, quel qu'il soit, nomme désormais son scénario (rapport partiel écrit par Rust, indépendant des minuteries de la page).

## Ce qui reste

- **Écran verrouillé** : le script refuse toujours de jouer l'essai écran verrouillé (fiche 0054) ; la correction n'a pas été mesurée sur un écran verrouillé. Constat de la nuit : sur ce Mac (macOS 26), la clé `CGSSessionScreenIsLocked` que lit le script n'apparaissait pas alors que la fenêtre de connexion était au premier plan ; la détection du verrouillage est à revoir si un essai écran verrouillé se bloque encore.
- **Réglage privé de WebKit** : il peut disparaître d'une version de macOS ; `keep_page_seen` le demande d'abord à WebKit (`respondsToSelector:`) et le journal de l'essai dit « non » s'il n'existe plus.
