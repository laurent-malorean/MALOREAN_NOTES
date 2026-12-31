import { expect, type Page, test } from "@playwright/test";
import { dragEdge, edgesOf, sidePanelsButton, waitForNote, widthOf } from "./journey";

// Largeur des colonnes Claude Code et Codex : on tire leur bord gauche à la souris, la largeur
// reste entre son minimum et son maximum, les colonnes d'édition prennent le reste, et elle revient
// au relancement.

const NOTES = { "alpha.md": { content: "# Alpha\nPremière note.", modified: 20 } };

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Alpha");
}

const claude = (page: Page) => page.getByRole("region", { name: "Claude Code" });
const claudeEdge = (page: Page) =>
  page.getByRole("separator", { name: "Largeur de la colonne Claude Code" });
const columns = (page: Page) => page.getByRole("region", { name: "Colonne" });

async function openClaude(page: Page) {
  await page.getByRole("button", { name: "Claude", exact: true }).click();
  await expect(claude(page)).toBeVisible();
}

/** Les colonnes d'édition s'arrêtent juste avant la colonne Claude Code, qui finit au bord. */
async function expectColumnsBeforeClaude(page: Page) {
  const column = await edgesOf(claude(page));
  expect(column.right).toBe(page.viewportSize()?.width);
  await expect.poll(async () => (await edgesOf(columns(page).last())).right - column.left).toBe(0);
  expect((await edgesOf(page.locator(".editor"))).right).toBe(column.left);
}

test("on tire le bord gauche de la colonne Claude Code ; sa largeur revient au relancement", async ({
  page,
}) => {
  await launch(page);
  await openClaude(page);
  expect(await widthOf(claude(page))).toBe(340);

  // Au survol, le bord s'éclaire et montre le curseur de redimensionnement.
  const before = await claudeEdge(page).evaluate((e) => getComputedStyle(e).backgroundColor);
  await claudeEdge(page).hover();
  const lit = await claudeEdge(page).evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(lit).not.toBe(before);
  expect(await claudeEdge(page).evaluate((e) => getComputedStyle(e).cursor)).toBe("col-resize");

  await dragEdge(page, claudeEdge(page), -80);
  expect(await widthOf(claude(page))).toBe(420);
  await expectColumnsBeforeClaude(page);

  await page.reload();
  await waitForNote(page, "Alpha");
  await openClaude(page);
  expect(await widthOf(claude(page))).toBe(420);
  await expectColumnsBeforeClaude(page);
});

test("ni trop étroite ni trop large ; un double-clic rend la largeur par défaut", async ({
  page,
}) => {
  await launch(page);
  await openClaude(page);
  await dragEdge(page, claudeEdge(page), 200);
  // Au moins 16rem.
  expect(await widthOf(claude(page))).toBe(256);
  await dragEdge(page, claudeEdge(page), -600);
  // Au plus 35 % de la fenêtre (1280 pixels de large).
  expect(await widthOf(claude(page))).toBe(448);
  await expectColumnsBeforeClaude(page);

  await claudeEdge(page).dblclick();
  expect(await widthOf(claude(page))).toBe(340);
  await page.reload();
  await waitForNote(page, "Alpha");
  await openClaude(page);
  expect(await widthOf(claude(page))).toBe(340);
});

test("avec trois colonnes, panneaux cachés puis en plein écran, la largeur réglée reste", async ({
  page,
}) => {
  await launch(page);
  const split = page.getByTitle("Diviser la colonne").first();
  await split.click();
  await split.click();
  await expect(columns(page)).toHaveCount(3);
  await openClaude(page);
  await dragEdge(page, claudeEdge(page), -60);
  expect(await widthOf(claude(page))).toBe(400);
  await expectColumnsBeforeClaude(page);

  const panels = sidePanelsButton(page);
  await panels.click();
  expect((await edgesOf(columns(page).first())).left).toBe(0);
  expect(await widthOf(claude(page))).toBe(400);
  await dragEdge(page, claudeEdge(page), -40);
  expect(await widthOf(claude(page))).toBe(440);
  await expectColumnsBeforeClaude(page);

  await page.getByRole("button", { name: "Plein écran" }).click();
  await expect.poll(() => page.evaluate(() => window.backend.fullScreen)).toBe(true);
  expect(await widthOf(claude(page))).toBe(440);
  await panels.click();
  await dragEdge(page, claudeEdge(page), 100);
  expect(await widthOf(claude(page))).toBe(340);
  await expectColumnsBeforeClaude(page);
});

