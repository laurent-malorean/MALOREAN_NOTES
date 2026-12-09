import { expect, type Page, test } from "@playwright/test";
import { sidePanelsButton, waitForNote } from "./journey";

// Le bloc d'icônes d'affichage (Focus, Plein écran, Claude, Codex) : le bloc de la bande du haut, à droite de la recherche,
// sur la même ligne (fiche 0138 : Plan et Machine à écrire n'ont plus de bouton, la mise en forme est sous les onglets).

const NAMES = ["Focus", "Plein écran", "Claude", "Codex"];

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify({ "voyage.md": { content: "# Voyage\nUn beau départ.", modified: 20 } }),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
}

const tool = (page: Page, name: string) =>
  page.locator(".display-tools").getByRole("button", { name, exact: true });

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Les rectangles du bloc d'affichage et de la recherche, et ce qui déborde. */
const strip = (page: Page) =>
  page.evaluate(() => {
    const rect = (selector: string) => {
      const box = (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const row = document.querySelector(".editor-tools") as HTMLElement;
    return {
      display: rect(".display-tools"),
      search: rect(".search-field"),
      overflow: row.scrollWidth - row.clientWidth,
    };
  });

const centre = (box: Box) => box.y + box.height / 2;

test("les quatre boutons sont des icônes seules, trouvées par leur nom, avec raccourci en bulle d'aide", async ({
  page,
}) => {
  await launch(page);
  const buttons = page.locator(".display-tools").getByRole("button");
  await expect(buttons).toHaveCount(4);
  for (const name of NAMES) {
    await expect(tool(page, name)).toBeVisible();
    await expect(tool(page, name)).toHaveText("");
    await expect(tool(page, name).locator("svg")).toHaveCount(1);
  }
  await expect(tool(page, "Focus")).toHaveAttribute("title", "Focus");
  await expect(tool(page, "Focus")).toHaveAttribute("data-shortcut", "⇧⌘F");
  await expect(tool(page, "Claude")).toHaveAttribute("title", "Claude");
  await expect(tool(page, "Claude")).toHaveAttribute("data-shortcut", "⌃⌘L");
  await expect(tool(page, "Codex")).toHaveAttribute("title", "Codex");
  await expect(tool(page, "Codex")).toHaveAttribute("data-shortcut", "⌃⌘X");
});

test("sur une fenêtre large, la recherche puis l'affichage sont sur une seule ligne, dans l'ordre", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 700 });
  await launch(page);
  const { display, search, overflow } = await strip(page);
  expect(overflow).toBe(0);
  expect(Math.abs(centre(display) - centre(search))).toBeLessThan(2);
  expect(search.x + search.width).toBeLessThanOrEqual(display.x);
  // Le champ s'étire jusqu'à sa largeur maximale (20 rem).
  expect(Math.round(search.width)).toBe(320);
});

test("la fenêtre se réduit : la recherche rétrécit jusqu'à son minimum, sans jamais passer à la ligne", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 700 });
  await launch(page);
  await sidePanelsButton(page).click();
  for (const width of [900, 700, 560]) {
    await page.setViewportSize({ width, height: 700 });
    const row = await strip(page);
    expect(row.overflow).toBe(0);
    expect(Math.abs(centre(row.display) - centre(row.search))).toBeLessThan(2);
    expect(row.search.width).toBeGreaterThanOrEqual(95.5);
  }
  await page.setViewportSize({ width: 560, height: 700 });
  expect(Math.round((await strip(page)).search.width)).toBeLessThan(320);
});

test("fenêtre étroite : rien ne se chevauche ni ne déborde, et chaque icône reste cliquable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await launch(page);
  for (const hidePanels of [false, true]) {
    if (hidePanels) await sidePanelsButton(page).click();
    const { display, search, overflow } = await strip(page);
    expect(overflow).toBe(0);
    expect(search.x + search.width).toBeLessThanOrEqual(display.x + 0.5);
    for (const name of NAMES) await expect(tool(page, name)).toBeInViewport();
  }
});

test("le nom du plein écran change avec son état, et le bouton actif est surligné", async ({
  page,
}) => {
  await launch(page);
  const color = (name: string) =>
    tool(page, name).evaluate((element) => getComputedStyle(element).color);
  const idle = await color("Claude");
  await tool(page, "Plein écran").click();
  await expect(tool(page, "Quitter le plein écran")).toHaveAttribute(
    "title",
    "Quitter le plein écran",
  );
  await expect(tool(page, "Quitter le plein écran")).toHaveAttribute("data-shortcut", "⌃⌘F");
  await expect(tool(page, "Quitter le plein écran")).toHaveAttribute("aria-pressed", "true");
  // Sous le pointeur, un bouton actif garde sa couleur d'accent.
  expect(await color("Quitter le plein écran")).not.toBe(idle);
  await tool(page, "Quitter le plein écran").click();
  await expect(tool(page, "Plein écran")).toBeVisible();
});

test("Focus et Claude gardent leur action", async ({ page }) => {
  await launch(page);
  await tool(page, "Focus").click();
  await expect(tool(page, "Focus : phrase")).toHaveAttribute("aria-pressed", "true");
  await tool(page, "Claude").click();
  await expect(page.getByRole("region", { name: "Claude Code" })).toBeVisible();
  await expect(tool(page, "Claude")).toHaveAttribute("aria-pressed", "true");
});
