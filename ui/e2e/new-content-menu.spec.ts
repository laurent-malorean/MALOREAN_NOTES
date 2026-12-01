import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Menu de création, à la souris et au clavier, dans le vrai écran : le bouton « + Nouveau » de la liste des
// notes, seul, ouvre le menu des contenus à créer dans le dossier affiché, la note en premier (rectangles
// réels mesurés, thèmes clair et sombre).

type Notes = Record<string, { content: string; modified: number }>;

const NOTES: Notes = {
  "courses.md": { content: "# Courses\npain", modified: 30 },
  "Plans/idée.md": { content: "# Idée\nfaire", modified: 20 },
};
const ENTRIES = [
  "Note",
  "Note depuis un modèle",
  "Cahier de recherche",
  "Carte mentale",
  "Canvas",
  "CRM",
  "Agenda 12",
];

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Plans"]),
    remembered: "1",
  });
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const button = (page: Page) => page.getByRole("button", { name: "Nouveau contenu" });
const menu = (page: Page) => page.getByRole("menu");
const items = (page: Page) => menu(page).getByRole("menuitem");
const saved = (page: Page, path: string) =>
  page.evaluate((p) => window.backend.notes[p]?.content ?? null, path);

async function boxOf(page: Page, locator: ReturnType<Page["locator"]>) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("élément non affiché");
  return box;
}

for (const appearance of ["dark", "light"]) {
  test(`le bouton « + Nouveau » est seul, visible et à droite de l'en-tête, et ouvre le menu entier (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page);
    await page.evaluate(
      (value) => (document.documentElement.dataset.appearance = value),
      appearance,
    );
    const header = await boxOf(page, page.locator(".notes-panel .side-panel-header"));
    const b = await boxOf(page, button(page));
    await expect(button(page)).toContainText("Nouveau");
    await expect(page.locator(".notes-panel .side-panel-header button")).toHaveCount(1);
    await expect(page.locator(".notes-panel [data-new]")).toHaveCount(0);
    expect(b.width).toBeGreaterThan(60);
    expect(b.height).toBeGreaterThan(8);
    // Le chevron dessiné a une surface : un dessin de 0 sur 0 serait invisible.
    const drawing = await boxOf(page, button(page).locator("svg"));
    expect(drawing.width).toBeGreaterThanOrEqual(8);
    expect(drawing.height).toBeGreaterThanOrEqual(8);
    expect(b.x + b.width).toBeLessThanOrEqual(header.x + header.width);
    expect(b.x).toBeGreaterThan(header.x + header.width / 2);
    await expect(button(page)).toHaveAttribute("title", /Nouveau contenu/);

    await button(page).click();
    await expect(menu(page).locator(".context-menu-label")).toHaveText(ENTRIES);
    const box = await boxOf(page, menu(page));
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1300);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    expect(box.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
    await expect(menu(page).locator("svg")).toHaveCount(7);
    await expect(items(page).first()).toContainText("Cmd+N");
    await expect(items(page).nth(1)).toContainText("Cmd+Maj+N");
    await button(page).click();
    await expect(menu(page)).toHaveCount(0);
  });
}

test("un clic sur « + Nouveau » ne crée rien ; « Note », premier choix, crée une note", async ({
  page,
}) => {
  await launch(page);
  const before = await page.locator(".note-item").count();
  await button(page).click();
  await expect(menu(page)).toBeVisible();
  await expect(page.locator(".note-item")).toHaveCount(before);
  await items(page).first().click();
  await expect(page.locator(".note-item")).toHaveCount(before + 1);
  await expect(menu(page)).toHaveCount(0);
});

test("au clavier : Entrée sur le bouton, flèches, Échap qui rend le focus", async ({ page }) => {
  await launch(page);
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(items(page).first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items(page).nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(items(page).last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(items(page).first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page)).toBeFocused();
});

test("chaque entrée crée dans le dossier affiché", async ({ page }) => {
  await launch(page);
  await page.locator(".folder-item", { hasText: "Plans" }).click();
  await expect(page.locator(".cm-line").first()).toHaveText("Idée");

  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "Canvas" }).click();
  const ask = page.getByRole("dialog", { name: "Nom du nouveau canvas" });
  await ask.getByRole("textbox").fill("Plan du menu");
  await ask.getByRole("button", { name: "Créer" }).click();
  await expect.poll(() => saved(page, "Plans/plan-du-menu.canvas")).not.toBeNull();
  // Le contenu créé s'ouvre avant le menu suivant : fermer la vue d'avant ne ferme pas un menu ouvert.
  await expect(page.locator(".canvas-view")).toBeVisible();

  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "Carte mentale" }).click();
  const map = page.getByRole("dialog", { name: "Nom de la nouvelle carte mentale" });
  await map.getByRole("textbox").fill("Carte du menu");
  await map.getByRole("button", { name: "Créer" }).click();
  await expect.poll(() => saved(page, "Plans/carte-du-menu.md")).toContain("carte-mentale");
  await expect(page.locator(".mind-map")).toBeVisible();
  await expect(page.locator(".canvas-view")).toHaveCount(0);

  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "CRM" }).click();
  const crm = page.getByRole("dialog", { name: "Nom du nouveau CRM" });
  await crm.getByRole("textbox").fill("CRM du menu");
  await crm.getByRole("button", { name: "Créer" }).click();
  await expect.poll(() => saved(page, "Plans/crm-du-menu.md")).toContain("type: crm");
  await expect(page.locator(".crm")).toBeVisible();
  await expect(page.locator(".mind-map")).toHaveCount(0);

  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "Cahier de recherche" }).click();
  await expect(page.getByRole("dialog", { name: /cahier/i })).toBeVisible();
  await page.keyboard.press("Escape");

  const before = await page.locator(".note-item").count();
  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "Note", exact: true }).click();
  await expect(page.locator(".note-item")).toHaveCount(before + 1);
});

test("« Note depuis un modèle » dit, comme la commande, qu'aucun dossier des modèles n'est choisi", async ({
  page,
}) => {
  await launch(page);
  await button(page).click();
  await menu(page).getByRole("menuitem", { name: "Note depuis un modèle" }).click();
  await expect(page.locator(".status")).toContainText("Aucun dossier des modèles");
});
