import { expect, type Page, test } from "@playwright/test";
import { sidePanelsButton, waitForNote } from "./journey";

// La bande du haut décide de son nombre de lignes sur toute la place libre du haut de la fenêtre : de
// la fin de la réserve gauche (boutons du Mac et bouton des panneaux) jusqu'à la colonne Claude Code
// ou, colonne fermée, jusqu'au bord droit de la fenêtre. Elle ne passe pas sur deux lignes tant que
// cette place suffit, même si la zone de l'éditeur seule est plus étroite (fiche 0116). Chaque ligne
// est centrée sur cette place libre.

/** Tolérance sur le milieu : un point. */
const CENTRE_TOLERANCE = 1;

async function launch(page: Page, width: number, height = 800) {
  await page.setViewportSize({ width, height });
  const params = new URLSearchParams({
    notes: JSON.stringify({ "voyage.md": { content: "# Voyage\nUn beau départ.", modified: 20 } }),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
}

interface Measure {
  /** La place libre : de la fin de la réserve gauche à la colonne Claude Code (ou au bord droit). */
  readonly free: { left: number; right: number };
  /** Le nombre de lignes de la bande et le milieu de chacune. */
  readonly rows: number;
  readonly middles: readonly number[];
  readonly cut: number;
  readonly beneathReserve: number;
  readonly overflow: number;
  readonly pageOverflow: number;
}

const measure = (page: Page): Promise<Measure> =>
  page.evaluate(() => {
    const strip = document.querySelector(".editor-tools") as HTMLElement;
    const reserve = (document.querySelector(".window-left") as HTMLElement).getBoundingClientRect();
    const claude = document.querySelector(".claude-column") as HTMLElement;
    const right = claude.hidden
      ? document.documentElement.clientWidth
      : claude.getBoundingClientRect().left;
    const parts = [
      ".format-bar > :nth-child(1)",
      ".format-bar > :nth-child(2)",
      ".display-tools",
      ".search-field",
    ].map((selector) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect());
    const lines: { left: number; right: number; middle: number }[] = [];
    for (const box of parts) {
      const middle = box.y + box.height / 2;
      const line = lines.find((l) => Math.abs(l.middle - middle) < 2);
      if (line) {
        line.left = Math.min(line.left, box.x);
        line.right = Math.max(line.right, box.right);
      } else lines.push({ left: box.x, right: box.right, middle });
    }
    lines.sort((a, b) => a.middle - b.middle);
    const buttons = [...strip.querySelectorAll("button, input")].map((element) =>
      element.getBoundingClientRect(),
    );
    return {
      free: { left: reserve.right, right },
      rows: lines.length,
      middles: lines.map((line) => (line.left + line.right) / 2),
      cut: buttons.filter((box) => box.x < reserve.right - 0.5 || box.right > right + 0.5).length,
      beneathReserve: buttons.filter((box) => box.x < reserve.right - 0.5).length,
      overflow: strip.scrollWidth - strip.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

/** Le nombre de lignes attendu, chaque ligne centrée sur la place libre, rien de coupé ni de débordant. */
function expectRows(m: Measure, rows: number) {
  expect(m.rows).toBe(rows);
  const centre = (m.free.left + m.free.right) / 2;
  for (const middle of m.middles)
    expect(Math.abs(middle - centre)).toBeLessThanOrEqual(CENTRE_TOLERANCE);
  expect(m.cut).toBe(0);
  expect(m.beneathReserve).toBe(0);
  expect(m.overflow).toBe(0);
  expect(m.pageOverflow).toBe(0);
}

/** La largeur utile de la bande (sans ses marges ni la réserve gauche). */
const innerWidth = (page: Page) =>
  page.evaluate(() => {
    const strip = document.querySelector(".editor-tools") as HTMLElement;
    const style = getComputedStyle(strip);
    return strip.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  });

/** Fixe la largeur de la fenêtre pour que la bande ait `target` points utiles. */
async function giveStripWidth(page: Page, target: number) {
  const current = await innerWidth(page);
  const view = page.viewportSize() as { width: number; height: number };
  await page.setViewportSize({ width: view.width + Math.round(target - current), height: 800 });
  await expect.poll(async () => Math.round(await innerWidth(page))).toBe(Math.round(target));
}

/** Les trois blocs, la recherche à son minimum et les écarts : 722 points utiles pour une seule ligne. */
const SINGLE_ROW_NEEDS = 722;

const claude = (page: Page) =>
  page.locator(".display-tools").getByRole("button", { name: "Claude", exact: true });
const claudeColumn = (page: Page) => page.getByRole("region", { name: "Claude Code" });

async function openClaude(page: Page) {
  await claude(page).click();
  await expect(claudeColumn(page)).toBeVisible();
}

async function splitInThree(page: Page) {
  await page.getByTitle("Diviser la colonne").first().click();
  await expect(page.getByRole("region", { name: "Colonne" })).toHaveCount(2);
  await page.getByTitle("Diviser la colonne").first().click();
  await expect(page.getByRole("region", { name: "Colonne" })).toHaveCount(3);
}

test("1512 points, trois colonnes d'édition, panneaux montrés, colonne Claude Code ouverte : une seule ligne", async ({
  page,
}) => {
  await launch(page, 1512);
  await splitInThree(page);
  await openClaude(page);
  // La zone de l'éditeur seule n'a pas la place d'une ligne (722 points utiles) : la place libre l'a.
  const editor = await page.locator(".editor").boundingBox();
  expect((editor as { width: number }).width).toBeLessThan(722 + 26);
  const m = await measure(page);
  expect(m.free.right - m.free.left).toBeGreaterThan(1000);
  expectRows(m, 1);
});

test("1512 points, colonne Claude Code fermée : une seule ligne, centrée sur la place libre", async ({
  page,
}) => {
  await launch(page, 1512);
  await splitInThree(page);
  expectRows(await measure(page), 1);
});

test("panneaux cachés, colonne Claude Code ouverte puis fermée : une seule ligne, centrée sur la place libre", async ({
  page,
}) => {
  await launch(page, 1100);
  await sidePanelsButton(page).click();
  await openClaude(page);
  // Place libre : 1100 - 116 (réserve) - 340 (colonne Claude Code) = 644 points, moins que les 722 utiles : deux lignes.
  expectRows(await measure(page), 2);
  await page.setViewportSize({ width: 1300, height: 800 });
  await expect.poll(async () => (await measure(page)).rows).toBe(1);
  expectRows(await measure(page), 1);
  await claude(page).click();
  await expect(claudeColumn(page)).toBeHidden();
  expectRows(await measure(page), 1);
});

test("panneaux montrés, 1100 points, colonne Claude Code ouverte : la place libre est trop étroite, deux lignes", async ({
  page,
}) => {
  await launch(page, 1100);
  await openClaude(page);
  // Place libre : 1100 - 116 - 340 = 644 points : deux lignes propres, centrées.
  expectRows(await measure(page), 2);
});

test("panneaux montrés puis cachés : la place libre est la même, la bande ne bouge pas", async ({
  page,
}) => {
  await launch(page, 1512);
  const shown = await measure(page);
  expectRows(shown, 1);
  await sidePanelsButton(page).click();
  await expect.poll(async () => (await measure(page)).free.left).toBeCloseTo(shown.free.left, 0);
  const hidden = await measure(page);
  expectRows(hidden, 1);
  expect(Math.abs((hidden.middles[0] as number) - (shown.middles[0] as number))).toBeLessThan(1);
});

test("fenêtre qui rétrécit, panneaux montrés, colonne fermée : une, deux puis quatre lignes (mise en forme et copies ne tiennent plus ensemble)", async ({
  page,
}) => {
  await launch(page, 900);
  // Place libre : 900 - 116 = 784 points : une ligne.
  expectRows(await measure(page), 1);
  await page.setViewportSize({ width: 800, height: 800 });
  await expect.poll(async () => (await measure(page)).rows).toBe(2);
  expectRows(await measure(page), 2);
  // Place libre sous 283 points utiles : mise en forme, copies, affichage et recherche chacun sur sa ligne.
  await page.setViewportSize({ width: 380, height: 800 });
  await expect.poll(async () => (await measure(page)).rows).toBe(4);
  expectRows(await measure(page), 4);
});

test("juste au-dessus puis juste au-dessous du seuil de 722 points utiles : une ligne puis deux, toutes centrées", async ({
  page,
}) => {
  await launch(page, 1800);
  await giveStripWidth(page, SINGLE_ROW_NEEDS + 8);
  expectRows(await measure(page), 1);
  await giveStripWidth(page, SINGLE_ROW_NEEDS - 8);
  expectRows(await measure(page), 2);
  await giveStripWidth(page, 900);
  expectRows(await measure(page), 1);
});
