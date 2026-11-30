import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Le repère de type (fiche 0125) : la ligne verticale de couleur à gauche de chaque élément de la liste des
// notes ; une couleur de la palette par type de contenu. Une note de chaque type, la note la plus récente
// d'abord (c'est celle qui s'ouvre au lancement).
const NOTES = {
  "note.md": { content: "# Une note", modified: 90 },
  "cahier.md": { content: "---\ntype: cahier-de-recherche\n---\n# Un cahier", modified: 80 },
  "carte.md": { content: "---\ntype: carte-mentale\n---\n# Une carte\n\n- Racine\n", modified: 70 },
  "toile.canvas": { content: '{"nodes":[],"edges":[]}', modified: 60 },
  "clients.md": { content: "---\ntype: crm\n---\n# Un CRM", modified: 50 },
  "devis.md": { content: "---\ntype: crm-action\nstatut: TODO\n---\n# Une action", modified: 40 },
  "salons.md": { content: "---\ntype: agenda-12\ncolonnes: 6\n---\n# Un agenda", modified: 30 },
  "salon.md": {
    content: "---\ntype: agenda-12-evenement\nmois: 2\njour: 10\nannee: 2027\n---\n# Un salon",
    modified: 20,
  },
  "inconnu.md": { content: "---\ntype: kanban\n---\n# Un inconnu", modified: 10 },
};

// Les couleurs de la palette de l'application, telles que le navigateur les calcule.
const ARDOISE = "rgb(100, 116, 139)";
const BLEU = "rgb(37, 99, 235)";
const VERT = "rgb(34, 164, 71)";
const ORANGE = "rgb(249, 115, 22)";
const ROSE = "rgb(236, 106, 168)";
const TURQUOISE = "rgb(20, 184, 176)";

const COLORS: [string, string][] = [
  ["Une note", ARDOISE],
  ["Un cahier", BLEU],
  ["Une carte", VERT],
  ["toile", ORANGE],
  ["Un CRM", ROSE],
  ["Une action", ROSE],
  ["Un agenda", TURQUOISE],
  ["Un salon", TURQUOISE],
  ["Un inconnu", ARDOISE],
];

async function launch(page: Page) {
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Une note");
}

const itemOf = (page: Page, title: string) =>
  page.locator(".note-item").filter({ has: page.getByText(title, { exact: true }) });

/** Le repère de l'élément : sa couleur, sa largeur, son arrondi, et sa place dans l'élément. */
const markOf = (item: Locator) =>
  item.evaluate((element) => {
    const mark = getComputedStyle(element, "::before");
    const box = element.getBoundingClientRect();
    const title = element.querySelector(".note-title")?.getBoundingClientRect();
    return {
      color: mark.backgroundColor,
      width: parseFloat(mark.width),
      height: parseFloat(mark.height),
      radius: parseFloat(mark.borderTopLeftRadius),
      left: parseFloat(mark.left),
      top: parseFloat(mark.top),
      itemHeight: box.height,
      titleOffset: (title?.left ?? 0) - box.left,
    };
  });

for (const appearance of ["light", "dark"]) {
  test(`chaque élément de la liste porte, à sa gauche, une ligne de la couleur de son type : ardoise pour la note et le type inconnu, bleu, vert, orange, rose pour le CRM et ses fiches, turquoise pour l'agenda 12 et ses événements (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page);
    await page.evaluate(
      (value) => (document.documentElement.dataset.appearance = value),
      appearance,
    );
    await expect(page.locator(".note-item")).toHaveCount(COLORS.length);
    for (const [title, color] of COLORS) {
      const mark = await markOf(itemOf(page, title));
      expect(mark.color, title).toBe(color);
      expect(mark.width, title).toBe(3);
      expect(mark.radius, title).toBe(3);
    }
  });
}

test("la ligne est arrondie, presque aussi haute que l'élément, et ne pousse pas le texte : le titre est au même retrait dans tous les éléments", async ({
  page,
}) => {
  await launch(page);
  const marks = [];
  for (const [title] of COLORS) marks.push(await markOf(itemOf(page, title)));
  for (const mark of marks) {
    expect(mark.height).toBeGreaterThan(mark.itemHeight - 16);
    expect(mark.height).toBeLessThan(mark.itemHeight);
    expect(mark.top).toBeGreaterThan(0);
    // La ligne tient dans le retrait gauche : elle finit avant le début du texte.
    expect(mark.left + mark.width).toBeLessThanOrEqual(mark.titleOffset);
  }
  expect(new Set(marks.map((mark) => mark.titleOffset)).size).toBe(1);
  expect(marks[0]?.titleOffset).toBeCloseTo(11.2, 0);
});

test("la sélection et le survol gardent le repère, sa couleur et sa place", async ({ page }) => {
  await launch(page);
  const cahier = itemOf(page, "Un cahier");
  const before = await markOf(cahier);

  await cahier.hover();
  expect(await markOf(cahier)).toEqual(before);

  await cahier.click();
  await expect(cahier).toHaveClass(/selected/);
  await page.mouse.move(0, 0);
  const selected = await markOf(cahier);
  expect(selected).toEqual(before);
  expect(selected.color).toBe(BLEU);

  const fiche = itemOf(page, "Une action");
  await fiche.hover();
  expect((await markOf(fiche)).color).toBe(ROSE);
});
