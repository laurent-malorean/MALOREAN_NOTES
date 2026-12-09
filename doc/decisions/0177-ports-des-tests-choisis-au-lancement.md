# 0177 : aucun port réseau fixe pour les serveurs de test, plusieurs dossiers de travail testent en même temps

- **Date** : 2026-12-09
- **Statut** : acceptée
- **Complète** la fiche 0049 (barrière de commit, fin de fonction) et le travail en branches (`doc/developpement/travail-en-branches.md`).

## Constat

Deux dossiers de travail qui lançaient leurs tests d'écran en même temps se gênaient : le second était refusé, car les deux serveurs de test demandaient le même port réseau et ne devaient pas en prendre un autre. Trois ports étaient fixes :

- **23315**, le port par défaut du serveur des tests d'écran de Vitest (WebKit) : `ui/vite.config.ts` impose `server.strictPort: true` pour l'application de développement, et Vitest reprend ce réglage pour son serveur de tests : un port occupé arrêtait le lancement au lieu de passer au suivant.
- **5174**, le serveur des parcours (`ui/playwright.config.ts`, `--strictPort`).
- **5175**, le serveur de la régression visuelle (`ui/playwright.visuel.config.ts`, `--strictPort`, fiche 0175).

Les autres serveurs des tests sont déjà libres : les tests Rust qui écoutent demandent le port 0 (le système choisit) ; la prise locale de l'application est une prise Unix dans un dossier neuf ; le test de mutation de l'interface prend déjà un port libre (`ui/vitest.stryker.config.ts`).

## Décision

- **Tests d'écran (Vitest)** : le groupe « écran » déclare `api: { strictPort: false }` ; si 23315 est pris, Vite essaie le port suivant au moment même d'écouter (sans course entre le choix et l'écoute). Le groupe « logique » n'a pas de serveur et n'en reçoit pas.
- **Parcours et régression visuelle (Playwright)** : le port est demandé au système au lancement (port 0, `ui/test-support/free-port.ts`), puis gardé dans une variable d'environnement (`MALOREAN_PORT_PARCOURS`, `MALOREAN_PORT_VISUEL`) : les processus de Playwright, qui relisent la configuration, héritent de cette variable et trouvent le même port que le serveur et que l'adresse des pages. Le serveur garde `--strictPort` : s'il ne peut pas écouter sur ce port, l'échec se voit, il ne sert jamais une autre adresse en silence.
- **Port dérivé du dossier : écarté.** Deux noms de dossier peuvent donner le même port, et un même dossier peut jouer deux fois (copie figée de `--copie`).
- **L'application de développement ne change pas** : `tauri dev` charge `http://localhost:5173` (`crates/app/tauri.conf.json`) ; `vite` seul garde le port 5173 strict.

## Preuve

`scripts/test-ports-paralleles.sh` tient occupés les trois anciens ports fixes, puis lance en même temps, deux fois chacun, un petit groupe de tests d'écran, un parcours et une photo de la régression visuelle : les six doivent réussir. Joué par `scripts/ci.sh --fonction`, et par la barrière quand une configuration de serveur de test change. Avant le correctif il échoue (port occupé) ; après, il passe.