test("la colonne Codex se règle de la même façon, à sa propre largeur", async ({ page }) => {
  const codex = page.getByRole("region", { name: "Codex" });
  const codexEdge = page.getByRole("separator", { name: "Largeur de la colonne Codex" });
  const openCodex = async () => {
    await page.getByRole("button", { name: "Codex", exact: true }).click();
    await expect(codex).toBeVisible();
  };
  await launch(page);
  await openCodex();
  expect(await widthOf(codex)).toBe(340);
  await dragEdge(page, codexEdge, -80);
  expect(await widthOf(codex)).toBe(420);

  // Masquée puis remontrée, elle garde son bord et sa largeur.
  await page.keyboard.press("Meta+Control+X");
  await expect(codex).toBeHidden();
  await openCodex();
  await dragEdge(page, codexEdge, 40);
  expect(await widthOf(codex)).toBe(380);

  await page.reload();
  await waitForNote(page, "Alpha");
  await openCodex();
  expect(await widthOf(codex)).toBe(380);
  await codexEdge.dblclick();
  expect(await widthOf(codex)).toBe(340);
});

const codexColumn = (page: Page) => page.getByRole("region", { name: "Codex" });

/** Les deux colonnes ouvertes ensemble, dans une fenêtre de `width` pixels. */
async function openBoth(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await launch(page);
  await openClaude(page);
  await page.keyboard.press("Meta+Control+X");
  await expect(codexColumn(page)).toBeVisible();
  await expect(claude(page)).toBeVisible();
}

test("Claude Code et Codex côte à côte : chacune se règle sans changer l'autre", async ({
  page,
}) => {
  await openBoth(page, 2560);
  const widths = async () => [await widthOf(claude(page)), await widthOf(codexColumn(page))];
  expect(await widths()).toEqual([340, 340]);
  await dragEdge(page, claudeEdge(page), -100);
  expect(await widths()).toEqual([440, 340]);
  const codexEdge = page.getByRole("separator", { name: "Largeur de la colonne Codex" });
  await dragEdge(page, codexEdge, -200);
  expect(await widths()).toEqual([440, 540]);
  await dragEdge(page, codexEdge, 60);
  expect(await widths()).toEqual([440, 480]);

  // La note, puis Claude Code, puis Codex jusqu'au bord de la fenêtre.
  const [note, first, second] = [
    await edgesOf(page.locator(".editor")),
    await edgesOf(claude(page)),
    await edgesOf(codexColumn(page)),
  ];
  expect([note.right, first.right, second.right]).toEqual([first.left, second.left, 2560]);
});

for (const width of [900, 1100, 1500])
  test(`côte à côte dans une fenêtre de ${width} : rien ne sort de la fenêtre, la note garde sa place`, async ({
    page,
  }) => {
    await openBoth(page, width);
    expect((await edgesOf(codexColumn(page))).right).toBe(width);
    expect((await edgesOf(claude(page))).right).toBe((await edgesOf(codexColumn(page))).left);
    expect(await widthOf(page.locator(".editor"))).toBeGreaterThanOrEqual(Math.floor(width * 0.12));
    for (const name of ["Masquer la colonne Claude Code", "Masquer la colonne Codex"])
      await page.getByRole("button", { name, exact: true }).click();
    await expect(claude(page)).toBeHidden();
    await expect(codexColumn(page)).toBeHidden();
  });
