import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { waitForTestFrame } from "./test-support/test-frame";

// Le catalogue de textes (fiche 0110) est hors de ui/, que Stryker copie ailleurs : scripts/ui-mutations.sh donne son
// vrai dossier dans MALOREAN_LOCALES.
const locales =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .MALOREAN_LOCALES ?? decodeURIComponent(new URL("../locales", import.meta.url).pathname);

// Pour le test de mutation (Stryker) seulement : un seul groupe qui joue tous les tests,
// logique et écran, dans WebKit. Stryker ne voit pas les résultats d'un second groupe.
export default defineConfig({
  resolve: { alias: { "@locales": locales } },
  test: {
    include: ["src/**/*.test.ts"],
    // Plusieurs passes tournent en parallèle : chacune prend un port libre.
    api: { strictPort: false },
    setupFiles: ["test-support/test-frame-setup.ts"],
    browser: {
      commands: { waitForTestFrame },
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "webkit" }],
    },
  },
});
