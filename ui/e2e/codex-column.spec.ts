import { expect, type Page, test } from "@playwright/test";
import { CODEX_ACCOUNT, CODEX_SIGN_IN_ADDRESS, CODEX_UNAVAILABLE } from "./fake-codex";
import { waitForNote } from "./journey";

// La colonne Codex (fiche 0176) : la colonne Claude Code avec Codex, à côté d'elle.

const WORKSPACE = { "a.md": { content: "# Alpha\nPremière note.", modified: 20 } };

async function launch(page: Page, extra: Record<string, string> = {}, title = "Alpha") {
  const params = new URLSearchParams({
    notes: JSON.stringify(WORKSPACE),
    folders: "[]",
    remembered: "1",
    ...extra,
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, title);
}

const column = (page: Page) => page.getByRole("region", { name: "Codex" });
const claude = (page: Page) => page.getByRole("region", { name: "Claude Code" });
const input = (page: Page) => column(page).getByRole("textbox", { name: "Message à Codex" });
const conversation = (page: Page) => column(page).getByRole("log");

async function send(page: Page, message: string) {
  await input(page).fill(message);
  await input(page).press("Enter");
}

test("Ctrl+Cmd+X ouvre la colonne : Codex répond au fil de l'eau, avec sa charge, et la note qu'il a écrite s'ouvre d'un clic", async ({
  page,
}) => {
  await launch(page);
  await expect(column(page)).toBeHidden();
  await page.keyboard.press("Meta+Control+X");
  await expect(column(page)).toBeVisible();
  await expect(input(page)).toBeFocused();
  await send(page, "Écris une liste");
  await expect(conversation(page).locator(".claude-user")).toContainText("Écris une liste");
  await expect(conversation(page).locator(".claude-summary")).toHaveText("3,1 s · 2 345 jetons");
  await expect(conversation(page).locator(".claude-reply strong")).toHaveText("la liste");
  await expect(conversation(page).locator(".claude-action")).toHaveText([
    "Recherche dans l’indexliste",
    "Écritureliste.md",
  ]);
  await expect(column(page).locator(".claude-context")).toHaveText("Contexte 42 %");
  await expect(column(page).locator(".claude-limit")).toContainText("Session 16 %");
  await expect(column(page).locator(".claude-settings-chip")).toHaveText("GPT-6.1-Sol");
  expect(await page.evaluate(() => window.backend.codexMessages)).toEqual([
    "Écris une liste\n\nNotes jointes (chemins depuis l'espace de travail) :\n- a.md",
  ]);
  expect(await page.evaluate(() => window.backend.claudeMessages)).toEqual([]);
  await conversation(page).getByRole("button", { name: "liste.md" }).click();
  await waitForNote(page, "Liste");
});

test("le modèle et l'effort se choisissent parmi ceux que Codex offre, et partent avec le message suivant", async ({
  page,
}) => {
  await launch(page);
  await page.getByRole("button", { name: "Codex", exact: true }).click();
  const chip = column(page).locator(".claude-settings-chip");
  await expect(chip).toHaveText("Modèle par défaut");
  await chip.click();
  await expect(column(page).getByRole("menuitemradio")).toHaveText([
    "Par défaut",
    "GPT-6.1-Sol",
    "GPT-6-Luna",
    "Par défaut",
    "Low",
    "Medium",
    "High",
    "Extra high",
    "Max",
  ]);
  await column(page).getByRole("menuitemradio", { name: "GPT-6-Luna" }).click();
  await column(page).getByRole("menuitemradio", { name: "Low", exact: true }).click();
  await expect(chip).toHaveText("GPT-6-Luna · Low");
  await input(page).click();
  await send(page, "Bonjour");
  await expect(conversation(page).locator(".claude-summary")).toBeVisible();
  await send(page, "Encore");
  await expect(conversation(page).locator(".claude-summary")).toHaveCount(2);
  expect(await page.evaluate(() => window.backend.codexSettings)).toEqual([
    { model: "gpt-6-luna", effort: "low" },
    { model: "gpt-6-luna", effort: "low" },
  ]);
  expect(await page.evaluate(() => window.backend.codexConversations)).toEqual([null, "fil-1"]);
});

test("Claude et Codex s'affichent côte à côte ; masquer Codex laisse sa réponse continuer", async ({
  page,
}) => {
  await launch(page, { codexTurn: "hanging" });
  await page.keyboard.press("Meta+Control+X");
  await send(page, "Écris une liste");
  await expect(conversation(page).locator(".claude-action")).toHaveCount(2);
  await page.keyboard.press("Meta+Control+L");
  await expect(claude(page)).toBeVisible();
  await expect(column(page)).toBeVisible();
  await page.keyboard.press("Meta+Control+X");
  await expect(column(page)).toBeHidden();
  await expect(claude(page)).toBeVisible();
  await page.keyboard.press("Meta+Control+X");
  await expect(column(page).getByRole("button", { name: "Arrêter" })).toBeVisible();
  await expect(conversation(page).locator(".claude-user")).toContainText("Écris une liste");
});

test("le bouton « Nouvelle conversation » se voit comme celui de Claude, et ouvre un second onglet", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.press("Meta+Control+L");
  await page.keyboard.press("Meta+Control+X");
  const fresh = (scope: ReturnType<typeof column>) =>
    scope.getByRole("button", { name: "Nouvelle conversation", exact: true });
  const size = async (scope: ReturnType<typeof column>) => {
    const box = await fresh(scope).locator("svg").boundingBox();
    return [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
  };
  expect(await size(claude(page))).toEqual([18, 18]);
  expect(await size(column(page))).toEqual([18, 18]);
  await send(page, "Coucou");
  await expect(conversation(page).locator(".claude-summary")).toBeVisible();
  await fresh(column(page)).click();
  await expect(column(page).locator(".claude-tab")).toHaveCount(2);
  await expect(conversation(page).locator(".claude-user")).toHaveCount(0);
});

test("Arrêter interrompt la réponse de Codex ; la conversation peut continuer", async ({
  page,
}) => {
  await launch(page, { codexTurn: "hanging" });
  await page.keyboard.press("Meta+Control+X");
  await send(page, "Écris une liste");
  await expect(conversation(page).locator(".claude-action")).toHaveCount(2);
  await column(page).getByRole("button", { name: "Arrêter" }).click();
  await expect(conversation(page).locator(".claude-summary")).toHaveText("Réponse arrêtée");
  await expect(column(page).getByRole("button", { name: "Envoyer" })).toBeVisible();
  await expect(input(page)).toBeEnabled();
});

test("le menu du compte ChatGPT : se déconnecter, puis se connecter dans le navigateur", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.press("Meta+Control+X");
  await column(page).getByRole("button", { name: "Codex", exact: true }).click();
  const menu = column(page).locator("#codex-account-menu");
  await expect(menu).toContainText(`Compte ChatGPT · ${CODEX_ACCOUNT.email}`);
  await menu.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(column(page).getByRole("alert")).toHaveText(CODEX_UNAVAILABLE.loggedOut ?? "");
  await menu.getByRole("button", { name: "Se connecter" }).click();
  await expect(menu).toContainText(`Compte ChatGPT · ${CODEX_ACCOUNT.email}`);
  expect(await page.evaluate(() => window.backend.codexAccountCalls)).toEqual(["logout", "login"]);
  expect(await page.evaluate(() => window.backend.opened)).not.toContain(CODEX_SIGN_IN_ADDRESS);
});

