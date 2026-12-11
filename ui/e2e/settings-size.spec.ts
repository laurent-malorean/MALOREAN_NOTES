// La fenêtre des réglages garde la même taille et la même position sur toutes les catégories : le titre, la colonne
// et la croix de fermeture ne bougent pas ; un contenu plus long défile dans la page. Elle reste utilisable dans une
// fenêtre d'application de 900 px de large. Rust est remplacé par le faux.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };
const TABS = [
  "Affichage",
  "Écriture",
  "Favoris",
  "IN/OUT",
  "Inbox",
  "Saisie vocale",
  "Journal technique",
  "Claude",
  "Index",
  "Brancher une IA",
];
const WIDE = { width: 1280, height: 1000 };
const LOW = { width: 1280, height: 420 };
const NARROW = { width: 900, height: 700 };

async function launch(page: Page, size: { width: number; height: number }, theme?: string) {
  await page.setViewportSize(size);
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    remembered: "1",
    connection: "key",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
  if (theme) await page.evaluate((t) => (document.documentElement.dataset.appearance = t), theme);
  await page.getByRole("button", { name: "Réglages" }).click();
  return page.getByRole("dialog", { name: "Réglages" });
}

async function box(target: Locator) {
  const found = await target.boundingBox();
  if (!found) throw new Error("élément absent de l'écran");
  return found;
}

/** Les boîtes de la fenêtre, de son titre, de la colonne et de la croix, catégorie après catégorie. */
async function boxesPerTab(page: Page, settings: Locator) {
  const boxes = [];
  for (const name of TABS) {
    await settings.getByRole("tab", { name }).click();
    await expect(settings.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
    boxes.push({
      window: await box(settings),
      title: await box(settings.getByRole("heading", { name: "Réglages" })),
      tabs: await box(settings.getByRole("tablist")),
      close: await box(settings.getByRole("button", { name: "Fermer" })),
    });
  }
  return boxes;
}

for (const theme of ["light", "dark"]) {
  test(`la fenêtre a la même boîte sur les huit catégories (thème ${theme})`, async ({ page }) => {
    const settings = await launch(page, WIDE, theme);
    const boxes = await boxesPerTab(page, settings);
    expect(boxes).toHaveLength(TABS.length);
    for (const each of boxes) expect(each).toEqual(boxes[0]);
    const first = boxes[0];
    if (!first) throw new Error("aucune catégorie mesurée");
    // La croix en haut à droite de la fenêtre, tout entière dans la fenêtre de l'application.
    expect(first.close.x + first.close.width).toBeLessThanOrEqual(
      first.window.x + first.window.width,
    );
    expect(first.close.x + first.close.width).toBeGreaterThan(
      first.window.x + first.window.width - 40,
    );
    expect(first.close.y).toBeGreaterThanOrEqual(first.window.y);
    expect(first.close.y).toBeLessThan(first.window.y + 40);
    expect(first.window.y).toBeGreaterThan(0);
    expect(first.window.y + first.window.height).toBeLessThan(WIDE.height);
    // Plus large qu'avec les onglets (46 rem) pour la colonne : 56 rem au plus.
    expect(first.window.width).toBeLessThanOrEqual(56 * 16 + 1);
    expect(first.window.width).toBeGreaterThan(46 * 16);
    // La colonne est à gauche, de 13 rem.
    expect(first.tabs.width).toBeGreaterThan(12.5 * 16);
    expect(first.tabs.width).toBeLessThan(13.5 * 16);
  });
}

test("dans une fenêtre d'application très basse, la boîte reste la même et la croix reste à l'écran", async ({
  page,
}) => {
  const settings = await launch(page, LOW);
  const boxes = await boxesPerTab(page, settings);
  for (const each of boxes) {
    expect(each).toEqual(boxes[0]);
    expect(each.window.y).toBeGreaterThanOrEqual(0);
    expect(each.close.y + each.close.height).toBeLessThanOrEqual(LOW.height);
    expect(each.window.y + each.window.height).toBeLessThanOrEqual(LOW.height);
  }
});

test("une catégorie plus haute que la fenêtre défile dans sa page, titre et croix immobiles", async ({
  page,
}) => {
  const settings = await launch(page, LOW);
  await settings.getByRole("tab", { name: "Brancher une IA" }).click();
  const panel = settings.getByRole("tabpanel");
  const scrolls = await panel.evaluate((p) => p.scrollHeight > p.clientHeight);
  expect(scrolls).toBe(true);
  const before = await box(settings.getByRole("button", { name: "Fermer" }));
  await panel.evaluate((p) => (p.scrollTop = p.scrollHeight));
  expect(await panel.evaluate((p) => p.scrollTop)).toBeGreaterThan(0);
  expect(await box(settings.getByRole("button", { name: "Fermer" }))).toEqual(before);
  expect(await settings.evaluate((s) => s.scrollTop)).toBe(0);
});

test("dans une grande fenêtre, aucune catégorie ne défile pour rien", async ({ page }) => {
  const settings = await launch(page, WIDE);
  for (const name of TABS) {
    await settings.getByRole("tab", { name }).click();
    const panel = settings.getByRole("tabpanel");
    const overflow = await panel.evaluate((p) => p.scrollHeight - p.clientHeight);
    // « Brancher une IA » avec une clé montre la clé, ses deux blocs de configuration, la liste des espaces et celle
    // des outils : elle dépasse vraiment et défile dans sa zone, ce qui n'est pas « pour rien ».
    // « Journal technique » montre, avec sa version et son dossier, les six composants vérifiés et le diagnostic local
    // (fiche 0169) : son contenu dépasse vraiment une fenêtre d'essai de 1000 px et défile dans sa zone.
    if (name !== "Brancher une IA" && name !== "Journal technique") {
      expect(overflow).toBeLessThanOrEqual(1);
    }
  }
});

test("dans une fenêtre d'application de 900 px, la colonne et la page restent lisibles et la croix visible", async ({
  page,
}) => {
  const settings = await launch(page, NARROW);
  const window = await box(settings);
  expect(window.x).toBeGreaterThanOrEqual(0);
  expect(window.x + window.width).toBeLessThanOrEqual(NARROW.width);
  const column = await box(settings.getByRole("tablist"));
  const content = await box(settings.getByRole("tabpanel"));
  expect(column.width).toBeLessThan(14 * 16);
  expect(content.width).toBeGreaterThan(35 * 16);
  const close = await box(settings.getByRole("button", { name: "Fermer" }));
  expect(close.x + close.width).toBeLessThanOrEqual(window.x + window.width);
  for (const name of TABS) {
    const tab = settings.getByRole("tab", { name });
    await expect(tab).toBeVisible();
    // Le nom d'une catégorie tient dans la colonne, sans être coupé.
    expect(await tab.evaluate((t) => t.scrollWidth <= t.clientWidth + 1)).toBe(true);
  }
  // Rien ne dépasse la page : ni débordement horizontal.
  for (const name of ["Affichage", "Écriture"]) {
    await settings.getByRole("tab", { name }).click();
    const panel = settings.getByRole("tabpanel");
    expect(await panel.evaluate((p) => p.scrollWidth <= p.clientWidth + 1)).toBe(true);
  }
});
