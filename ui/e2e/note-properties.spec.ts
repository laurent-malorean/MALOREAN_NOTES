import { expect, test } from "@playwright/test";
import { waitForNote } from "./journey";

// L'en-tête YAML d'une note n'est pas montré : une ligne « Propriétés » le remplace, qu'un clic déplie (fiche 0131).
const NOTES = {
  "idees.md": {
    content: "---\ntags:\n  - labo\npinned: true\n---\n# Idées\n\nUn texte.\n\nAutre ligne.",
    modified: 30,
  },
  "courses.md": { content: "# Courses\n\n- lait", modified: 20 },
};

async function open(page: import("@playwright/test").Page, title: string) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Idées");
  if (title !== "Idées") await page.locator(".note-item", { hasText: title }).click();
}

test("une note avec un en-tête le montre replié sur « Propriétés » ; un clic le déplie, un autre le replie", async ({
  page,
}) => {
  await open(page, "Idées");
  const line = page.locator(".properties-line");
  await expect(line).toHaveText("▸ Propriétés");
  await expect(page.locator(".cm-content")).not.toContainText("pinned: true");
  await expect(page.locator(".cm-content")).toContainText("Un texte.");
  await line.click();
  await expect(line).toHaveText("▾ Propriétés");
  await expect(page.locator(".cm-content")).toContainText("pinned: true");
  await line.click();
  await expect(page.locator(".cm-content")).not.toContainText("pinned: true");
});

test("taper dans la note ne touche pas l'en-tête replié, et le fichier le garde", async ({
  page,
}) => {
  await open(page, "Idées");
  await page.locator(".cm-line", { hasText: "Autre ligne." }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Suite.");
  await expect
    .poll(() => page.evaluate(() => window.backend.notes["idees.md"]?.content))
    .toBe("---\ntags:\n  - labo\npinned: true\n---\n# Idées\n\nUn texte.\n\nAutre ligne. Suite.");
});

test("une note sans en-tête n'a pas de ligne « Propriétés »", async ({ page }) => {
  await open(page, "Courses");
  await expect(page.locator(".cm-content")).toContainText("Courses");
  await expect(page.locator(".properties-line")).toHaveCount(0);
});

test("un clic sur une ligne du texte y place le curseur : la ligne « Propriétés » ne décale rien", async ({
  page,
}) => {
  await open(page, "Idées");
  await expect(page.locator(".properties-line")).toBeVisible();
  await page.locator(".cm-line", { hasText: "Un texte." }).click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await expect
    .poll(() => page.evaluate(() => window.backend.notes["idees.md"]?.content))
    .toBe("---\ntags:\n  - labo\npinned: true\n---\n# Idées\n\nUn texte.!\n\nAutre ligne.");
});
