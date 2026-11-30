// Réglages > Affichage : boutons segmentés (police, largeur du texte, apparence), curseur de la taille du texte et aperçu
// en direct ; l'effet est immédiat et se retrouve au lancement suivant. Rust est remplacé par le faux.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };

async function launch(page: Page) {
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
  await page.getByRole("button", { name: "Réglages" }).click();
  return page.getByRole("dialog", { name: "Réglages" });
}

const style = (target: Locator) =>
  target.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { family: computed.fontFamily, size: computed.fontSize, maxWidth: computed.maxWidth };
  });

test("l'aperçu suit la police, la taille et la largeur choisies, comme le texte des notes", async ({
  page,
}) => {
  const settings = await launch(page);
  const preview = settings.locator(".settings-preview");
  await expect(preview).toContainText("Aperçu");
  await expect(preview.locator(".settings-preview-note-title")).toHaveText("Plan de lancement");
  await expect(preview.locator(".settings-preview-note-text strong")).toHaveText("bêta fermée");
  const text = preview.locator(".settings-preview-note-text");
  const before = await style(text);
  expect(before.size).toBe("18px");

  await settings.getByRole("radio", { name: "Sans empattements" }).check();
  await expect.poll(async () => (await style(text)).family).not.toBe(before.family);
  await expect.poll(async () => (await style(text)).family).toContain("Helvetica");
  // Le texte des notes prend la même police.
  await expect
    .poll(() => page.locator(".cm-scroller").evaluate((e) => getComputedStyle(e).fontFamily))
    .toContain("Helvetica");

  await settings.getByRole("slider", { name: "Taille du texte" }).fill("3");
  await expect.poll(async () => (await style(text)).size).toBe("24px");
  await expect(settings.locator("output.slider-value")).toHaveText("Très grande");

  await settings.getByRole("radio", { name: "Très large" }).check();
  await expect.poll(async () => (await style(text)).maxWidth).not.toBe(before.maxWidth);
});

test("les choix courts se prennent d'un clic, au clavier, sans valider : l'effet est immédiat et gardé", async ({
  page,
}) => {
  const settings = await launch(page);
  await settings.getByRole("radio", { name: "Avec empattements" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(settings.getByRole("radio", { name: "Sans empattements" })).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(settings.getByRole("radio", { name: "Chasse fixe" })).toBeChecked();
  const slider = settings.getByRole("slider", { name: "Taille du texte" });
  await slider.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "Petite");
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.font)).toBe("mono");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.textSize))
    .toBe("small");
  await page.keyboard.press("Escape");
  await page.reload();
  await waitForLaunchedNote(page, NOTES);
  await page.getByRole("button", { name: "Réglages" }).click();
  const again = page.getByRole("dialog", { name: "Réglages" });
  await expect(again.getByRole("radio", { name: "Chasse fixe" })).toBeChecked();
  await expect(again.getByRole("slider", { name: "Taille du texte" })).toHaveAttribute(
    "aria-valuetext",
    "Petite",
  );
});

test("le segment choisi se voit, et le focus aux flèches aussi", async ({ page }) => {
  const settings = await launch(page);
  const dark = settings.getByRole("radio", { name: "Sombre" });
  await expect(dark).toBeChecked();
  const segment = (name: string) =>
    settings.locator(".segmented-option", { has: page.getByRole("radio", { name, exact: true }) });
  const background = (name: string) =>
    segment(name)
      .locator("span")
      .evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await background("Sombre")).not.toBe(await background("Clair"));
  // Un bouton radio atteint aux flèches montre son cadre sur son segment.
  await settings.getByRole("radio", { name: "Avec empattements" }).focus();
  await page.keyboard.press("ArrowRight");
  const focused = settings.locator(".segmented input:focus");
  await expect(focused).toHaveCount(1);
  await expect(focused.locator("+ span")).toHaveCSS("outline-style", "solid");
});
