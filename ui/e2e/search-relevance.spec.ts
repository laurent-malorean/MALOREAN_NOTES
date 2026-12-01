// La pertinence de la recherche par le sens (fiche 0143) : « CRM » tapé sur un espace où aucune fiche ne parle de CRM
// ne remplit pas la liste de fiches (Rust écarte les fiches sans texte ; le faux Rust applique la même règle), la
// section du sens dit « Rien de proche », un extrait vide n'a pas de guillemets, le plafond de 100 résultats est dit.
import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

const FICHES = 120;
const NOTES = {
  "Courses.md": { content: "# Courses\n\nacheter du pain et du lait", modified: FICHES + 5 },
  "Tarte.md": { content: "# Tarte\n\npommes, sucre et beurre", modified: FICHES + 4 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["CRM", "CRM/interne", "CRM/interne/actions"]),
    remembered: "1",
    meaning: "ready",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
}

const field = (page: Page) => page.getByRole("searchbox", { name: "Rechercher" });
const meaning = (page: Page) => page.locator(".search-meaning");

test("« CRM » sur un espace où des fiches du CRM n'ont que leur titre ne remplit pas la liste", async ({
  page,
}) => {
  await launch(page);
  await page.evaluate((count) => {
    for (let i = 0; i < count; i += 1)
      window.backend.notes[`CRM/interne/actions/fiche-${i}.md`] = {
        content: `# Fiche ${i}\n`,
        modified: i + 1,
      };
  }, FICHES);
  await field(page).fill("CRM");
  await expect(page.locator(".search-words .search-message")).toHaveText("Aucune note trouvée");
  await expect(meaning(page).locator(".search-nothing-close")).toHaveText(
    "Rien de proche par le sens",
  );
  await expect(meaning(page).locator(".search-section-title")).toHaveText("Proche par le sens");
  await expect(meaning(page).locator(".search-result")).toHaveCount(0);
  await expect(page.locator(".search-chip")).toHaveCount(0);
  await expect(page.locator(".search-cap")).toHaveCount(0);
});

test("une recherche dont les mots trouvent tout ce que le sens propose dit aussi que rien n'est plus proche", async ({
  page,
}) => {
  await launch(page);
  await field(page).fill("pain");
  await expect(page.locator(".search-words .search-result .note-title")).toHaveText(["Courses"]);
  await expect(meaning(page).locator(".search-nothing-close")).toHaveText(
    "Rien de proche par le sens",
  );
  await field(page).fill("dessert");
  await expect(meaning(page).locator(".search-result .note-title")).toHaveText(["Tarte"]);
  await expect(meaning(page).locator(".search-section-title")).toHaveText(
    "Proche par le sens1 de plus",
  );
});

test("un extrait vide ne montre pas de guillemets vides", async ({ page }) => {
  await launch(page);
  await page.evaluate(() => (window.backend.meaning.blankExcerpts = true));
  await field(page).fill("dessert");
  const result = meaning(page).locator(".search-result");
  await expect(result).toHaveCount(1);
  await expect(result).not.toContainText("«");
  await expect(result.locator(".search-excerpt")).toHaveCount(0);
  await expect(result.locator(".note-title")).toHaveText("Tarte");
});

test("le plafond de 100 résultats est dit sous la section coupée, et seulement alors", async ({
  page,
}) => {
  await launch(page);
  await page.evaluate((count) => {
    for (let i = 0; i < count; i += 1)
      window.backend.notes[`richesse-${i}.md`] = {
        content: `# Richesse ${i}\n\nLa richesse des nations, passage ${i}.`,
        modified: i + 1,
      };
  }, FICHES);
  await field(page).fill("richesse");
  const words = page.locator(".search-words");
  await expect(words.locator(".search-result")).toHaveCount(100);
  await expect(words.locator(".search-cap")).toHaveText(
    "100 premiers résultats : précisez la recherche",
  );
  await field(page).fill("richesse des nations, passage 11");
  await expect(words.locator(".search-result")).not.toHaveCount(0);
  await expect(words.locator(".search-cap")).toHaveCount(0);
});
