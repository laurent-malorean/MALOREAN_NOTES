import { expect, type Page, test } from "@playwright/test";
import { waitForEmptyNote } from "./journey";

// Un titre est unique dans son dossier (fiche 0117) : une nouvelle note, un déplacement reçoivent un
// numéro ; le même titre reste permis dans deux dossiers. (Le renommage est dans rename-content.spec.ts.)

const NOTES = {
  "plan.md": { content: "# Plan\ntexte", modified: 3 },
  "Perso/plan.md": { content: "# Plan\nautre", modified: 2 },
  "Perso/budget.md": { content: "# Budget", modified: 1 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Perso", "Autre"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
}

const titles = (page: Page) => page.locator(".note-title");
const folderItem = (page: Page, name: string) => page.locator(".folder-item", { hasText: name });
const content = (page: Page, path: string) =>
  page.evaluate((p) => window.backend.notes[p]?.content ?? null, path);

test("les notes neuves d'un même dossier s'appellent Sans titre, Sans titre 2, Sans titre 3", async ({
  page,
}) => {
  await launch(page);
  await page.getByTitle("Nouvelle note").click();
  await waitForEmptyNote(page);
  await page.getByTitle("Nouvelle note").click();
  await expect(titles(page)).toContainText(["Sans titre 2"]);
  await waitForEmptyNote(page);
  await page.getByTitle("Nouvelle note").click();
  await expect(titles(page)).toContainText(["Sans titre 3"]);
  await expect(page.locator(".note-item.selected .note-title")).toHaveText("Sans titre 3");
  await expect(titles(page)).toContainText(["Sans titre"]);
});

test("une note glissée dans un dossier où son titre existe reçoit un numéro", async ({ page }) => {
  await launch(page);
  await page.locator(".note-item", { hasText: "Plan" }).dragTo(folderItem(page, "Perso"));
  await expect.poll(() => content(page, "Perso/plan-2.md")).toBe("# Plan 2\ntexte");
  expect(await content(page, "Perso/plan.md")).toBe("# Plan\nautre");
  expect(await content(page, "plan.md")).toBeNull();
});

test("le même titre reste permis dans un autre dossier", async ({ page }) => {
  await launch(page);
  await page.locator(".note-item", { hasText: "Plan" }).dragTo(folderItem(page, "Autre"));
  await expect.poll(() => content(page, "Autre/plan.md")).toBe("# Plan\ntexte");
});
