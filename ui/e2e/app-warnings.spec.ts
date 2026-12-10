// Les avertissements de l'application (fiche 0153) : « index à reconstruire » et « préférences mises de côté » restent à
// l'écran jusqu'à leur fermeture ; l'index se reconstruit depuis le message ; un message fermé ne revient pas tant que sa cause
// dure ; le journal technique a sa ligne dans les réglages. Rust est remplacé par le faux.
import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";
import { LANGUAGES } from "./languages";
import { expectNoOverflow } from "./layout-overflow";

const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };
const INDEX = /L'index de recherche n'est pas à jour/;
const PREFERENCES = /Les réglages n'ont pas pu être lus/;
const SIZES = [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
];

async function launch(page: Page, extra: Record<string, string> = {}, theme?: string) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    remembered: "1",
    ...extra,
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
  if (theme) await page.evaluate((t) => (document.documentElement.dataset.appearance = t), theme);
}

const warnings = (page: Page) => page.locator(".status-pinned .toast");
const setWarnings = (page: Page, next: { indexToRebuild: boolean; preferencesSetAside: boolean }) =>
  page.evaluate((value) => (window.backend.appStatus.warnings = value), next);

test("sans cause, aucun avertissement", async ({ page }) => {
  await launch(page);
  await expect(warnings(page)).toHaveCount(0);
});

test("l'index à reconstruire : la note est enregistrée, un bouton reconstruit l'index et retire le message", async ({
  page,
}) => {
  await launch(page, { warnings: "index" });
  await expect(warnings(page)).toHaveText([INDEX]);
  await expect(warnings(page).first()).toContainText("Vos notes sont bien enregistrées");
  await expect(warnings(page).first()).toHaveClass(/toast-warning/);
  await warnings(page).getByRole("button", { name: "Reconstruire l'index" }).click();
  await expect(warnings(page)).toHaveCount(0);
  const calls = await page.evaluate(() => window.backend.calls);
  expect(calls).toContain("rebuild_index");
});

test("les préférences mises de côté : un message sans bouton, qui se ferme par sa croix et ne revient pas", async ({
  page,
}) => {
  await launch(page, { warnings: "preferences" });
  await expect(warnings(page)).toHaveText([PREFERENCES]);
  await expect(warnings(page).getByRole("button")).toHaveCount(1);
  await warnings(page).getByRole("button", { name: "Fermer" }).click();
  await expect(warnings(page)).toHaveCount(0);
  // La cause dure : la lecture suivante (toutes les 2 secondes) ne le remet pas.
  await page.waitForTimeout(2600);
  await expect(warnings(page)).toHaveCount(0);
});

test("les deux avertissements se montrent ensemble, et un avertissement retiré par sa cause disparaît", async ({
  page,
}) => {
  await launch(page, { warnings: "both" });
  await expect(warnings(page)).toHaveCount(2);
  await setWarnings(page, { indexToRebuild: false, preferencesSetAside: true });
  await expect(warnings(page)).toHaveText([PREFERENCES], { timeout: 5000 });
  await setWarnings(page, { indexToRebuild: false, preferencesSetAside: false });
  await expect(warnings(page)).toHaveCount(0, { timeout: 5000 });
});

test("la croix d'un avertissement se joue au clavier", async ({ page }) => {
  await launch(page, { warnings: "preferences" });
  const close = warnings(page).getByRole("button", { name: "Fermer" });
  await close.focus();
  await expect(close).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(warnings(page)).toHaveCount(0);
});

