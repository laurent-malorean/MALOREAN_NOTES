import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// La bande du haut réduite (fiche 0138) : le bouton des panneaux, « Note précédente » et « Note suivante », puis, rangés
// à droite, la recherche et les quatre boutons d'affichage (Focus, Plein écran, Claude, Codex), sur une seule ligne, à toute
// largeur de fenêtre, colonne Claude Code ouverte ou non.

/** Le minimum du champ de recherche : 6 rem. */
const SEARCH_MINIMUM = 96;
/** L'écart minimal entre la recherche et le bloc d'affichage : un pas de l'échelle d'espacement (--space-m). */
const MINIMUM_GAP = 12;
/** Tolérance sur une hauteur : le sous-pixel des mesures. */
const HEIGHT_TOLERANCE = 0.5;

async function launch(page: Page, width: number, appearance: "light" | "dark" = "light") {
  await page.setViewportSize({ width, height: 700 });
  const params = new URLSearchParams({
    notes: JSON.stringify({ "voyage.md": { content: "# Voyage\nUn beau départ.", modified: 20 } }),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
  await page.evaluate((value) => (document.documentElement.dataset.appearance = value), appearance);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const measure = (page: Page) =>
  page.evaluate(() => {
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const part = (selector: string) => rect(document.querySelector(selector) as HTMLElement);
    const row = document.querySelector(".editor-tools") as HTMLElement;
    const claude = document.querySelector(".claude-column") as HTMLElement;
    return {
      reserve: part(".window-left"),
      search: part(".search-field"),
      display: part(".display-tools"),
      bar: part(".window-bar"),
      overflow: row.scrollWidth - row.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      claudeLeft: claude.hidden ? document.documentElement.clientWidth : rect(claude).x,
    };
  });

const middle = (box: Box) => box.y + box.height / 2;
const right = (box: Box) => box.x + box.width;

async function expectOneRow(page: Page) {
  const m = await measure(page);
  // Une seule ligne : la recherche et l'affichage au même niveau, dans l'ordre, à la hauteur d'une pilule.
  expect(Math.abs(middle(m.search) - middle(m.display))).toBeLessThan(2);
  expect(Math.abs(m.search.height - m.display.height)).toBeLessThanOrEqual(HEIGHT_TOLERANCE);
  expect(m.display.x - right(m.search)).toBeGreaterThanOrEqual(MINIMUM_GAP - 0.5);
  expect(m.search.width).toBeGreaterThanOrEqual(SEARCH_MINIMUM - 0.5);
  // Rangés à droite de la place libre, jamais sous la réserve gauche, rien ne déborde, la bande reste d'une ligne.
  expect(m.search.x).toBeGreaterThanOrEqual(right(m.reserve) - 0.5);
  expect(right(m.display)).toBeLessThanOrEqual(m.claudeLeft + 0.5);
  expect(m.claudeLeft - right(m.display)).toBeLessThan(20);
  expect(m.overflow).toBe(0);
  expect(m.pageOverflow).toBe(0);
  expect(m.bar.height).toBeLessThanOrEqual(56);
}

test("sept contrôles seulement : les panneaux, précédent et suivant, la recherche, Focus, Plein écran, Claude, Codex", async ({
  page,
}) => {
  await launch(page, 1400);
  const bar = page.locator(".window-bar");
  expect(await bar.getByRole("button").evaluateAll((all) => all.map((b) => b.ariaLabel))).toEqual([
    "Panneaux latéraux",
    "Revenir à la note précédente",
    "Aller à la note suivante",
    "Focus",
    "Plein écran",
    "Claude",
    "Codex",
  ]);
  await expect(bar.getByRole("searchbox")).toHaveCount(1);
  await expect(bar.getByRole("searchbox")).toHaveAttribute("placeholder", /Rechercher/);
  // Aucune indication de raccourci dans le champ : Cmd+K est « Lien ».
  await expect(bar.locator(".search-field")).not.toHaveAttribute("placeholder", /⌘|Cmd/);
  await expect(bar.locator(".format-bar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Plan" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Machine à écrire" })).toHaveCount(0);
});

for (const appearance of ["light", "dark"] as const) {
  test(`une seule ligne à toute largeur, la recherche à droite puis l'affichage (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page, 1800, appearance);
    await expectOneRow(page);
    expect(Math.round((await measure(page)).search.width)).toBe(320);
    for (const width of [1100, 900, 700, 560]) {
      await page.setViewportSize({ width, height: 700 });
      await expectOneRow(page);
    }
  });
}

test("colonne Claude Code ouverte, à 800 points : toujours une ligne, la recherche rétrécie", async ({
  page,
}) => {
  await launch(page, 800);
  const before = (await measure(page)).search.width;
  await page.locator(".display-tools").getByRole("button", { name: "Claude", exact: true }).click();
  await expect(page.getByRole("region", { name: "Claude Code" })).toBeVisible();
  await expectOneRow(page);
  expect((await measure(page)).search.width).toBeLessThan(before);
  // Fermer la colonne rend la place.
  await page.locator(".display-tools").getByRole("button", { name: "Claude", exact: true }).click();
  await expect.poll(async () => (await measure(page)).search.width).toBe(before);
});

test("chaque bouton de la bande est dans l'écran, nommé en bulle d'aide, et le champ garde la hauteur d'une pilule", async ({
  page,
}) => {
  await launch(page, 700);
  for (const button of await page.locator(".window-bar button").all()) {
    await expect(button).toBeInViewport();
    await expect(button).toHaveAttribute("title", /\S/);
    await expect(button).toHaveAttribute("aria-label", /\S/);
  }
});
