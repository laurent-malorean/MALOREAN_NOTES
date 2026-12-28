import { expect, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Le menu d'un onglet, le plus long de l'application, reste entier dans la plus petite fenêtre (900 × 600), dans les
// six langues, pour un onglet épinglé ou non (fiche 0192), même ouvert contre le bord droit, où ses textes se replient.

const NOTES = {
  "a.md": { content: "# Plan de lancement\ntexte", modified: 20 },
  "b.md": { content: "# Réunion du lundi\ntexte", modified: 10 },
};
const PIN = 3;

for (const locale of ["fr-FR", "en-US", "de-DE", "es-ES", "it-IT", "pt-BR"]) {
  test.describe(locale, () => {
    test.use({ locale, viewport: { width: 900, height: 600 } });

    test("le menu d'un onglet, épinglé ou non, est entier dans la fenêtre", async ({ page }) => {
      const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
      await page.goto(`/e2e/app.html?${params.toString()}`);
      await waitForNote(page, "Plan de lancement");
      await page.locator(".note-item", { hasText: "Réunion" }).click({ modifiers: ["Meta"] });
      const tab = page.locator(".tab").nth(1);
      for (const step of ["libre", "épinglé"]) {
        await tab.click({ button: "right" });
        const items = page.getByRole("menuitem");
        await expect(items).toHaveCount(14);
        await expect(page.getByRole("menu"), step).toBeInViewport({ ratio: 1 });
        await items.nth(PIN).click();
      }
    });
  });
}
