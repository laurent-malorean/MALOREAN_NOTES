import { expect, test } from "@playwright/test";
import { launch, SCREENS } from "./ecrans";

// Régression visuelle (fiche 0175) : chaque écran, en thème clair et en thème sombre, comparé à sa photo de référence
// (`photos/`). Une différence non voulue fait échouer ; un changement voulu s'accepte par `scripts/regression-visuelle.sh
// --accepter`. Joué par `scripts/ci.sh --fonction`, jamais par les parcours (`playwright.config.ts` l'écarte).

const APPEARANCES = [
  { appearance: "light", name: "clair" },
  { appearance: "dark", name: "sombre" },
] as const;

for (const screen of SCREENS)
  for (const { appearance, name } of APPEARANCES)
    test(`${screen.name}, thème ${name} : identique à sa photo de référence`, async ({ page }) => {
      if (screen.size) await page.setViewportSize(screen.size);
      await launch(page, appearance, screen.notes);
      await screen.open(page);
      await expect(page).toHaveScreenshot(`${screen.name}-${name}.png`);
    });

// La preuve que le contrôle voit un vrai changement : la couleur d'une bordure (un jeton du thème, hors palette), changée
// dans la page seulement, fait échouer la comparaison avec la photo de référence de l'éditeur. Sautée quand on accepte
// les photos : elle écrirait la photo changée à la place de la bonne.
test("un jeton du thème changé (couleur des bordures) fait échouer la comparaison avec la photo de référence", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.config.updateSnapshots !== "none", "acceptation des photos en cours");
  await launch(page, "light");
  await page.evaluate(() => document.documentElement.style.setProperty("--border", "#d9d5cb"));
  const failure = await expect(page)
    .toHaveScreenshot("editeur-clair.png", { timeout: 3_000 })
    .then(
      () => null,
      (error: unknown) => String(error),
    );
  expect(failure).toMatch(/pixels? \(ratio/);
});
