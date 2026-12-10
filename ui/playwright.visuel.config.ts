import { defineConfig, devices } from "@playwright/test";
import { freePort } from "./test-support/free-port";

// Port libre choisi au lancement : plusieurs dossiers de travail jouent leurs tests en même temps (fiche 0177).
const PORT = freePort("MALOREAN_PORT_VISUEL");

// Régression visuelle (fiche 0175) : les photos de référence de huit écrans, en clair et en sombre, dans WebKit (le moteur
// de la fenêtre sur Mac). Tout ce qui change d'un passage à l'autre est figé : données (faux Rust des parcours), heure,
// fuseau, langue, taille de la fenêtre, densité de pixels ; les animations sont coupées et le curseur caché à la photo.
export default defineConfig({
  testDir: "e2e/visuel",
  outputDir: "../build/test-results-visuel",
  // Une photo par nom, sans suffixe de moteur ni de système : seul WebKit sur Mac est photographié.
  snapshotPathTemplate: "{testDir}/photos/{arg}{ext}",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
  },
  expect: {
    // Aucun pixel de différence permis (seuil mesuré : stable sur 5 passages de chaque photo, fiche 0175).
    toHaveScreenshot: { maxDiffPixels: 0, threshold: 0, animations: "disabled", caret: "hide" },
  },
  projects: [
    {
      name: "webkit",
      // 1100 × 700 : une des trois fenêtres de référence ; densité 1 : photos quatre fois plus légères qu'en Retina.
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1100, height: 700 },
        deviceScaleFactor: 1,
      },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/e2e/app.html`,
    reuseExistingServer: false,
  },
});
