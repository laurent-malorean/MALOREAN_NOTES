import { expect, type Page, test } from "@playwright/test";
import { expectNoForeignText, foreignTexts } from "./foreign-texts";
import { waitForNote } from "./journey";
import { AUTOMATIC, LANGUAGE_NAMES, LANGUAGES, type Language } from "./languages";

// Les écrans principaux dans chaque langue ajoutée au français et à l'anglais (spécification multilingue, étapes 3 et 4) :
// réglages, menus, création de chaque type de contenu, une erreur, une date. Chaque écran est lu en entier ; le parcours
// échoue s'il y trouve un texte d'une autre langue du catalogue.

async function launch(page: Page, language: Language) {
  const { notes } = language;
  const params = new URLSearchParams({
    notes: JSON.stringify({
      [`${notes.first.toLowerCase()}.md`]: {
        content: `# ${notes.first}\n\n${notes.firstText}`,
        modified: 30,
      },
      [`${notes.folder}/${notes.second.toLowerCase()}.md`]: {
        content: `# ${notes.second}\n\n${notes.secondText}`,
        modified: 20,
      },
    }),
    folders: JSON.stringify([notes.folder]),
    remembered: "1",
  });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, notes.first);
}

const menu = (page: Page) => page.getByRole("menu");
const anyCase = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

/** Ce qui change d'une langue à l'autre dans les parcours : le contrôle d'un texte étranger, le bouton « + », les réglages. */
function screens(language: Language) {
  return {
    noForeign: (page: Page, where: string) => expectNoForeignText(page, language.code, where),
    chevron: (page: Page) => page.getByRole("button", { name: language.newContent }),
    settingsButton: (page: Page) =>
      page.getByRole("button", { name: language.settings, exact: true }),
  };
}

function mainScreens(language: Language) {
  const { noForeign, settingsButton } = screens(language);
  test("le contrôle du parcours sait ce qu'est un texte d'une autre langue : il en connaît des centaines", () => {
    const known = foreignTexts(language.code);
    expect(known.size).toBeGreaterThan(1000);
    expect(known.get("Réglages")).toBe("fr:commun-reglages");
    expect(known.get("Settings")).toBe("en:commun-reglages");
    expect(known.get("Fermer")).toBe("fr:commun-fermer");
    // Un texte de la langue elle-même, même écrit pareil dans une autre, n'est pas étranger.
    expect(known.has(language.settings)).toBe(false);
    expect(known.has("Canvas")).toBe(false);
  });

  test("l'écran principal, sans un mot d'une autre langue", async ({ page }) => {
    await launch(page, language);
    await expect(page.locator("html")).toHaveAttribute("lang", language.code);
    await expect(settingsButton(page)).toBeVisible();
    await expect(page.getByRole("button", { name: language.trash })).toBeVisible();
    await noForeign(page, "écran principal");
  });

  test("les réglages, catégorie par catégorie", async ({ page }) => {
    await launch(page, language);
    await settingsButton(page).click();
    const settings = page.getByRole("dialog", { name: language.settings });
    const tabs = settings.getByRole("tab");
    await expect(tabs).toHaveText([...language.tabs]);
    const count = await tabs.count();
    for (let index = 0; index < count; index += 1) {
      await tabs.nth(index).click();
      await noForeign(page, `réglages, catégorie ${index + 1}`);
    }
    await tabs.first().click();
    await expect(settings.getByRole("combobox", { name: language.languageField })).toHaveValue(
      "auto",
    );
    await expect(settings.locator("#setting-interfaceLanguage option")).toHaveText([
      AUTOMATIC[language.code] ?? "",
      ...LANGUAGE_NAMES,
    ]);
  });
}

function menusAndErrors(language: Language) {
  const { noForeign, chevron } = screens(language);
  test("les menus : création, dossier, note", async ({ page }) => {
    await launch(page, language);
    await chevron(page).click();
    await expect(menu(page).locator(".context-menu-label")).toHaveText([...language.creation]);
    await expect(menu(page).getByRole("menuitem").nth(1)).toContainText(`Cmd+${language.shift}+N`);
    await noForeign(page, "menu de création");
    await page.keyboard.press("Escape");

    await page
      .locator(".folder-item", { hasText: language.notes.folder })
      .click({ button: "right" });
    await noForeign(page, "menu d'un dossier");
    await page.keyboard.press("Escape");

    await page.locator(".folder-item", { hasText: language.notes.folder }).click();
    await page.locator(".note-item", { hasText: language.notes.second }).click({ button: "right" });
    await noForeign(page, "menu d'une note");
    await page.keyboard.press("Escape");

    await page.keyboard.press("Meta+Shift+P");
    await expect(page.getByRole("dialog", { name: language.palette })).toBeVisible();
    await noForeign(page, "palette de commandes");
    await page.keyboard.press("Escape");
  });

  test("une erreur est dite dans la langue", async ({ page }) => {
    await launch(page, language);
    await chevron(page).click();
    await menu(page).getByRole("menuitem", { name: language.creation[1] }).click();
    await expect(page.locator(".status")).toContainText(language.noTemplates);
    await noForeign(page, "message d'erreur");
  });

  test("une date est écrite comme la langue l'écrit", async ({ page }) => {
    await launch(page, language);
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+Shift+D");
    const text = (await page.locator(".cm-content").innerText()).replaceAll("\n", " ");
    expect(text).toMatch(language.date);
  });
}

function creations(language: Language) {
  const { noForeign, chevron } = screens(language);
  test("la création de chaque type de contenu", async ({ page }) => {
    await launch(page, language);
    const [note, , notebookEntry, mindMap, canvasEntry, crm, agenda] = language.creation;
    const [canvasName, mindMapName, crmName, notebookName, agendaName] = language.names;
    const create = async (entry: string, name: string) => {
      await chevron(page).click();
      await menu(page).getByRole("menuitem", { name: entry }).click();
      const dialog = page.getByRole("dialog", { name: anyCase(entry) });
      await expect(dialog).toBeVisible();
      await noForeign(page, `fenêtre « ${entry} »`);
      await dialog.getByRole("textbox").fill(name);
      await dialog.getByRole("button", { name: language.create }).click();
    };
    await create(canvasEntry, canvasName);
    await expect(page.locator(".canvas-view")).toBeVisible();
    await noForeign(page, "canvas");

    await create(mindMap, mindMapName);
    await expect(page.locator(".mind-map")).toBeVisible();
    await noForeign(page, "carte mentale");

    await create(crm, crmName);
    await expect(page.locator(".crm")).toBeVisible();
    await noForeign(page, "CRM");

    await create(notebookEntry, notebookName);
    await noForeign(page, "cahier de recherche");

    await create(agenda, agendaName);
    await noForeign(page, "agenda 12");

    const before = await page.locator(".note-item").count();
    await chevron(page).click();
    await menu(page).getByRole("menuitem", { name: note, exact: true }).click();
    await expect(page.locator(".note-item")).toHaveCount(before + 1);
    await noForeign(page, "nouvelle note");
  });
}

for (const language of LANGUAGES) {
  test.describe(language.code, () => {
    test.use({ locale: language.macs[0] });
    mainScreens(language);
    menusAndErrors(language);
    creations(language);
  });
}
