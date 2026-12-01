import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Les bulles d'aide (fiche 0136) : au survol et au focus clavier d'un bouton-icône, le nom à gauche, le raccourci à droite.

const WORKSPACE = {
  "voyage.md": { content: "# Voyage\nUn beau départ.", modified: 20 },
};

async function launch(page: Page, appearance?: string) {
  const params = new URLSearchParams({
    notes: JSON.stringify(WORKSPACE),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
  if (appearance)
    await page.evaluate((a) => (document.documentElement.dataset.appearance = a), appearance);
}

const bold = (page: Page) =>
  page.getByRole("toolbar", { name: "Mise en forme" }).getByRole("button", { name: "Gras" });
const bubble = (page: Page) => page.getByRole("tooltip");

test("au survol de « Gras », la bulle dit « Gras » à gauche et « ⌘B » à droite, sous le bouton, sans doubler l'infobulle native", async ({
  page,
}) => {
  await launch(page);
  await bold(page).hover();
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).locator(".help-tooltip-name")).toHaveText("Gras");
  await expect(bubble(page).locator("kbd")).toHaveText("⌘B");
  const name = await bubble(page).locator(".help-tooltip-name").boundingBox();
  const keys = await bubble(page).locator("kbd").boundingBox();
  const button = await bold(page).boundingBox();
  const tip = await bubble(page).boundingBox();
  if (!name || !keys || !button || !tip) throw new Error("boîtes absentes");
  expect(name.x + name.width).toBeLessThanOrEqual(keys.x);
  expect(tip.y).toBeGreaterThanOrEqual(button.y + button.height);
  await expect(bold(page)).not.toHaveAttribute("title", /.*/);
  await expect(bold(page)).toHaveAttribute("aria-describedby", "help-tooltip");
  await page.mouse.move(5, 400);
  await expect(bubble(page)).toHaveCount(0);
  await expect(bold(page)).toHaveAttribute("title", "Gras");
});

test("la bulle ne vole pas la sélection de l'éditeur, et un clic sur le bouton agit comme avant", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+A");
  await bold(page).hover();
  await expect(bubble(page)).toBeVisible();
  expect(
    await page.evaluate(() => ({
      focused: document.activeElement?.closest(".cm-editor") !== null,
      selected: window.getSelection()?.toString() ?? "",
    })),
  ).toEqual({ focused: true, selected: "# Voyage\nUn beau départ." });
  await bold(page).click();
  await expect(bubble(page)).toHaveCount(0);
  await expect(page.locator(".cm-content")).toContainText("**# Voyage");
});

test("au focus clavier, la bulle vient tout de suite ; Échap la ferme et le bouton garde le focus", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.press("Shift");
  await bold(page).focus();
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).locator(".help-tooltip-name")).toHaveText("Gras");
  await page.keyboard.press("Escape");
  await expect(bubble(page)).toHaveCount(0);
  await expect(bold(page)).toBeFocused();
});

test("elle se lit en thème sombre : claire, avec un texte foncé", async ({ page }) => {
  await launch(page, "dark");
  await bold(page).hover();
  await expect(bubble(page)).toBeVisible();
  const colors = await bubble(page).evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.color];
  });
  expect(colors[0]).not.toBe(colors[1]);
  const lightness = (css: string) => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  const [background = [], text = []] = colors.map(lightness);
  expect(Math.max(...background)).toBeGreaterThan(Math.max(...text));
});

test("au bord droit de la fenêtre, elle reste entièrement dans la fenêtre", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await launch(page);
  const focus = page.locator(".display-tools").getByRole("button", { name: "Claude" });
  await focus.hover();
  await expect(bubble(page)).toBeVisible();
  const tip = await bubble(page).boundingBox();
  if (!tip) throw new Error("bulle absente");
  expect(tip.x).toBeGreaterThanOrEqual(0);
  expect(tip.x + tip.width).toBeLessThanOrEqual(900);
  await expect(bubble(page).locator("kbd")).toHaveText("⌃⌘L");
});

test("un bouton grisé a sa bulle aussi (aucune note précédente à rejoindre)", async ({ page }) => {
  const params = new URLSearchParams({ notes: "{}", folders: "[]", remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  const previous = page.getByRole("button", { name: "Revenir à la note précédente" });
  await expect(previous).toBeDisabled();
  await previous.hover({ force: true });
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).locator(".help-tooltip-name")).toHaveText(
    "Revenir à la note précédente",
  );
});
