import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// L'icône de type (fiche 0137, qui remplace le repère de la fiche 0125) : à gauche de chaque élément de la liste
// des notes, le dessin de son type de contenu à la couleur de ce type (une couleur de la palette) ; plus de ligne
// verticale ni de date. Une note de chaque type, la note la plus récente d'abord (c'est celle qui s'ouvre au lancement).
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

/** L'icône de l'élément : sa couleur, sa taille, sa place par rapport au titre, et ce que l'élément ne montre plus. */
const iconOf = (item: Locator) =>
  item.evaluate((element) => {
    const icon = element.querySelector(".note-type-icon") as SVGElement;
    const box = element.getBoundingClientRect();
    const shape = icon.getBoundingClientRect();
    const title = element.querySelector(".note-title")?.getBoundingClientRect();
    return {
      color: getComputedStyle(icon).color,
      width: shape.width,
      height: shape.height,
      paths: [...icon.querySelectorAll("path")].map((path) => path.getAttribute("d")).join("|"),
      iconRight: shape.right - box.left,
      titleOffset: (title?.left ?? 0) - box.left,
      markContent: getComputedStyle(element, "::before").content,
      hasDate: element.querySelector(".note-date") !== null,
    };
  });

for (const appearance of ["light", "dark"]) {
  test(`chaque élément de la liste porte, à sa gauche, l'icône de son type à la couleur de ce type : ardoise pour la note, bleu, vert, orange, rose pour le CRM et ses fiches, turquoise pour l'agenda 12 et ses événements (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page);
    await page.evaluate(
      (value) => (document.documentElement.dataset.appearance = value),
      appearance,
    );
    await expect(page.locator(".note-item")).toHaveCount(COLORS.length);
    for (const [title, color] of COLORS) {
      const icon = await iconOf(itemOf(page, title));
      expect(icon.color, title).toBe(color);
      expect(icon.width, title).toBe(16);
      expect(icon.height, title).toBe(16);
    }
  });
}

test("un dessin par famille de types, le même pour les fiches d'un CRM et les événements d'un agenda 12", async ({
  page,
}) => {
  await launch(page);
  const drawn = new Map<string, string>();
  for (const [title] of COLORS) drawn.set(title, (await iconOf(itemOf(page, title))).paths);
  expect(drawn.get("Une action")).toBe(drawn.get("Un CRM"));
  expect(drawn.get("Un salon")).toBe(drawn.get("Un agenda"));
  expect(drawn.get("Un inconnu")).toBe(drawn.get("Une note"));
  const families = ["Une note", "Un cahier", "Une carte", "toile", "Un CRM", "Un agenda"];
  expect(new Set(families.map((title) => drawn.get(title))).size).toBe(families.length);
});

test("plus de ligne de couleur ni de date : l'icône précède le titre, qui est au même retrait dans tous les éléments", async ({
  page,
}) => {
  await launch(page);
  const icons = [];
  for (const [title] of COLORS) icons.push(await iconOf(itemOf(page, title)));
  for (const icon of icons) {
    expect(icon.markContent).toBe("none");
    expect(icon.hasDate).toBe(false);
    expect(icon.iconRight).toBeLessThanOrEqual(icon.titleOffset);
  }
  expect(new Set(icons.map((icon) => icon.titleOffset)).size).toBe(1);
  await expect(page.locator(".note-item .note-date")).toHaveCount(0);
});

test("la sélection et le survol gardent l'icône, sa couleur et sa place", async ({ page }) => {
  await launch(page);
  const cahier = itemOf(page, "Un cahier");
  const before = await iconOf(cahier);

  await cahier.hover();
  expect(await iconOf(cahier)).toEqual(before);

  await cahier.click();
  await expect(cahier).toHaveClass(/selected/);
  await page.mouse.move(0, 0);
  const selected = await iconOf(cahier);
  expect(selected).toEqual(before);
  expect(selected.color).toBe(BLEU);

  const fiche = itemOf(page, "Une action");
  await fiche.hover();
  expect((await iconOf(fiche)).color).toBe(ROSE);
});
