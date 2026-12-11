import { expect, type Locator, type Page, test } from "@playwright/test";
import { event, launch, NOTES, type Notes, SHOTS } from "./agenda-12-common";

// Agenda 12 (fiche 0104), ligne d'un événement du 28/11 : un seul rang, en colonnes fixes (date, pastille d'année,
// drapeau, ville, titre), alignées d'une ligne à l'autre et d'une case à l'autre, en 3, 4 et 6 colonnes, en clair et en
// sombre. Les captures vont dans le dossier des maquettes quand `MAQUETTES` le nomme.

const october = (file: string, title: string, header: string[], modified: number) => ({
  [`Pro/salons/${file}.md`]: { content: event(title, ["mois: 10", ...header]), modified },
});
const MIXED: Notes = {
  ...NOTES,
  ...october(
    "complet",
    "WebSubmit",
    ["jour: 5", "annee: 2027", "jour-fin: 11", "pays: PT", "ville: Lisbonne"],
    60,
  ),
  ...october(
    "sans-jour",
    "Renouvellement de la licence",
    ["annee: 2027", "pays: FR", "ville: Lyon"],
    61,
  ),
  ...october("sans-pays", "Séminaire interne", ["jour: 12", "annee: 2027", "ville: Paris"], 62),
  ...october("sans-ville", "Salon des entrepreneurs", ["jour: 14", "annee: 2027", "pays: DE"], 63),
  ...october("sans-annee", "Point d'étape", ["jour: 20"], 64),
  ...october("titre-seul", "Idée", [], 65),
  ...october(
    "long",
    "Un titre d'événement extraordinairement long qui ne tient jamais sur une seule ligne",
    ["jour: 25", "annee: 2026", "pays: ES", "ville: Saint-Jacques-de-Compostelle"],
    66,
  ),
};

const group = (page: Page, month: number) =>
  page.locator(`.agenda-month-group[data-month="${month}"]`);
const shot = async (page: Page, name: string) => {
  if (SHOTS)
    await page.locator(".agenda-body").screenshot({ path: `${SHOTS}/agenda-12-ligne-${name}.png` });
};

async function open(page: Page, appearance: string, columns: number) {
  await launch(page, MIXED);
  await page.evaluate((value) => (document.documentElement.dataset.appearance = value), appearance);
  await page.locator(".folder-item", { hasText: "Pro" }).click();
  await page.locator(".note-item", { hasText: "Salons" }).click();
  await expect(page.locator(".agenda-month")).toHaveCount(12);
  await page.getByRole("radio", { name: `${columns} colonnes` }).click();
  await expect(page.locator(".agenda-columns .segmented-option:has(input:checked)")).toHaveText(
    String(columns),
  );
}

/** Ce que la case mesure dans la page : pour chaque ligne, sa hauteur, ses colonnes (par rapport à la case) et si le titre est coupé. */
const measureOctober = (cell: Locator) =>
  cell.evaluate((root) => {
    const cellLeft = root.getBoundingClientRect().left;
    const rows = [...root.querySelectorAll<HTMLElement>(".agenda-line")].map((line) => {
      const at = (part: string) => {
        const element = line.querySelector<HTMLElement>(`.agenda-${part}`);
        return element === null || element.offsetParent === null
          ? null
          : Math.round(element.getBoundingClientRect().left - cellLeft);
      };
      const title = line.querySelector<HTMLElement>(".agenda-title") as HTMLElement;
      return {
        text: line.textContent ?? "",
        height: Math.round(line.getBoundingClientRect().height),
        titleHeight: Math.round(title.getBoundingClientRect().height),
        fontSize: Number.parseFloat(getComputedStyle(title).fontSize),
        right: line.getBoundingClientRect().right - root.getBoundingClientRect().right,
        inside: line.getBoundingClientRect().right - title.getBoundingClientRect().right,
        title: at("title"),
        year: at("year"),
        flag: at("flag"),
        city: at("city"),
        cut: title.scrollWidth > title.clientWidth,
      };
    });
    const overflow = (root as HTMLElement).scrollWidth - (root as HTMLElement).clientWidth;
    return { rows, overflow };
  });

/** Les colonnes de la première ligne d'une case, par rapport à la case (null si la colonne est masquée). */
const firstLineColumns = (cell: Locator) =>
  cell.evaluate((root) => {
    const left = root.getBoundingClientRect().left;
    const at = (part: string) => {
      const element = root.querySelector(`.agenda-${part}`) as HTMLElement;
      return element.offsetParent === null
        ? null
        : Math.round(element.getBoundingClientRect().left - left);
    };
    return { year: at("year"), flag: at("flag"), city: at("city"), title: at("title") };
  });

