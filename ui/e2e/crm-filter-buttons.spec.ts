import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Boutons de filtre du Kanban (fiches 0060 et 0151, spécification § 7.1) : « Tous les projets » allume
// tous les boutons de projets, et un bouton enfoncé (fond et contour d'accent, texte sur accent) se voit
// d'un coup d'œil d'un bouton inactif, en thème clair comme en thème sombre, et au clavier. Les
// couleurs sont mesurées sur l'écran réel, jamais supposées.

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
/** Contraste minimal du texte d'un bouton enfoncé sur son fond (WCAG, texte courant). */
const MIN_TEXT_CONTRAST = 4.5;
/** Contraste minimal du fond d'un bouton enfoncé sur la page (WCAG, élément d'interface). */
const MIN_FILL_CONTRAST = 3;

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
  await settings.getByRole("radio", { name: "Clair" }).check();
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

/** Une couleur du thème (`--accent`, `--on-accent`…) telle que l'écran la dessine : « rgb(...) ». */
const token = (page: Page, name: string) =>
  page.evaluate((variable) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${variable})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);

for (const scheme of ["light", "dark"] as const) {
  test(`un bouton enfoncé a le fond et le contour d'accent, lisibles, et se distingue d'un bouton inactif, thème ${scheme}`, async ({
    page,
  }, info) => {
    await openKanban(page, scheme);
    const page_bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const [accent, onAccent] = [await token(page, "--accent"), await token(page, "--on-accent")];
    const report: string[] = [];

    // Une étiquette (« client ») : inactive, puis enfoncée.
    const off = await styleOf(page, "client");
    expect(off.pressed).toBe("false");
    await page.locator(".crm-pill", { hasText: /^client$/ }).click();
    await expect(page.locator(".crm-pill", { hasText: /^client$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const on = await styleOf(page, "client");
    expect(on.pressed).toBe("true");

    // Un projet : un clic n'en garde qu'un d'enfoncé, les autres sont inactifs.
    await page.locator(".crm-pill", { hasText: "Projet bleu" }).click();
    await expect(page.locator(".crm-pill", { hasText: "Projet rouge" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const projectOn = await styleOf(page, "Projet bleu");
    const projectOff = await styleOf(page, "Projet rouge");
    expect([projectOn.pressed, projectOff.pressed]).toEqual(["true", "false"]);

    for (const [name, pressed, normal] of [
      ["étiquette", on, off],
      ["projet", projectOn, projectOff],
    ] as const) {
      expect(pressed.background, `${name} enfoncé : fond d'accent`).toBe(accent);
      expect(pressed.border, `${name} enfoncé : contour d'accent`).toBe(accent);
      expect(pressed.color, `${name} enfoncé : texte sur accent`).toBe(onAccent);
      expect(normal.background, `${name} inactif : fond différent`).not.toBe(pressed.background);
      expect(normal.border, `${name} inactif : contour différent`).not.toBe(pressed.border);
      const text = await contrast(page, pressed.color, pressed.background);
      const fill = await contrast(page, pressed.background, page_bg);
      report.push(`${name}: texte/fond ${text.toFixed(2)}, fond/page ${fill.toFixed(2)}`);
      expect(text, `${name} texte / fond enfoncé`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      expect(fill, `${name} fond enfoncé / page`).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
    }
    await info.attach(`mesures-${scheme}`, { body: report.join("\n"), contentType: "text/plain" });
    console.log(`MESURES ${scheme}\n${report.join("\n")}`);
    await page.locator(".crm-filters").screenshot({
      path: info.outputPath(`filtres-${scheme}.png`),
    });
  });

  test(`chaque coloris de projet reste lisible une fois enfoncé (tous le sont d'office), thème ${scheme}`, async ({
    page,
  }) => {
    await openKanban(page, scheme);
    const accent = await token(page, "--accent");
    for (const color of COLORS) {
      const pill = await styleOf(page, `Projet ${color}`);
      expect(pill.pressed).toBe("true");
      expect(pill.background, color).toBe(accent);
      const text = await contrast(page, pill.color, pill.background);
      expect(text, `${color} texte / fond`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
  });

  test(`le bouton de filtre a un cercle de focus visible au clavier, thème ${scheme}`, async ({
    page,
  }) => {
    await openKanban(page, scheme);
    const pill = page.locator(".crm-pill", { hasText: /^client$/ });
    // Au clavier (Option+Tab : WebKit n'arrête pas Tab sur les boutons), depuis le champ de recherche.
    await page.locator(".crm-search").focus();
    for (let i = 0; i < 25 && !(await pill.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press("Alt+Tab");
    await expect(pill).toBeFocused();
    const ring = await pill.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), color: s.outlineColor };
    });
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThanOrEqual(2);
    const page_bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(await contrast(page, ring.color, page_bg)).toBeGreaterThanOrEqual(3);
    // Entrée l'enfonce, comme un clic.
    await page.keyboard.press("Enter");
    await expect(pill).toHaveAttribute("aria-pressed", "true");
    // Le clavier garde sa place : le bouton qu'on vient d'enfoncer a toujours le focus.
    await expect(pill).toBeFocused();
  });
}
