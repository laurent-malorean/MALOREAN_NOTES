import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Boutons de filtre du Kanban (fiche 0060, spécification § 7.1) : « Tous les projets » allume tous les
// boutons de projets, et un bouton enfoncé se voit d'un coup d'œil d'un bouton inactif, en thème clair
// comme en thème sombre. Les couleurs sont mesurées sur l'écran réel, jamais supposées.

type Notes = Record<string, { content: string; modified: number }>;
const COLORS = [
  "rouge",
  "orange",
  "jaune",
  "vert",
  "turquoise",
  "bleu",
  "violet",
  "rose",
  "marron",
  "ardoise",
];
/** Écart minimal, en rapport de contraste WCAG, entre le fond d'un bouton enfoncé et celui d'un inactif. */
const MIN_FILL_CONTRAST = 1.5;
/** Contraste minimal du contour d'un bouton enfoncé sur la page. */
const MIN_RING_CONTRAST = 7;
/** Contraste minimal du texte d'un bouton enfoncé sur son fond (WCAG, grand texte gras). */
const MIN_TEXT_CONTRAST = 3;

const fiche = (type: string, title: string, header: string[] = []) =>
  `---\ntype: ${type}\n${header.map((l) => `${l}\n`).join("")}---\n# ${title}\n`;
const NOTES: Notes = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "clients.md": { content: fiche("crm", "Clients"), modified: 10 },
  ...Object.fromEntries(
    COLORS.map((color, i) => [
      `clients/projets/${color}.md`,
      { content: fiche("crm-projet", `Projet ${color}`, [`couleur: ${color}`]), modified: 30 + i },
    ]),
  ),
  "clients/actions/2026-11-20-devis.md": {
    content: fiche("crm-action", "Devis", [
      "statut: TODO",
      "date: '2026-11-20'",
      "projet: '[[rouge]]'",
      "tags: [client]",
    ]),
    modified: 5,
  },
};

/** L'apparence est sombre d'office : le thème clair se choisit dans Réglages > Affichage > Apparence. */
async function chooseLight(page: Page) {
  await page.getByRole("button", { name: "Réglages" }).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await settings.getByRole("tab", { name: "Affichage" }).click();
  await settings.getByRole("combobox", { name: "Apparence" }).selectOption({ label: "Clair" });
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "light");
}

async function openKanban(page: Page, scheme: "light" | "dark") {
  await page.setViewportSize({ width: 1700, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
  if (scheme === "light") await chooseLight(page);
  await expect(page.locator("html")).toHaveAttribute("data-appearance", scheme);
  await page.locator(".note-item", { hasText: "Clients" }).click();
  await expect(page.locator(".crm-card")).toHaveCount(1);
}

/** Rapport de contraste WCAG de deux couleurs « rgb(...) » ou « color(srgb ...) » lues sur l'écran. */
const contrast = (page: Page, a: string, b: string) =>
  page.evaluate(
    ([first, second]) => {
      // Le navigateur dessine un point de cette couleur : on lit les trois canaux du pixel.
      const channels = (css: string): number[] => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const pen = canvas.getContext("2d", {
          willReadFrequently: true,
        }) as CanvasRenderingContext2D;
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
      const [hi, lo] = [luminance(first as string), luminance(second as string)].sort(
        (x, y) => y - x,
      );
      return ((hi as number) + 0.05) / ((lo as number) + 0.05);
    },
    [a, b],
  );

const styleOf = (page: Page, name: string) =>
  page.locator(".crm-pill", { hasText: new RegExp(`^${name}$`) }).evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      pressed: el.getAttribute("aria-pressed"),
      background: s.backgroundColor,
      color: s.color,
      weight: s.fontWeight,
      border: s.borderTopColor,
    };
  });

test("« Tous les projets » allume tous les boutons de projets ; un clic n'en garde qu'un", async ({
  page,
}) => {
  await openKanban(page, "light");
  const projects = page.locator(".crm-filter-projects .crm-pill");
  await expect(projects).toHaveCount(11);
  await expect(page.locator('.crm-filter-projects .crm-pill[aria-pressed="true"]')).toHaveCount(11);
  await page.locator(".crm-pill", { hasText: "Projet bleu" }).click();
  await expect(page.locator('.crm-filter-projects .crm-pill[aria-pressed="true"]')).toHaveText([
    "Projet bleu",
  ]);
  await page.locator(".crm-pill", { hasText: "Projet bleu" }).click();
  await expect(page.locator('.crm-filter-projects .crm-pill[aria-pressed="true"]')).toHaveCount(11);
});

for (const scheme of ["light", "dark"] as const) {
  test(`un bouton enfoncé se distingue nettement d'un bouton inactif, thème ${scheme}`, async ({
    page,
  }, info) => {
    await openKanban(page, scheme);
    const surface = await page
      .locator(".crm-filters")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const page_bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    // Le fond derrière les boutons : le premier fond opaque (la rangée n'en a pas toujours un).
    const behind = surface === "rgba(0, 0, 0, 0)" ? page_bg : surface;
    const report: string[] = [];

    // Étiquette « client », inactive puis enfoncée.
    const off = await styleOf(page, "client");
    expect(off.pressed).toBe("false");
    await page.locator(".crm-pill", { hasText: /^client$/ }).click();
    const on = await styleOf(page, "client");
    expect(on.pressed).toBe("true");
    expect(on.background).not.toBe(off.background);

    // Tous les boutons de projets sont enfoncés d'office : on mesure chacun des 10 coloris.
    for (const color of COLORS) {
      const pill = await styleOf(page, `Projet ${color}`);
      expect(pill.pressed).toBe("true");
      const fill = await contrast(page, pill.background, behind);
      const text = await contrast(page, pill.color, pill.background);
      report.push(`${color}: fond/page ${fill.toFixed(2)}, texte/fond ${text.toFixed(2)}`);
      const ring = await contrast(page, pill.border, behind);
      report.push(`${color}: contour/page ${ring.toFixed(2)}`);
      expect(ring, `${color} contour enfoncé / page`).toBeGreaterThanOrEqual(MIN_RING_CONTRAST);
      expect(fill, `${color} fond enfoncé / page`).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
      expect(text, `${color} texte / fond enfoncé`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
    const inactive = await styleOf(page, "client");
    report.push(`inactif (étiquette avant clic) fond ${off.background} texte ${off.color}`);
    report.push(`actif (étiquette) fond ${inactive.background} texte ${inactive.color}`);
    await info.attach(`mesures-${scheme}`, { body: report.join("\n"), contentType: "text/plain" });
    console.log(`MESURES ${scheme}\n${report.join("\n")}`);
    await page.locator(".crm-filters").screenshot({
      path: info.outputPath(`filtres-${scheme}.png`),
    });
  });
}