for (const [state, reason] of Object.entries(CODEX_UNAVAILABLE)) {
  test(`Codex indisponible (${state}) : la colonne dit quoi faire et n'envoie rien`, async ({
    page,
  }) => {
    await launch(page, { codex: state });
    await page.keyboard.press("Meta+Control+X");
    await expect(column(page).getByRole("alert")).toHaveText(reason);
    await expect(input(page)).toBeDisabled();
    await expect(column(page).getByRole("button", { name: "Envoyer" })).toBeDisabled();
  });
}

test("au clavier, Tab atteint chaque bouton de la colonne Codex, chacun nommé avec sa bulle d'aide", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.press("Meta+Control+X");
  await expect(input(page)).toBeFocused();
  const buttons = column(page).locator("button:visible");
  const count = await buttons.count();
  for (let index = 0; index < count; index += 1) {
    const button = buttons.nth(index);
    expect(await button.getAttribute("tabindex"), await button.innerHTML()).not.toBe("-1");
    const name = (await button.getAttribute("aria-label")) ?? (await button.textContent());
    expect(name?.trim(), await button.innerHTML()).toBeTruthy();
  }
  for (const name of ["Nouvelle conversation", "Masquer la colonne Codex"])
    await expect(column(page).getByRole("button", { name, exact: true })).toHaveAttribute(
      "title",
      /.+/,
    );
});

// La capture du guide (doc/guide/captures/ia/colonne-codex.png), avec le faux Codex et des notes inventées :
// `MAQUETTES=../doc/guide/captures/ia npx playwright test e2e/codex-column.spec.ts -g capture --project=webkit`.
const SHOTS = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .MAQUETTES;

test.describe("capture du guide", () => {
  test.use({ deviceScaleFactor: 2 });
  test("la colonne Codex après une réponse", async ({ page }) => {
    test.skip(SHOTS === undefined, "la capture ne se fait que sur demande (MAQUETTES)");
    await page.setViewportSize({ width: 1280, height: 904 });
    await page.addInitScript(() =>
      localStorage.setItem("malorean.settings", JSON.stringify({ appearance: "light" })),
    );
    const note = "# Courses de la semaine\n\nPain, fromage, pommes.";
    await launch(
      page,
      { notes: JSON.stringify({ "courses.md": { content: note, modified: 20 } }) },
      "Courses de la semaine",
    );
    await page.keyboard.press("Meta+Control+X");
    await send(page, "Fais-moi une liste à partir de mes courses");
    await expect(conversation(page).locator(".claude-summary")).toBeVisible();
    await page.mouse.move(0, 0);
    await column(page).screenshot({ path: `${SHOTS}/colonne-codex.png` });
  });
});