for (const appearance of ["light", "dark"]) {
  const name = appearance === "dark" ? "sombre" : "clair";
  for (const columns of [3, 4, 6]) {
    test(`la ligne d'un événement : un rang, colonnes alignées, ellipse, rien ne déborde, ${columns} colonnes (thème ${appearance})`, async ({
      page,
    }) => {
      await open(page, appearance, columns);
      await shot(page, `${columns}-colonnes-${name}`);
      const cell = (month: number) => page.locator(`.agenda-cell[data-month="${month}"]`);
      const measures = await measureOctober(cell(10));
      expect(measures.rows).toHaveLength(7);
      // Un seul rang, la même hauteur compacte, rien au-delà de la case.
      expect(new Set(measures.rows.map((row) => row.height)).size).toBe(1);
      for (const row of measures.rows) {
        expect(row.titleHeight).toBeLessThan(row.fontSize * 1.8);
        expect(row.right).toBeLessThanOrEqual(0.5);
        expect(row.inside).toBeGreaterThanOrEqual(-0.5);
      }
      expect(measures.overflow).toBe(0);
      // Le titre commence au même endroit pour l'événement complet, sans date, sans pays, sans ville, sans année, titre seul.
      expect(new Set(measures.rows.map((row) => row.title)).size).toBe(1);
      for (const part of ["year", "flag", "city"] as const) {
        const shown = measures.rows.map((row) => row[part]).filter((x) => x !== null);
        expect(new Set(shown).size).toBeLessThanOrEqual(1);
      }
      expect(measures.rows.some((row) => row.year !== null)).toBe(true);
      // Le long titre est coupé par une ellipse, le court ne l'est pas.
      const row = (text: string) => measures.rows.find((r) => r.text.includes(text));
      expect(row("extraordinairement")?.cut).toBe(true);
      if (columns <= 4) expect(row("Idée")?.cut).toBe(false);
      const complete = row("WebSubmit");
      // Mêmes colonnes d'une case à l'autre : la case de février (événement complet) a ses colonnes aux mêmes endroits.
      const february = await firstLineColumns(cell(2));
      expect(february).toEqual({
        year: complete?.year,
        flag: complete?.flag,
        city: complete?.city,
        title: complete?.title,
      });
    });
  }
}

test("l'info-bulle d'une ligne donne tout ce que l'écran coupe", async ({ page }) => {
  await open(page, "light", 6);
  const long = page.locator(".agenda-line", { hasText: "extraordinairement" });
  await expect(long).toHaveAttribute(
    "title",
    /Saint-Jacques-de-Compostelle\) – Un titre d'événement extraordinairement long/,
  );
});

for (const appearance of ["light", "dark"]) {
  test(`grande fenêtre : le titre et la ville ont la place, une ligne par événement (thème ${appearance})`, async ({
    page,
  }) => {
    await open(page, appearance, 4);
    await page.setViewportSize({ width: 1900, height: 1000 });
    const name = appearance === "dark" ? "sombre" : "clair";
    await shot(page, `grande-fenetre-${name}`);
    const heights = await page
      .locator('.agenda-cell[data-month="10"] .agenda-line')
      .evaluateAll((lines) => lines.map((l) => Math.round(l.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
    const title = page.locator(".agenda-line", { hasText: "WebSubmit" }).locator(".agenda-title");
    expect(await title.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  });

  test(`les archives et la liste : une ligne sur un rang, colonnes alignées (thème ${appearance})`, async ({
    page,
  }) => {
    const name = appearance === "dark" ? "sombre" : "clair";
    await open(page, appearance, 4);
    await page.getByRole("button", { name: "Archives" }).click();
    await expect(page.locator(".agenda-archives .agenda-event")).toHaveCount(1);
    await shot(page, `archives-${name}`);
    const archived = page.locator(".agenda-archives .agenda-line");
    expect((await archived.boundingBox())?.height).toBeLessThanOrEqual(34);
    await page.getByRole("button", { name: "Grille" }).click();
    await page.getByRole("radio", { name: "Vue liste" }).click();
    await expect(page.locator(".agenda-list")).toBeVisible();
    await shot(page, `liste-large-${name}`);
    const titles = await page
      .locator(".agenda-list .agenda-line .agenda-title")
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(titles).size).toBe(1);
    await page.setViewportSize({ width: 920, height: 900 });
    await group(page, 10).scrollIntoViewIfNeeded();
    await shot(page, `liste-etroite-${name}`);
    const rows = await page
      .locator(".agenda-list .agenda-line")
      .evaluateAll((lines) => lines.map((l) => Math.round(l.getBoundingClientRect().height)));
    expect(Math.max(...rows)).toBeLessThanOrEqual(34);
  });
}