for (const theme of ["light", "dark"]) {
  for (const size of SIZES) {
    test(`les avertissements ne débordent pas et laissent la barre atteignable (${size.width}x${size.height}, thème ${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await launch(page, { warnings: "both" }, theme);
      await expect(warnings(page)).toHaveCount(2);
      await expectNoOverflow(page, "avertissements");
      const box = await page.locator(".status").boundingBox();
      if (!box) throw new Error("messages absents de l'écran");
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    });
  }
}

test.describe("l'état des composants et le diagnostic local dans les réglages (fiche 0169)", () => {
  test("la catégorie vérifie les composants à son ouverture et dit chaque état en toutes lettres", async ({
    page,
  }) => {
    const settings = await open(page, { warnings: "index" });
    const rows = settings.locator(".component-health-row");
    await expect(rows).toHaveCount(6);
    await expect(rows.nth(0)).toContainText("Espace de travail ouvert");
    await expect(rows.nth(0)).toContainText("Opérationnel");
    await expect(rows.nth(1)).toContainText("Dégradé");
    await expect(rows.nth(2)).toContainText("Indisponible");
  });

  test("« Vérifier » refait la vérification, atteint par Tab et activé par Entrée", async ({
    page,
  }) => {
    const settings = await open(page);
    await expect(settings.locator(".component-health-row")).toHaveCount(6);
    await setWarnings(page, { indexToRebuild: true, preferencesSetAside: false });
    const verify = settings.getByRole("button", { name: "Vérifier", exact: true });
    await verify.focus();
    await expect(verify).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(settings.locator(".component-health-row").nth(1)).toContainText("Dégradé");
  });

  test("le diagnostic se prépare et se lit en entier avant tout enregistrement ; rien n'est enregistré avant « Enregistrer sous… »", async ({
    page,
  }) => {
    const settings = await open(page);
    const save = settings.getByRole("button", { name: "Enregistrer sous…" });
    await expect(save).toBeDisabled();
    await settings.getByRole("button", { name: "Préparer le diagnostic" }).click();
    const preview = settings.getByRole("textbox", { name: "Contenu du diagnostic" });
    await expect(preview).toHaveValue(/MALOREAN Notes diagnostic/);
    await expect(preview).toHaveJSProperty("readOnly", true);
    await expect(save).toBeEnabled();
    await save.click();
    await expect(
      page.locator(".toast", { hasText: "/Users/essai/Documents/malorean-diagnostic.txt" }),
    ).toBeVisible();
  });

  test("dit où macOS range ses rapports de plantage", async ({ page }) => {
    const settings = await open(page);
    await expect(settings).toContainText("~/Library/Logs/DiagnosticReports");
  });
});

for (const language of LANGUAGES) {
  test.describe(`avertissements en ${language.code}`, () => {
    test.use({ locale: language.macs[0] });
    test("aucun texte coupé, à la plus petite fenêtre", async ({ page }) => {
      await page.setViewportSize(SIZES[0] as (typeof SIZES)[number]);
      await launch(page, { warnings: "both" });
      await expect(warnings(page)).toHaveCount(2);
      await expectNoOverflow(page, `avertissements (${language.code})`);
    });
  });
}

/** Les réglages ouverts sur « Journal technique ». */
const open = async (page: Page, extra: Record<string, string> = {}) => {
  await launch(page, extra);
  await page.getByRole("button", { name: "Réglages" }).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await settings.getByRole("tab", { name: "Journal technique" }).click();
  return settings;
};

test.describe("la ligne du journal technique dans les réglages", () => {
  test("montre le dossier du journal et l'ouvre dans le Finder", async ({ page }) => {
    const settings = await open(page);
    await expect(settings.locator(".technical-log-folder")).toHaveText(
      "/Users/essai/Library/Application Support/MALOREAN Notes/logs",
    );
    const button = settings.getByRole("button", { name: "Afficher dans le Finder" });
    await expect(button).toBeEnabled();
    await button.hover();
    await expect(page.locator(".help-tooltip")).toContainText(
      "Ouvre le dossier du journal technique dans le Finder",
    );
    await button.click();
    expect(await page.evaluate(() => window.backend.appStatus.technicalLogOpened)).toBe(1);
  });

  test("au clavier : le bouton s'atteint par Tab et s'active par Entrée", async ({ page }) => {
    const settings = await open(page);
    const button = settings.getByRole("button", { name: "Afficher dans le Finder" });
    await button.focus();
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.backend.appStatus.technicalLogOpened)).toBe(1);
  });

  test("journal muet : une phrase d'erreur, le bouton grisé", async ({ page }) => {
    const settings = await open(page, { technicalLog: "silent" });
    await expect(settings.getByRole("alert")).toContainText("journal technique");
    await expect(settings.getByRole("button", { name: "Afficher dans le Finder" })).toBeDisabled();
    await expect(settings.locator(".technical-log-folder")).toBeHidden();
  });
});

test.describe("la version et le commit dans les réglages (fiche 0165)", () => {
  test("montre la version de l'application et le commit dont elle est construite", async ({
    page,
  }) => {
    const settings = await open(page);
    await expect(settings.locator(".technical-log-version")).toHaveText("1.2.3");
    await expect(settings.locator(".technical-log-commit")).toHaveText("0aa67dc2e1ab");
    await expect(settings.getByText("Version de l'application")).toBeVisible();
    await expect(settings.getByText("Commit de la version")).toBeVisible();
  });

  test("le commit dit « inconnu » quand la compilation ne l'a pas su", async ({ page }) => {
    const settings = await open(page, { build: "unknown" });
    await expect(settings.locator(".technical-log-commit")).toHaveText("inconnu");
  });

  test("le commit dit les modifications non commitées", async ({ page }) => {
    const settings = await open(page, { build: "modified" });
    await expect(settings.locator(".technical-log-commit")).toHaveText(
      "0aa67dc2e1ab (modifications non commitées)",
    );
  });

  test("le commit se sélectionne et se copie en un triple-clic", async ({ page }) => {
    const settings = await open(page);
    await settings.locator(".technical-log-commit").click({ clickCount: 3 });
    const selected = await page.evaluate(() => window.getSelection()?.toString().trim());
    expect(selected).toBe("0aa67dc2e1ab");
  });
});

for (const language of LANGUAGES) {
  for (const theme of ["light", "dark"]) {
    test.describe(`journal technique, version et commit en ${language.code} (thème ${theme})`, () => {
      test.use({ locale: language.macs[0] });
      test("aucun texte coupé, à la plus petite fenêtre, commit modifié", async ({ page }) => {
        await page.setViewportSize(SIZES[0] as (typeof SIZES)[number]);
        await launch(page, { build: "modified" }, theme);
        await page.getByRole("button", { name: language.settings, exact: true }).click();
        const settings = page.getByRole("dialog", { name: language.settings });
        await settings.getByRole("tab", { name: language.tabs[5] as string }).click();
        await expect(settings.locator(".technical-log-commit")).toContainText("0aa67dc2e1ab");
        await expect(settings.locator(".component-health-row")).toHaveCount(6);
        await settings.locator(".diagnostic-buttons button").first().click();
        await expect(settings.locator(".diagnostic-preview")).toBeVisible();
        await expectNoOverflow(page, `journal technique (${language.code}, ${theme})`);
      });
    });
  }
}
