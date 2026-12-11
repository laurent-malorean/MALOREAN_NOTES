// IN/OUT (spécification `doc/specs/in-out.md`), à la souris et au clavier : l'entrée de la barre latérale ouvre les
// réglages tant qu'il n'est pas activé, puis l'écran ; ajouter, modifier, filtrer, changer de période, supprimer ; une
// note qui s'ouvre (ici par la recherche, la liste des notes étant effacée) ou un clic sur un dossier ferme l'écran. Rust est remplacé par le faux (mois courant : novembre 2026).
import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

const NOTES = { "courses.md": { content: "# Courses\n- pain", modified: 60 } };

async function launch(page: Page, size = { width: 1500, height: 900 }) {
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
  await page.setViewportSize(size);
}

const entry = (page: Page) => page.locator(".folders").getByRole("button", { name: "IN/OUT" });
const screen = (page: Page) => page.getByRole("region", { name: "IN/OUT" });
const window = (page: Page) => page.getByRole("dialog");

async function activate(page: Page) {
  await entry(page).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await expect(settings.getByRole("tab", { name: "IN/OUT" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await settings.getByRole("checkbox", { name: "Activer l'IN/OUT" }).check();
  await settings.getByRole("button", { name: "Fermer" }).click();
  await entry(page).click();
  await expect(screen(page)).toBeVisible();
}

async function add(page: Page, kind: "IN" | "OUT", title: string, size: string) {
  await screen(page)
    .getByRole("button", { name: `+ ${kind}` })
    .first()
    .click();
  await expect(window(page)).toBeVisible();
  await expect(window(page).getByRole("textbox", { name: "Titre" })).toBeFocused();
  await page.keyboard.type(title);
  await window(page)
    .getByRole("radio", { name: new RegExp(`^${size}`) })
    .click();
  await window(page).getByRole("button", { name: "Ajouter" }).click();
  await expect(window(page)).toBeHidden();
}

test("pas activé, l'entrée ouvre les réglages ; activé, l'écran montre ce qu'on ajoute", async ({
  page,
}) => {
  await launch(page);
  await activate(page);
  await expect(screen(page).getByText("Aucun IN ni OUT", { exact: false })).toBeVisible();
  await add(page, "IN", "Lire un livre", "LARGE");
  await add(page, "OUT", "Écrire un article", "SMALL");
  const tiles = screen(page).locator(".in-out-tile-value");
  await expect(tiles).toHaveText(["10", "1"]);
  await expect(screen(page).locator(".in-out-balance")).toContainText("91 % IN");
  await expect(screen(page).locator(".in-out-row")).toHaveCount(2);
  await expect(page.locator(".notes-panel")).toBeHidden();
  await expect(page.locator(".folders .selected")).toHaveCount(2);
  await expect(entry(page)).toHaveCSS("font-weight", "600");
  await page.locator(".folders-list .folder-item").first().click();
  await expect(screen(page)).toBeHidden();
  await expect(page.locator(".notes-panel")).toBeVisible();
  await entry(page).click();
  await expect(screen(page)).toBeVisible();

  await screen(page)
    .getByRole("radiogroup", { name: "Filtre de la liste" })
    .getByRole("radio", { name: "OUT" })
    .click();
  await expect(screen(page).locator(".in-out-row")).toHaveCount(1);
  await expect(tiles).toHaveText(["10", "1"]);
});

test("modifier, supprimer, changer de période ; une note qui s'ouvre ferme l'écran", async ({
  page,
}) => {
  await launch(page);
  await activate(page);
  await add(page, "IN", "Lire un article", "SMALL");
  await screen(page).locator(".in-out-row").first().click();
  await expect(window(page).getByRole("heading", { name: "Modifier un IN" })).toBeVisible();
  await window(page)
    .getByRole("radio", { name: /^MEDIUM/ })
    .click();
  await page.keyboard.press("Meta+Enter");
  await expect(window(page)).toBeHidden();
  await expect(screen(page).locator(".in-out-tile-value").first()).toHaveText("3");

  await screen(page).getByRole("radio", { name: "3 mois" }).click();
  await expect(screen(page).locator(".in-out-range")).toContainText("septembre 2026");
  await screen(page).locator(".in-out-row").first().click();
  await window(page).getByRole("button", { name: "Supprimer" }).click();
  await expect(screen(page).locator(".in-out-row")).toHaveCount(0);

  await page.locator("input.search-field").fill("pain");
  await page.locator(".search-words .search-result", { hasText: "Courses" }).click();
  await expect(screen(page)).toBeHidden();
  await expect(page.locator(".notes-panel")).toBeVisible();
  await expect(entry(page)).not.toHaveAttribute("aria-current", "page");
});

for (const size of [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
]) {
  test(`l'écran tient dans une fenêtre de ${size.width}×${size.height}`, async ({ page }) => {
    await launch(page, size);
    await activate(page);
    await add(page, "IN", "Un titre assez long pour remplir toute la ligne de la liste", "SMALL");
    for (const part of [".in-out-band", ".in-out-figures", ".in-out-row"]) {
      const overflow = await screen(page)
        .locator(part)
        .first()
        .evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow, part).toBeLessThanOrEqual(1);
    }
    await screen(page).getByRole("button", { name: "+ OUT" }).first().click();
    await expect(window(page).getByRole("button", { name: "Annuler" })).toBeInViewport();
  });
}
