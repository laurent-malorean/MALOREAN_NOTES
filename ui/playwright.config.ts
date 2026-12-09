import { defineConfig, devices } from "@playwright/test";

const PORT = 5174;

// Parcours utilisateur complets, dans WebKit (le moteur de la fenêtre sur Mac).
export default defineConfig({
  testDir: "e2e",
  // La régression visuelle a sa propre configuration (playwright.visuel.config.ts, fiche 0175).
  testIgnore: "visuel/**",
  outputDir: "../build/test-results",
  fullyParallel: true,
  reporter: "list",
  // Les parcours sont en français : la langue automatique de l'interface suit celle du navigateur (un parcours en anglais la change).
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", locale: "fr-FR" },
  projects: [{ name: "webkit", use: { ...devices["Desktop Safari"] } }],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/e2e/app.html`,
    reuseExistingServer: false,
  },
});
