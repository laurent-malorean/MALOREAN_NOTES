import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Boutons rouges de confirmation et de suppression (audit de la documentation) : leur libellé se lit
// sur leur fond, en thème clair comme en thème sombre. Les couleurs sont mesurées sur l'écran réel.

type Notes = Record<string, { content: string; modified: number }>;
const note = (content: string, modified: number) => ({ content, modified });
const MAP = [
  "---",
  "type: carte-mentale",
  "---",
  "# Lancement",
  "",
  "- Clients",
  "  - Artisans",
  "  - Plombiers",
  "",
].join("\n");
const NOTES: Notes = {
  "courses.md": note("# Courses\n- lait", 20),
  "lancement.md": note(MAP, 10),
  "clients.md": note("---\ntype: crm\n---\n# Clients\n", 9),
  "clients/actions/2026-11-20-devis.md": note(
    "---\ntype: crm-action\nstatut: TODO\ndate: '2026-11-20'\n---\n# Devis\n",
    5,
  ),
};
/** Contraste minimal du libellé sur le fond (WCAG, texte courant). */
const MIN_TEXT_CONTRAST = 4.5;

async function launch(page: Page, scheme: "light" | "dark") {
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
  if (scheme === "light") {
    await page.getByRole("button", { name: "Réglages" }).click();
    const settings = page.getByRole("dialog", { name: "Réglages" });
    await settings.getByRole("tab", { name: "Affichage" }).click();
    await settings.getByRole("radio", { name: "Clair" }).check();
    await page.keyboard.press("Escape");
    await expect(settings).toBeHidden();
  }
  await expect(page.locator("html")).toHaveAttribute("data-appearance", scheme);
}

/** Rapport de contraste WCAG entre la couleur du texte et celle du fond d'un bouton, lus sur l'écran. */
const buttonContrast = (button: Locator) =>
  button.evaluate((el) => {
    const channels = (css: string): number[] => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const pen = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
      pen.fillStyle = css;
      pen.fillRect(0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (css: string) => {
      const [r, g, b] = channels(css).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(el);
    const [hi, lo] = [luminance(style.color), luminance(style.backgroundColor)].sort(
      (x, y) => y - x,
    );
    return ((hi as number) + 0.05) / ((lo as number) + 0.05);
  });

async function expectReadable(button: Locator) {
  await expect(button).toBeVisible();
  expect(await buttonContrast(button)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
}

for (const scheme of ["light", "dark"] as const) {
  test(`carte mentale (${scheme}) : le bouton Supprimer de la confirmation se lit`, async ({
    page,
  }) => {
    await launch(page, scheme);
    await page.locator(".note-item", { hasText: "Lancement" }).click();
    await page
      .locator(".mind-map-node:not(.mind-map-probe)", { hasText: "Clients" })
      .first()
      .click();
    await page.keyboard.press("Delete");
    await expectReadable(
      page.locator(".mind-map-confirm").getByRole("button", { name: "Supprimer" }),
    );
  });

  test(`confirmation de la corbeille (${scheme}) : le bouton rouge se lit`, async ({ page }) => {
    await launch(page, scheme);
    await page.locator(".note-item", { hasText: "Courses" }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Placer dans la corbeille" }).click();
    await expectReadable(
      page
        .getByRole("dialog", { name: "Confirmation" })
        .getByRole("button", { name: "Placer dans la corbeille" }),
    );
  });

  test(`corbeille (${scheme}) : le bouton Vider de la confirmation se lit`, async ({ page }) => {
    await launch(page, scheme);
    await page.locator(".note-item", { hasText: "Courses" }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Placer dans la corbeille" }).click();
    await page
      .getByRole("dialog", { name: "Confirmation" })
      .getByRole("button", { name: "Placer dans la corbeille" })
      .click();
    await page.getByRole("button", { name: "Corbeille" }).click();
    await page.getByRole("button", { name: "Vider la corbeille" }).click();
    await expectReadable(page.locator(".trash-confirm .danger"));
  });

  test(`fenêtre d'une action CRM (${scheme}) : le bouton Supprimer se lit`, async ({ page }) => {
    await launch(page, scheme);
    await page.locator(".note-item", { hasText: "Clients" }).click();
    await page.locator(".crm-card", { hasText: "Devis" }).click();
    await expectReadable(page.locator(".crm-aw-delete"));
  });
}
