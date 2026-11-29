import { expect, type Page, test } from "@playwright/test";
import { expectNoForeignText, foreignTexts } from "./foreign-texts";
import { waitForNote } from "./journey";

// Les écrans principaux en portugais du Brésil (spécification multilingue, étape 3) : réglages, menus, création de chaque
// type de contenu, une erreur, une date. Chaque écran est lu en entier ; le parcours échoue s'il y trouve un texte français
// ou anglais connu du catalogue.

test.use({ locale: "pt-BR" });

const NOTES = {
  "compras.md": { content: "# Compras\n\npão", modified: 30 },
  "Projetos/ideias.md": { content: "# Ideias\n\nescrever", modified: 20 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Projetos"]),
    remembered: "1",
  });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Compras");
}

const noForeign = (page: Page, where: string) => expectNoForeignText(page, "pt-BR", where);
const chevron = (page: Page) => page.getByRole("button", { name: "Novo conteúdo" });
const menu = (page: Page) => page.getByRole("menu");

test("le contrôle du parcours sait ce qu'est un texte français ou anglais : il en connaît des centaines", () => {
  const known = foreignTexts("pt-BR");
  expect(known.size).toBeGreaterThan(1000);
  expect(known.get("Réglages")).toBe("fr:commun-reglages");
  expect(known.get("Settings")).toBe("en:commun-reglages");
  expect(known.get("Fermer")).toBe("fr:commun-fermer");
  expect(known.has("Status")).toBe(false);
});

test("l'écran principal, sans un mot de français ni d'anglais", async ({ page }) => {
  await launch(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("button", { name: "Ajustes", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lixeira" })).toBeVisible();
  await noForeign(page, "écran principal");
});

test("les réglages, onglet par onglet", async ({ page }) => {
  await launch(page);
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Ajustes" });
  const tabs = settings.getByRole("tab");
  await expect(tabs).toHaveText([
    "Exibição",
    "Escrita",
    "Claude",
    "Índice",
    "Entrada de voz",
    "Favoritos",
    "Conectar uma IA",
  ]);
  const count = await tabs.count();
  for (let index = 0; index < count; index += 1) {
    await tabs.nth(index).click();
    await noForeign(page, `réglages, onglet ${index + 1}`);
  }
  await tabs.first().click();
  await expect(settings.getByRole("combobox", { name: "Idioma da interface" })).toHaveValue("auto");
  await expect(settings.locator("#setting-interfaceLanguage option")).toHaveText([
    "Automático",
    "Français",
    "English",
    "Português (Brasil)",
  ]);
});

test("les menus : création, dossier, note", async ({ page }) => {
  await launch(page);
  await chevron(page).click();
  await expect(menu(page).locator(".context-menu-label")).toHaveText([
    "Nota",
    "Nota a partir de um modelo",
    "Caderno de pesquisa",
    "Mapa mental",
    "Canvas",
    "CRM",
    "Agenda 12",
  ]);
  await expect(menu(page).getByRole("menuitem").nth(1)).toContainText("Cmd+Shift+N");
  await noForeign(page, "menu de création");
  await page.keyboard.press("Escape");

  await page.locator(".folder-item", { hasText: "Projetos" }).click({ button: "right" });
  await noForeign(page, "menu d'un dossier");
  await page.keyboard.press("Escape");

  await page.locator(".folder-item", { hasText: "Projetos" }).click();
  await page.locator(".note-item", { hasText: "Ideias" }).click({ button: "right" });
  await noForeign(page, "menu d'une note");
  await page.keyboard.press("Escape");

  await page.keyboard.press("Meta+Shift+P");
  await expect(page.getByRole("dialog", { name: "Paleta de comandos" })).toBeVisible();
  await noForeign(page, "palette de commandes");
  await page.keyboard.press("Escape");
});

test("la création de chaque type de contenu", async ({ page }) => {
  await launch(page);
  const create = async (entry: string, dialogName: RegExp, name: string) => {
    await chevron(page).click();
    await menu(page).getByRole("menuitem", { name: entry }).click();
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toBeVisible();
    await noForeign(page, `fenêtre « ${entry} »`);
    await dialog.getByRole("textbox").fill(name);
    await dialog.getByRole("button", { name: "Criar" }).click();
  };
  await create("Canvas", /canvas/i, "Quadro de plano");
  await expect(page.locator(".canvas-view")).toBeVisible();
  await noForeign(page, "canvas");

  await create("Mapa mental", /mapa mental/i, "Mapa de ideias");
  await expect(page.locator(".mind-map")).toBeVisible();
  await noForeign(page, "carte mentale");

  await create("CRM", /CRM/, "CRM de vendas");
  await expect(page.locator(".crm")).toBeVisible();
  await noForeign(page, "CRM");

  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Caderno de pesquisa" }).click();
  const notebook = page.getByRole("dialog", { name: /caderno/i });
  await expect(notebook).toBeVisible();
  await noForeign(page, "cahier de recherche, fenêtre de nom");
  await notebook.getByRole("textbox").fill("Caderno do laboratório");
  await notebook.getByRole("button", { name: "Criar" }).click();
  await noForeign(page, "cahier de recherche");

  await create("Agenda 12", /agenda 12/i, "Feiras");
  await noForeign(page, "agenda 12");

  const before = await page.locator(".note-item").count();
  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Nota", exact: true }).click();
  await expect(page.locator(".note-item")).toHaveCount(before + 1);
  await noForeign(page, "nouvelle note");
});

test("une erreur est dite en portugais", async ({ page }) => {
  await launch(page);
  await chevron(page).click();
  await menu(page).getByRole("menuitem", { name: "Nota a partir de um modelo" }).click();
  await expect(page.locator(".status")).toContainText("Nenhuma pasta de modelos");
  await noForeign(page, "message d'erreur");
});

test("une date est écrite à la brésilienne", async ({ page }) => {
  await launch(page);
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+Shift+D");
  const text = (await page.locator(".cm-content").innerText()).replaceAll("\n", " ");
  expect(text).toMatch(
    /\d{1,2}º? de (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}/,
  );
});
