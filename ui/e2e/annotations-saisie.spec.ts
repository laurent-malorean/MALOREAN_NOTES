// Parcours de la saisie des annotations (`doc/specs/annotations.md`, §§ 2.2 et 2.3) : masquer et montrer le panneau
// (bouton de la colonne, bouton du panneau, Cmd+Maj+A), réglage gardé après un rechargement, « Annoter » qui remontre
// le panneau ; écrire une annotation de plusieurs lignes ; « Annuler » qui demande confirmation pour un texte changé.
import { expect, type Page, test } from "@playwright/test";
import { selectText, waitForNote } from "./journey";

const ANNOTATED =
  "# Devis\n\nLe client a refusé ==le devis==[^a-1111] de mars.\n\n[^a-1111]: Pourquoi ?\n";

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify({ "devis.md": { content: ANNOTATED, modified: 1 } }),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Devis");
}

const content = (page: Page) =>
  page.evaluate(() => window.backend.notes["devis.md"]?.content ?? null);
const zone = (page: Page) => page.locator(".annotations-zone");
const toggle = (page: Page) => page.locator(".column-annotations");
const field = (page: Page) => page.locator(".annotation-input");

test("le bouton de la colonne masque le panneau, le réglage survit au rechargement, Cmd+Maj+A le remontre", async ({
  page,
}) => {
  await launch(page);
  await expect(zone(page)).toBeVisible();
  await expect(toggle(page)).toHaveAccessibleName("Masquer les annotations");
  await expect(toggle(page).locator(".column-annotations-count")).toHaveText("1");
  await toggle(page).click();
  await expect(zone(page)).toBeHidden();
  await expect(page.locator(".cm-annotation-passage")).toHaveText("le devis");
  await expect(toggle(page)).toHaveAccessibleName("Afficher les annotations");
  await page.reload();
  await waitForNote(page, "Devis");
  await expect(toggle(page)).toHaveAccessibleName("Afficher les annotations");
  await expect(zone(page)).toBeHidden();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+Shift+A");
  await expect(zone(page)).toBeVisible();
  await page.locator(".annotations-hide").click();
  await expect(zone(page)).toBeHidden();
});

test("« Annoter » avec le panneau masqué le remontre, carte neuve ouverte", async ({ page }) => {
  await launch(page);
  await toggle(page).click();
  await expect(zone(page)).toBeHidden();
  await selectText(page, "de mars");
  await page.keyboard.press("Meta+Shift+M");
  await expect(zone(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
});

test("une annotation de plusieurs lignes : Entrée va à la ligne, Cmd+Entrée enregistre", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".annotation-text").click();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Meta+A");
  await page.keyboard.type("Prix ?");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Délai ?");
  await expect(page.locator(".annotation-help")).toHaveText("⌘↩ enregistre");
  await page.keyboard.press("Meta+Enter");
  await expect
    .poll(() => content(page))
    .toBe(ANNOTATED.replace("[^a-1111]: Pourquoi ?", "[^a-1111]: Prix ?\n\n    Délai ?"));
  await expect(page.locator(".annotation-text")).toHaveText("Prix ?\n\nDélai ?");
});

test("« Annuler » sur un texte changé demande confirmation ; « Continuer » garde le texte, « Abandonner » rend l'ancien", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".annotation-text").click();
  await page.keyboard.type(" encore");
  await page.getByRole("button", { name: "Annuler" }).click();
  const dialog = page.locator("dialog.confirmation");
  await expect(dialog).toContainText("Abandonner ce texte ?");
  await dialog.getByRole("button", { name: "Continuer" }).click();
  await expect(field(page)).toHaveValue("Pourquoi ? encore");
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Abandonner" }).click();
  await expect(field(page)).toHaveCount(0);
  await expect(page.locator(".annotation-text")).toHaveText("Pourquoi ?");
  expect(await content(page)).toBe(ANNOTATED);
});
