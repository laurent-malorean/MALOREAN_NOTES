import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { waitForTestFrame } from "./test-support/test-frame";

// L'essai de l'application réelle (fiche 0054) : `MALOREAN_ESSAI_BUILD=1` construit l'interface avec le
// code d'essai ; sans elle, `__ESSAI__` est faux et le code d'essai n'entre pas dans l'application.
const essai =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .MALOREAN_ESSAI_BUILD === "1";

// Le catalogue de textes (fiche 0110) est à la racine du dépôt, dans locales/ : l'alias `@locales` le désigne, d'où que
// tourne la configuration (le test de mutation joue une copie de ui/ ailleurs et donne le vrai dossier dans MALOREAN_LOCALES).
const locales =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .MALOREAN_LOCALES ?? decodeURIComponent(new URL("../locales", import.meta.url).pathname);

// Port fixe : Tauri charge l'interface depuis cette adresse en développement (`tauri dev`). Les serveurs de test, eux,
// n'ont jamais de port fixe (fiche 0177).
export default defineConfig({
  clearScreen: false,
  define: { __ESSAI__: JSON.stringify(essai) },
  resolve: { alias: { "@locales": locales } },
  // fs.allow : Vitest écrit les captures d'écran d'un test en échec dans build/vitest, hors de ui/ ; le catalogue de
  // textes (fiche 0110) est à la racine du dépôt, dans locales/.
  server: { port: 5173, strictPort: true, fs: { allow: [".", "../build/vitest", "../locales"] } },
  // Tout ce que les outils fabriquent va dans build/ à la racine du dépôt, jamais à côté du code (fiche 0055).
  build: { target: "safari16", outDir: "../build/ui-dist", emptyOutDir: true },
  test: {
    attachmentsDir: "../build/vitest/attachments",
    projects: [
      {
        extends: true,
        test: {
          name: "logique",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.browser.test.ts"],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "écran",
          include: ["src/**/*.browser.test.ts"],
          setupFiles: ["test-support/test-frame-setup.ts"],
          // Le serveur des tests d'écran passe au port suivant si le sien est pris (port strict réservé à l'application de
          // développement, ci-dessus) : plusieurs dossiers de travail jouent leurs tests en même temps (fiche 0177).
          api: { strictPort: false },
          // WebKit : le même moteur que la fenêtre de l'application sur Mac.
          browser: {
            commands: { waitForTestFrame },
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "webkit" }],
          },
        },
      },
    ],
    coverage: {
      provider: "istanbul",
      reportsDirectory: "../build/coverage",
      include: ["src/**/*.ts"],
      // motif : les types générés (bridge/generated/) n'ont aucun code ; aucun test unitaire ne charge les autres fichiers, qui se jouent dans la vraie fenêtre ou dans les parcours complets
      // (e2e/) : l'assemblage (main.ts, 150 lignes au plus par scripts/ci.sh), l'entrée de la page (entry.ts), et l'essai de
      // l'application réelle (essai/index.ts, essai/scenarios/ : sa logique (runner, png, conduct, wait, window-state, catalog) est testée,
      // ses scénarios sont le test).
      exclude: [
        ...["src/**/*.test.ts", "src/bridge/generated/**", "src/main.ts", "src/entry.ts"],
        ...["src/essai/index.ts", "src/essai/scenarios/**"],
      ],
      // Seuils qui ne baissent jamais : on les relève quand la couverture monte.
      thresholds: { lines: 98, statements: 98, branches: 94, functions: 98 },
    },
  },
});
