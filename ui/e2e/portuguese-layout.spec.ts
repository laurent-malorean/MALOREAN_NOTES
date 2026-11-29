import { type Page, test } from "@playwright/test";
import { CLAUDE_UNAVAILABLE } from "./fake-claude";
import { waitForNote } from "./journey";
import { expectNoOverflow } from "./layout-overflow";

// Le portugais est la langue la plus longue du catalogue (spécification multilingue, étape 3) : aucun texte coupé ni
// débordant dans les réglages, la barre du haut, les menus, les fenêtres et la colonne Claude, à la plus petite fenêtre
// (900 de large) comme à une grande.

test.use({ locale: "pt-BR" });

const NOTES = {
  "compras.md": { content: "# Compras\n\npão", modified: 30 },
  "Projetos/ideias.md": { content: "# Ideias\n\nescrever", modified: 20 },
};
const SIZES = [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
];

async function launch(page: Page, size: { width: number; height: number }, extra = {}) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Projetos"]),
    remembered: "1",
    connection: "key",
    ...extra,
  });
  await page.setViewportSize(size);
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Compras");
}

const claudeButton = (page: Page) => page.getByRole("button", { name: "Claude", exact: true });
const column = (page: Page) => page.getByRole("region", { name: "Claude Code" });

for (const size of SIZES) {
  test.describe(`fenêtre de ${size.width} sur ${size.height}`, () => {
    test("la barre du haut et l'écran principal", async ({ page }) => {
      await launch(page, size);
      await expectNoOverflow(page, "écran principal");
    });

    test("les réglages, onglet par onglet", async ({ page }) => {
      await launch(page, size);
      await page.getByRole("button", { name: "Ajustes", exact: true }).click();
      const tabs = page.getByRole("dialog", { name: "Ajustes" }).getByRole("tab");
      const count = await tabs.count();
      for (let index = 0; index < count; index += 1) {
        await tabs.nth(index).click();
        await expectNoOverflow(page, `réglages, onglet ${index + 1}`);
      }
    });

    test("les menus, la palette et la fenêtre d'un nouveau contenu", async ({ page }) => {
      await launch(page, size);
      await page.getByRole("button", { name: "Novo conteúdo" }).click();
      await expectNoOverflow(page, "menu de création");
      await page.getByRole("menuitem", { name: "Mapa mental" }).click();
      await expectNoOverflow(page, "fenêtre de nom d'une carte mentale");
      await page.keyboard.press("Escape");
      await page.locator(".folder-item", { hasText: "Projetos" }).click({ button: "right" });
      await expectNoOverflow(page, "menu d'un dossier");
      await page.keyboard.press("Escape");
      await page.locator(".note-item", { hasText: "Compras" }).click({ button: "right" });
      await expectNoOverflow(page, "menu d'une note");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Meta+Shift+P");
      await expectNoOverflow(page, "palette de commandes");
    });

    test("la colonne Claude : vide, avec une conversation, avec son compte, indisponible", async ({
      page,
    }) => {
      await launch(page, size, { claudeAgents: "1" });
      await claudeButton(page).click();
      await expectNoOverflow(page, "colonne Claude, vide");
      await column(page).locator(".claude-account-summary").click();
      await expectNoOverflow(page, "colonne Claude, compte ouvert");
      const input = column(page).getByRole("textbox");
      await input.fill("Conte os artigos");
      await input.press("Enter");
      await column(page).locator(".claude-summary").waitFor();
      await expectNoOverflow(page, "colonne Claude, après une réponse");
      await column(page).getByText("Mapa de agentes").click();
      await expectNoOverflow(page, "colonne Claude, carte des agents");
    });

    for (const state of Object.keys(CLAUDE_UNAVAILABLE)) {
      test(`la colonne Claude quand Claude Code est indisponible (${state})`, async ({ page }) => {
        await launch(page, size, { claude: state });
        await claudeButton(page).click();
        await expectNoOverflow(page, `colonne Claude, Claude Code indisponible (${state})`);
      });
    }
  });
}
