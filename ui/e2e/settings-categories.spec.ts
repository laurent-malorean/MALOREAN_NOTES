// Parcours de l'écran des réglages en colonne : changer de catégorie à la souris et au clavier, retrouver
// la dernière catégorie ouverte, fermer par la croix et par Échap, lire l'état de l'index de mots et le reconstruire.
// Rust est remplacé par le faux.
import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

const NOTES = {
  "courses.md": { content: "# Courses\n\npain", modified: 30 },
  "Travail/budget.md": { content: "# Budget", modified: 20 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
  await page.getByRole("button", { name: "Réglages" }).click();
  return page.getByRole("dialog", { name: "Réglages" });
}

test("change de catégorie à la souris et au clavier, et rouvre la dernière catégorie ouverte", async ({
  page,
}) => {
  const settings = await launch(page);
  const tab = (name: string) => settings.getByRole("tab", { name });
  await expect(settings.getByRole("tab")).toHaveText([
    "Affichage",
    "Écriture",
    "Favoris",
    "IN/OUT",
    "Inbox",
    "Saisie vocale",
    "Journal technique",
    "Claude",
    "Codex",
    "Index",
    "Brancher une IA",
  ]);
  await expect(settings.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
  await expect(settings.locator(".settings-section-title")).toHaveText("Intelligence");
  await expect(tab("Affichage")).toHaveAttribute("aria-selected", "true");
  await expect(settings.getByRole("heading", { name: "Affichage", level: 3 })).toBeVisible();
  await expect(settings.getByRole("radiogroup", { name: "Police" })).toBeVisible();
  await expect(settings.getByRole("combobox", { name: "Dossier du journal" })).toBeHidden();

  // À la souris.
  await tab("Écriture").click();
  await expect(settings.getByRole("combobox", { name: "Dossier du journal" })).toBeVisible();
  await expect(settings.getByRole("radiogroup", { name: "Police" })).toBeHidden();

  // Au clavier : flèches haut et bas, Fin, Début ; le focus suit la catégorie.
  await tab("Écriture").focus();
  await page.keyboard.press("ArrowDown");
  await expect(tab("Favoris")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Favoris")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(tab("Claude")).toBeFocused();
  await expect(
    settings.getByRole("combobox", {
      name: "Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ?",
    }),
  ).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(tab("Codex")).toBeFocused();
  await expect(
    settings.getByRole("combobox", {
      name: "Après avoir lu une page web, Codex doit-il demander avant de modifier mes notes ?",
    }),
  ).toBeVisible();
  await page.keyboard.press("End");
  await expect(tab("Brancher une IA")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(tab("Affichage")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(tab("Brancher une IA")).toBeFocused();

  // La dernière catégorie ouverte se rouvre.
  await settings.getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("button", { name: "Réglages" }).click();
  await expect(tab("Brancher une IA")).toHaveAttribute("aria-selected", "true");
});

test("ferme par la croix en haut à droite et par Échap, sans bouton « Fermer » en bas", async ({
  page,
}) => {
  const settings = await launch(page);
  const settingsButton = page.getByRole("button", { name: "Réglages" });
  const close = settings.getByRole("button", { name: "Fermer" });
  await expect(close).toHaveCount(1);
  const [window, cross] = await Promise.all([settings.boundingBox(), close.boundingBox()]);
  if (!window || !cross) throw new Error("fenêtre ou croix absente de l'écran");
  expect(cross.x + cross.width).toBeGreaterThan(window.x + window.width - 40);
  expect(cross.y).toBeLessThan(window.y + 40);
  await expect(settings.locator("footer")).toHaveCount(0);

  await close.click();
  await expect(settings).toBeHidden();

  // Ouverts au clavier, les réglages rendent le focus au bouton qui les avait ouverts.
  await settingsButton.focus();
  await page.keyboard.press("Enter");
  await expect(settings).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
  await expect(settingsButton).toBeFocused();
});

test("au clavier : le premier Tab va à la catégorie ouverte, puis dans la page", async ({
  page,
}) => {
  const settings = await launch(page);
  await page.keyboard.press("Tab");
  await expect(settings.getByRole("tab", { name: "Affichage" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(settings.getByRole("tabpanel").locator(":focus")).toHaveCount(1);
});

test("la catégorie Index dit l'état de l'index de mots et le reconstruit", async ({ page }) => {
  const settings = await launch(page);
  await settings.getByRole("tab", { name: "Index" }).click();
  const index = settings.locator(".index-settings");
  await expect(index).toContainText("2 notes indexées");
  // L'index des notes a sa barre : ses notes sur le total à indexer, et le pourcentage.
  const notesBar = index.getByRole("progressbar", { name: "Index des notes" });
  await expect(notesBar).toBeVisible();
  await expect(notesBar).toHaveAttribute("aria-valuenow", "100");
  await expect(index.locator(".index-bar-percent")).toHaveText("2 sur 2, 100 %");
  await expect(index).toContainText("Dernière reconstruction : aucune depuis le lancement");
  await index.getByRole("button", { name: "Reconstruire l'index" }).click();
  await expect(index).toContainText("Dernière reconstruction : 23 novembre 2026 à 14:30");
  await expect(page.locator(".status")).toContainText("Index reconstruit");
  // L'index de sens est dans le même onglet.
  await expect(settings.locator(".meaning-settings")).toContainText("Recherche par le sens");
  const bar = settings.getByRole("progressbar", { name: "Index de sens" });
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", /^\d+$/);
  await expect(settings.locator(".meaning-settings .index-bar-percent")).toHaveText(/^\d+ %$/);
});
