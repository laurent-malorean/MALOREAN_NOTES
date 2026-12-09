import { expect, type Page, test } from "@playwright/test";

// Lecteur de PDF (fiche 0145, doc/specs/lecteur-de-pdf.md) : le PDF joint à une note se lit dans la note, dans le moteur
// WebKit, avec le vrai lecteur (pdf.js) sur un PDF d'essai de trois pages.
const NOTE = "# Voyage\n\n[Billet.pdf](voyage.assets/Billet.pdf)\n\nFin du billet";
const WORKSPACE = { "voyage.md": { content: NOTE, modified: 10 } };

async function launch(page: Page) {
  // 1 500 : à côté du panneau des annotations, toujours montré, le lecteur garde la largeur d'un zoom « Automatique » de
  // 1,25 (son plafond), dont ⌘+ passe à 1,5 ; à 1 300, la page tient seulement à un peu moins de 1,25.
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(WORKSPACE),
    folders: "[]",
    remembered: "1",
    servedPdf: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await expect(page.locator(".pdf-reader").first().locator("canvas").first()).toBeVisible();
}

const reader = (page: Page) => page.locator(".pdf-reader");
const pageNumber = (page: Page) => reader(page).getByRole("textbox", { name: "Numéro de page" });

test("un PDF joint se lit dans la note : première page nette, « 1 sur 3 »", async ({ page }) => {
  await launch(page);
  await expect(pageNumber(page)).toHaveValue("1");
  await expect(reader(page).getByText("sur 3")).toBeVisible();
  // Le texte de la note autour du lecteur est là, le Markdown du lien est remplacé.
  await expect(page.locator(".cm-content")).toContainText("Fin du billet");
  await expect(page.locator(".cm-content")).not.toContainText("voyage.assets");
  // La page est dessinée en pixels d'écran : sa définition vaut la taille montrée fois le rapport de l'écran.
  const sharp = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-page="1"] canvas');
    return canvas === null ? 0 : canvas.width / canvas.getBoundingClientRect().width;
  });
  expect(sharp).toBeGreaterThanOrEqual(1);
});

test("page suivante, aller à une page, zoom : tout se pilote dans le lecteur", async ({ page }) => {
  await launch(page);
  await reader(page).getByRole("button", { name: "Page suivante" }).click();
  await expect(pageNumber(page)).toHaveValue("2");
  await expect(reader(page).locator('[data-page="2"] canvas')).toBeVisible();
  await pageNumber(page).fill("3");
  await pageNumber(page).press("Enter");
  await expect(pageNumber(page)).toHaveValue("3");
  await expect(reader(page).getByRole("button", { name: "Page suivante" })).toBeDisabled();
  const widthOf = () =>
    page.locator('[data-page="1"]').evaluate((place) => place.getBoundingClientRect().width);
  const before = await widthOf();
  await reader(page).getByRole("combobox", { name: "Niveau de zoom" }).selectOption("0.5");
  expect(await widthOf()).toBe(200);
  await reader(page).getByRole("button", { name: "Zoom avant" }).click();
  expect(await widthOf()).toBe(300);
  expect(before).toBeGreaterThan(300);
});

test("le clavier : flèches, Page suivante, ⌘+ ⌘− ⌘0", async ({ page }) => {
  await launch(page);
  await reader(page).locator(".pdf-reader-pages").focus();
  await page.keyboard.press("ArrowRight");
  await expect(pageNumber(page)).toHaveValue("2");
  await page.keyboard.press("PageDown");
  await expect(pageNumber(page)).toHaveValue("3");
  await page.keyboard.press("PageUp");
  await expect(pageNumber(page)).toHaveValue("2");
  const zoom = reader(page).getByRole("combobox", { name: "Niveau de zoom" });
  await page.keyboard.press("Meta+=");
  await expect(zoom).toHaveValue("1.5");
  await page.keyboard.press("Meta+-");
  await expect(zoom).toHaveValue("1.25");
  await page.keyboard.press("Meta+0");
  await expect(zoom).toHaveValue("auto");
});

test("le lecteur suit le thème sombre mais la page du PDF reste blanche", async ({ page }) => {
  await launch(page);
  await page.evaluate(() => {
    document.documentElement.dataset["appearance"] = "dark";
  });
  const colors = await page.evaluate(() => {
    const place = document.querySelector('[data-page="1"]') as HTMLElement;
    const bar = document.querySelector(".pdf-reader-bar") as HTMLElement;
    return { page: getComputedStyle(place).backgroundColor, bar: getComputedStyle(bar).color };
  });
  expect(colors.page).toBe("rgb(255, 255, 255)");
  expect(colors.bar).not.toBe("rgb(31, 31, 31)");
});

test("le bouton « Ouvrir dans l'application par défaut » ouvre le PDF avec le Mac", async ({
  page,
}) => {
  await launch(page);
  await reader(page).getByRole("button", { name: "Ouvrir dans l'application par défaut" }).click();
  await expect
    .poll(() => page.evaluate(() => window.backend.opened))
    .toEqual(["voyage.assets/Billet.pdf"]);
});

test("un PDF qu'on colle dans une note s'y lit dès que le curseur passe à la ligne suivante", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".cm-line").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.locator(".cm-content").evaluate((content) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["0123"], "Facture.pdf", { type: "application/pdf" }));
    const event = new MouseEvent("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: transfer });
    content.dispatchEvent(event);
  });
  await expect(page.locator(".pdf-reader")).toHaveCount(2);
  await expect
    .poll(() => page.evaluate(() => window.backend.notes["voyage.md"]?.content))
    .toBe(`${NOTE}\n[document-2026-11-16-1830.pdf](voyage.assets/document-2026-11-16-1830.pdf)\n`);
});

// La capture du guide (doc/guide/captures/notes/lecteur-pdf.png) : `MAQUETTES=../doc/guide/captures/notes npx playwright test e2e/lecteur-de-pdf.spec.ts -g capture`.
const SHOTS = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .MAQUETTES;

test.describe("capture du guide", () => {
  test.use({ deviceScaleFactor: 2 });
  test("le lecteur de PDF dans une note", async ({ page }) => {
    test.skip(SHOTS === undefined, "la capture ne se fait que sur demande (MAQUETTES)");
    const note =
      "# Voyage à Lisbonne\n\nMon billet de train, à garder sous la main :\n\n[Billet.pdf](voyage.assets/Billet.pdf)\n\nDépart le 14 mars, quai 3.";
    const params = new URLSearchParams({
      notes: JSON.stringify({ "voyage.md": { content: note, modified: 10 } }),
      folders: "[]",
      remembered: "1",
      servedPdf: "1",
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/e2e/app.html?${params.toString()}`);
    await expect(page.locator(".pdf-reader canvas").first()).toBeVisible();
    await page.locator('.pdf-reader [data-page="1"] canvas').waitFor();
    await page.screenshot({ path: `${SHOTS}/lecteur-pdf.png` });
  });
});
