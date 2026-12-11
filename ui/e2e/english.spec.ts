import { expect, type Page, test } from "@playwright/test";
import { expectNoFrench, frenchOnlyTexts } from "./french-texts";
import { waitForNote } from "./journey";
import { LANGUAGE_NAMES } from "./languages";

// Les écrans principaux en anglais (fiche 0122) : réglages, menus, création de chaque type de contenu, une erreur, une
// date. Chaque écran est lu en entier ; le parcours échoue s'il y trouve un texte français connu du catalogue `fr`.

test.use({ locale: "en-US" });

const NOTES = {
  "groceries.md": { content: "# Groceries\n\nbread", modified: 30 },
  "Projects/ideas.md": { content: "# Ideas\n\nwrite", modified: 20 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Projects"]),
    remembered: "1",
  });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Groceries");
}

const chevron = (page: Page) => page.getByRole("button", { name: "New content" });
const menu = (page: Page) => page.getByRole("menu");

test("le contrôle du parcours sait ce qu'est un texte français : il en connaît des centaines", () => {
  const known = frenchOnlyTexts();
  expect(known.size).toBeGreaterThan(500);
  expect(known.get("Réglages")).toBe("commun-reglages");
  expect(known.get("Fermer")).toBe("commun-fermer");
});

test("l'écran principal, sans un mot de français", async ({ page }) => {
  await launch(page);
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Trash" })).toBeVisible();
  await expectNoFrench(page, "écran principal");
});

test("les réglages, catégorie par catégorie", async ({ page }) => {
  await launch(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  const tabs = settings.getByRole("tab");
  await expect(tabs).toHaveText([
    "View",
    "Writing",
    "Favorites",
    "IN/OUT",
    "Inbox",
    "Voice Input",
    "Technical Log",
    "Claude",
    "Codex",
    "Index",
    "Connect an AI",
  ]);
  const count = await tabs.count();
  for (let index = 0; index < count; index += 1) {
    await tabs.nth(index).click();
    await expectNoFrench(page, `réglages, catégorie ${index + 1}`);
  }
  await tabs.first().click();
  await expect(settings.getByRole("combobox", { name: "Interface language" })).toHaveValue("auto");
  await expect(settings.locator("#setting-interfaceLanguage option")).toHaveText([
    "Automatic",
    ...LANGUAGE_NAMES,
  ]);
});

test("les menus : création, dossier, note", async ({ page }) => {
  await launch(page);
  await chevron(page).click();
  await expect(menu(page).locator(".context-menu-label")).toHaveText([
    "Note",
    "Note from a Template",
    "Research Notebook",
    "Mind Map",
    "Canvas",
    "CRM",
    "Agenda 12",
  ]);
  // Le raccourci dit Shift, pas Maj.
  await expect(menu(page).getByRole("menuitem").nth(1)).toContainText("Cmd+Shift+N");
  await expectNoFrench(page, "menu de création");
  await page.keyboard.press("Escape");

  await page.locator(".folder-item", { hasText: "Projects" }).click({ button: "right" });
  await expectNoFrench(page, "menu d'un dossier");
  await page.keyboard.press("Escape");

  await page.locator(".folder-item", { hasText: "Projects" }).click();
  await page.locator(".note-item", { hasText: "Ideas" }).click({ button: "right" });
  await expectNoFrench(page, "menu d'une note");
  await page.keyboard.press("Escape");

  await page.keyboard.press("Meta+Shift+P");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
  await expectNoFrench(page, "palette de commandes");
  await page.keyboard.press("Escape");
});

test("la création de chaque type de contenu", async ({ page }) => {
  await launch(page);
  const create = async (entry: string, dialogName: RegExp, name: string) => {
    await chevron(page).click();
    await menu(page).getByRole("menuitem", { name: entry }).click();
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toBeVisible();
    await expectNoFrench(page, `fenêtre « ${entry} »`);
    await dialog.getByRole("textbox").fill(name);
    await dialog.getByRole("button", { name: "Create" }).click();
  };
  await create("Canvas", /canvas/i, "Plan board");
  await expect(page.locator(".canvas-view")).toBeVisible();
  await expectNoFrench(page, "canvas");

  await create("Mind Map", /mind map/i, "Ideas map");
  await expect(page.locator(".mind-map")).toBeVisible();
  await expectNoFrench(page, "carte mentale");

  await create("CRM", /CRM/, "Sales CRM");
  await expect(page.locator(".crm")).toBeVisible();
  await expectNoFrench(page, "CRM");

  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Research Notebook" }).click();
  const notebook = page.getByRole("dialog", { name: /notebook/i });
  await expect(notebook).toBeVisible();
  await expectNoFrench(page, "cahier de recherche, fenêtre de nom");
  await notebook.getByRole("textbox").fill("Lab notebook");
  await notebook.getByRole("button", { name: "Create" }).click();
  await expectNoFrench(page, "cahier de recherche");

  await create("Agenda 12", /agenda 12/i, "Trade shows");
  await expectNoFrench(page, "agenda 12");

  const before = await page.locator(".note-item").count();
  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Note", exact: true }).click();
  await expect(page.locator(".note-item")).toHaveCount(before + 1);
  await expectNoFrench(page, "nouvelle note");
});

test("une erreur est dite en anglais", async ({ page }) => {
  await launch(page);
  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Note from a Template" }).click();
  await expect(page.locator(".status")).toContainText("No templates folder");
  await expectNoFrench(page, "message d'erreur");
});

test("une date est écrite à l'anglaise", async ({ page }) => {
  await launch(page);
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+Shift+D");
  const text = (await page.locator(".cm-content").innerText()).replaceAll("\n", " ");
  expect(text).toMatch(
    /(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(st|nd|rd|th)?,? \d{4}/,
  );
});
