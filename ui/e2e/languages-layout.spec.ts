import { type Page, test } from "@playwright/test";
import { CLAUDE_UNAVAILABLE } from "./fake-claude";
import { waitForNote } from "./journey";
import { LANGUAGES, type Language } from "./languages";
import { expectNoOverflow } from "./layout-overflow";

// Les langues plus longues que le français et l'anglais (spécification multilingue, étapes 3 et 4 : le portugais, puis
// l'allemand, la plus longue) : aucun texte coupé ni débordant dans les réglages, la barre du haut, les menus, les fenêtres
// et la colonne Claude, à la plus petite fenêtre (900 de large) comme à une grande.

const SIZES = [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
];

async function launch(
  page: Page,
  language: Language,
  size: { width: number; height: number },
  extra = {},
) {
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
    connection: "key",
    ...extra,
  });
  await page.setViewportSize(size);
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, notes.first);
}

const claudeButton = (page: Page) => page.getByRole("button", { name: "Claude", exact: true });
const column = (page: Page) => page.getByRole("region", { name: "Claude Code" });

type Size = { width: number; height: number };

function barAndSettings(language: Language, size: Size) {
  test("la barre du haut et l'écran principal", async ({ page }) => {
    await launch(page, language, size);
    await expectNoOverflow(page, "écran principal");
  });

  test("les réglages, catégorie par catégorie", async ({ page }) => {
    await launch(page, language, size);
    await page.getByRole("button", { name: language.settings, exact: true }).click();
    const tabs = page.getByRole("dialog", { name: language.settings }).getByRole("tab");
    const count = await tabs.count();
    for (let index = 0; index < count; index += 1) {
      await tabs.nth(index).click();
      await expectNoOverflow(page, `réglages, catégorie ${index + 1}`);
    }
  });

  test("les menus, la palette et la fenêtre d'un nouveau contenu", async ({ page }) => {
    await launch(page, language, size);
    await page.getByRole("button", { name: language.newContent }).click();
    await expectNoOverflow(page, "menu de création");
    await page.getByRole("menuitem", { name: language.creation[3] }).click();
    await expectNoOverflow(page, "fenêtre de nom d'une carte mentale");
    await page.keyboard.press("Escape");
    await page
      .locator(".folder-item", { hasText: language.notes.folder })
      .click({ button: "right" });
    await expectNoOverflow(page, "menu d'un dossier");
    await page.keyboard.press("Escape");
    await page.locator(".note-item", { hasText: language.notes.first }).click({ button: "right" });
    await expectNoOverflow(page, "menu d'une note");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Meta+Shift+P");
    await expectNoOverflow(page, "palette de commandes");
  });
}

function claudeColumn(language: Language, size: Size) {
  test("la colonne Claude : vide, avec une conversation, avec son compte", async ({ page }) => {
    await launch(page, language, size, { claudeAgents: "1" });
    await claudeButton(page).click();
    await expectNoOverflow(page, "colonne Claude, vide");
    await column(page).locator(".claude-account-toggle").click();
    await expectNoOverflow(page, "colonne Claude, compte ouvert");
    await page.keyboard.press("Escape");
    const input = column(page).getByRole("textbox");
    await input.fill(language.question);
    await input.press("Enter");
    await column(page).locator(".claude-summary").waitFor();
    await expectNoOverflow(page, "colonne Claude, après une réponse");
    await column(page).getByText(language.agentMap).click();
    await expectNoOverflow(page, "colonne Claude, carte des agents");
  });

  for (const state of Object.keys(CLAUDE_UNAVAILABLE)) {
    test(`la colonne Claude quand Claude Code est indisponible (${state})`, async ({ page }) => {
      await launch(page, language, size, { claude: state });
      await claudeButton(page).click();
      await expectNoOverflow(page, `colonne Claude, Claude Code indisponible (${state})`);
    });
  }
}

for (const language of LANGUAGES) {
  test.describe(language.code, () => {
    test.use({ locale: language.macs[0] });
    for (const size of SIZES) {
      test.describe(`fenêtre de ${size.width} sur ${size.height}`, () => {
        barAndSettings(language, size);
        claudeColumn(language, size);
      });
    }
  });
}
