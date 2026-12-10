// Les fichiers de test d'écran qui font un geste réel (frappe, clic, survol de Playwright : `userEvent`), prennent une
// capture de la page (`page.screenshot`) ou changent la taille de la fenêtre pendant un test (`await page.viewport`).
// Chacune de ces demandes part de la page vers Vitest par la liaison WebSocket, que WebKit fait passer par son
// processus réseau, un seul pour toutes les pages ; quand les autres pages chargent leurs modules en même temps, ce
// processus est saturé et la demande attend son tour (mesuré sous charge : jusqu'à 18 s pour trois touches, alors que
// la page répond en 1 ms). La configuration de Vitest joue donc ces fichiers à part, après les autres
// (`vite.config.ts`, projet « écran, gestes réels » ; `doc/developpement/code.md`, « Temps de la CI »).
import { readFileSync, readdirSync } from "node:fs";

/**
 * Ce qui, dans un fichier de test d'écran, demande quelque chose à Playwright pendant un test. La taille de fenêtre fixée
 * avant les tests (`beforeAll(() => page.viewport(…))`) n'y entre pas : une seule demande, avant le premier test.
 */
const REAL_GESTURE = /\buserEvent\.|\bpage\.screenshot\(|\bawait page\.viewport\(/;

/** Les fichiers de test d'écran de `ui/src/` qui font une de ces demandes, depuis `ui` (« src/… »), triés. */
export function gestureFiles(ui: URL): string[] {
  const sources = new URL("src/", ui);
  return readdirSync(sources, { recursive: true })
    .filter((path) => path.endsWith(".browser.test.ts"))
    .filter((path) => REAL_GESTURE.test(readFileSync(new URL(path, sources), "utf8")))
    .map((path) => `src/${path}`)
    .sort();
}
