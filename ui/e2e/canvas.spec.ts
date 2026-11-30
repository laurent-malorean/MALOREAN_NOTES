import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Canvas, à la souris, dans le vrai écran : création par le menu et le clic droit, affichage de chaque sorte de
// carte et de flèche (rectangles réels mesurés), thèmes clair et sombre, déplacement, double-clic, couleurs, image.
// Les captures vont dans le dossier nommé par `CAPTURES` quand il est défini.

const SHOTS = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .CAPTURES;
const card = (id: string, type: string, extra: Record<string, unknown>) => ({ id, type, ...extra });
const CANVAS = JSON.stringify({
  nodes: [
    card("a1a1a1a1a1a1a1a1", "group", {
      x: 0,
      y: 0,
      width: 760,
      height: 420,
      color: "4",
      label: "Phase 1",
    }),
    card("b2b2b2b2b2b2b2b2", "text", {
      text: "# Idées\n\nun **texte** avec [[Autre note]]",
      x: 30,
      y: 40,
      width: 280,
      height: 150,
    }),
    card("c3c3c3c3c3c3c3c3", "text", {
      text: "Priorité haute",
      x: 400,
      y: 40,
      width: 220,
      height: 80,
      color: "1",
    }),
    card("d4d4d4d4d4d4d4d4", "file", { file: "Projet.md", x: 30, y: 250, width: 280, height: 100 }),
    card("e5e5e5e5e5e5e5e5", "file", {
      file: "img/dessin.png",
      x: 400,
      y: 220,
      width: 220,
      height: 140,
    }),
    card("f6f6f6f6f6f6f6f6", "link", {
      url: "https://jsoncanvas.org",
      x: 860,
      y: 40,
      width: 300,
      height: 120,
      color: "#2563eb",
    }),
    card("a7a7a7a7a7a7a7a7", "text", {
      text: "Orange",
      x: 860,
      y: 240,
      width: 160,
      height: 60,
      color: "2",
    }),
    card("a8a8a8a8a8a8a8a8", "text", {
      text: "Jaune",
      x: 1060,
      y: 240,
      width: 160,
      height: 60,
      color: "3",
    }),
    card("a9a9a9a9a9a9a9a9", "text", {
      text: "Violet",
      x: 860,
      y: 340,
      width: 160,
      height: 60,
      color: "6",
    }),
  ],
  edges: [
    {
      id: "0101010101010101",
      fromNode: "b2b2b2b2b2b2b2b2",
      fromSide: "right",
      toNode: "c3c3c3c3c3c3c3c3",
      toSide: "left",
      label: "détaille",
    },
    {
      id: "0202020202020202",
      fromNode: "c3c3c3c3c3c3c3c3",
      fromSide: "bottom",
      toNode: "e5e5e5e5e5e5e5e5",
      toSide: "top",
      fromEnd: "arrow",
      color: "5",
    },
    {
      id: "0303030303030303",
      fromNode: "d4d4d4d4d4d4d4d4",
      fromSide: "right",
      toNode: "e5e5e5e5e5e5e5e5",
      toSide: "left",
      toEnd: "none",
    },
    {
      id: "0404040404040404",
      fromNode: "c3c3c3c3c3c3c3c3",
      fromSide: "right",
      toNode: "f6f6f6f6f6f6f6f6",
      toSide: "left",
      color: "#ec6aa8",
    },
  ],
});
const NOTES = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "plan.canvas": { content: CANVAS, modified: 10 },
};

async function launch(
  page: Page,
  notes: Record<string, { content: string; modified: number }>,
  extra: Record<string, string> = {},
) {
  const params = new URLSearchParams({
    notes: JSON.stringify(notes),
    folders: JSON.stringify(["Plans"]),
    remembered: "1",
    ...extra,
  });
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const saved = (page: Page, path: string) =>
  page.evaluate((p) => window.backend.notes[p]?.content ?? null, path);
/** Le rectangle réel d'un élément à l'écran. */
async function boxOf(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (box === null) throw new Error(`${selector} n'est pas affiché`);
  return box;
}

/** `inner` tient dans `outer` (à un point près) et n'est pas écrasé. */
function expectInside(inner: Box, outer: Box) {
  expect(inner.width).toBeGreaterThan(30);
  expect(inner.height).toBeGreaterThan(20);
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

type Box = { x: number; y: number; width: number; height: number };
const idOf = (id: string) => `.canvas-card[data-id="${id}"]`;

for (const appearance of ["dark", "light"]) {
  test(`un canvas s'affiche : cartes, flèches, groupe, couleurs, rectangles réels (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page, NOTES);
    await page.evaluate(
      (value) => (document.documentElement.dataset.appearance = value),
      appearance,
    );
    await page.locator(".note-item", { hasText: "plan" }).click();
    const view = page.locator(".canvas-view");
    await expect(view).toBeVisible();
    await expect(page.locator(".cm-editor")).toBeHidden();
    await expect(page.locator(`${idOf("b2b2b2b2b2b2b2b2")} strong`)).toHaveText("texte");
    const area = await boxOf(page, ".canvas-surface");
    expect(area.height).toBeGreaterThan(400);
    // Tout le contenu est dans la vue, à sa taille réelle (pas écrasé).
    for (const id of [
      "a1a1a1a1a1a1a1a1",
      "b2b2b2b2b2b2b2b2",
      "c3c3c3c3c3c3c3c3",
      "d4d4d4d4d4d4d4d4",
      "f6f6f6f6f6f6f6f6",
      "a9a9a9a9a9a9a9a9",
    ])
      expectInside(await boxOf(page, idOf(id)), area);
    await expect(page.locator(`${idOf("d4d4d4d4d4d4d4d4")} a.canvas-card-note`)).toHaveText(
      "Projet",
    );
    await expect(page.locator(`${idOf("a1a1a1a1a1a1a1a1")} .canvas-group-label`)).toHaveText(
      "Phase 1",
    );
    await expect(page.locator(".canvas-arrow-head")).toHaveCount(4);
    await expect(page.locator(".canvas-arrow-label")).toHaveText("détaille");
    // Les couleurs viennent de la palette : le bord de la carte rouge est rouge dans les deux thèmes.
    const red = await page
      .locator(idOf("c3c3c3c3c3c3c3c3"))
      .evaluate((e) => getComputedStyle(e).borderTopColor);
    expect(red).toBe("rgb(220, 38, 38)");
    const blue = await page
      .locator(idOf("f6f6f6f6f6f6f6f6"))
      .evaluate((e) => getComputedStyle(e).borderTopColor);
    expect(blue).toBe("rgb(37, 99, 235)");
    const target = await boxOf(page, idOf("b2b2b2b2b2b2b2b2"));
    await page.mouse.click(target.x + 20, target.y + 120);
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/canvas-${appearance === "dark" ? "sombre" : "clair"}.png`,
      });
  });
}

test("créer un canvas par le menu Fichier, double-clic pour une carte texte, déplacer, colorer, annuler", async ({
  page,
}) => {
  await launch(page, { "courses.md": NOTES["courses.md"] });
  await page.evaluate(() => window.backend.chooseMenu("new-canvas"));
  const ask = page.getByRole("dialog", { name: "Nom du nouveau canvas" });
  await ask.getByRole("textbox").fill("Atelier");
  await ask.getByRole("button", { name: "Créer" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await expect.poll(() => saved(page, "atelier.canvas")).toContain('"nodes"');
  const surface = page.locator(".canvas-surface");
  await surface.dblclick({ position: { x: 400, y: 300 } });
  await page.keyboard.type("Première idée");
  await page.keyboard.press("Escape");
  await expect(page.locator(".canvas-text-body")).toHaveText("Première idée");
  await expect.poll(() => saved(page, "atelier.canvas")).toContain("Première idée");
  const cardBox = await boxOf(page, ".canvas-card");
  await page.mouse.move(cardBox.x + 40, cardBox.y + 40);
  await page.mouse.down();
  await page.mouse.move(cardBox.x + 140, cardBox.y + 100, { steps: 5 });
  await page.mouse.up();
  const moved = await boxOf(page, ".canvas-card");
  expect(Math.round(moved.x - cardBox.x)).toBeGreaterThan(80);
  await page.getByRole("button", { name: "Couleur" }).click();
  await page.locator('.canvas-swatch[data-color="bleu"]').click();
  await expect.poll(() => saved(page, "atelier.canvas")).toContain('"color": "#2563eb"');
  // Annuler n'est plus un bouton (fiche 0133) : Cmd + Z, la vue ayant le focus après un clic sur le fond.
  await expect(page.getByRole("button", { name: "Annuler" })).toHaveCount(0);
  await page.locator(".canvas-surface").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => saved(page, "atelier.canvas")).not.toContain("#2563eb");
});

test("le clic droit sur un dossier propose « Nouveau canvas » ; le canvas s'ouvre dans ce dossier", async ({
  page,
}) => {
  await launch(page, NOTES);
  await page.locator(".folder-item", { hasText: "Plans" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Nouveau canvas" }).click();
  const ask = page.getByRole("dialog", { name: "Nom du nouveau canvas" });
  await ask.getByRole("textbox").fill("Autre plan");
  await ask.getByRole("button", { name: "Créer" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await expect.poll(() => saved(page, "Plans/autre-plan.canvas")).not.toBeNull();
});

test("l'image PNG du canvas contient chaque carte dans un cadre à 40 points de marge", async ({
  page,
}) => {
  // Les images du canvas sont servies : un export ne s'écrit que si chaque image se lit.
  await launch(page, NOTES, { servedImages: "1" });
  await page.locator(".note-item", { hasText: "plan" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await page.evaluate(() => window.backend.chooseMenu("canvas-export-image"));
  const path = "/Users/moi/Notes/plan.png";
  await expect
    .poll(() => page.evaluate((p) => window.backend.exportedImages[p]?.length ?? 0, path))
    .toBeGreaterThan(1000);
  const size = await page.evaluate(async (p) => {
    const bytes = window.backend.exportedImages[p] ?? new Uint8Array();
    const bitmap = await createImageBitmap(
      new Blob([new Uint8Array(bytes)], { type: "image/png" }),
    );
    return [bitmap.width, bitmap.height];
  }, path);
  // Cartes de 0,0 à 1220,420 : cadre de 1300 × 500 points, deux pixels par point.
  expect(size).toEqual([2600, 1000]);
});

test("choisir une image l'ajoute au canvas : la carte affiche l'image, on peut tracer une flèche vers une autre carte", async ({
  page,
}) => {
  const notes = {
    "dessins.canvas": {
      content: JSON.stringify({
        nodes: [],
        edges: [],
      }),
      modified: 10,
    },
  };
  const params = new URLSearchParams({
    notes: JSON.stringify(notes),
    folders: "[]",
    remembered: "1",
    servedImages: "1",
  });
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await page.locator(".note-item", { hasText: "dessins" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await page.evaluate(() => (document.documentElement.dataset.appearance = "dark"));
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Ajouter un média" }).click();
  await (await chooser).setFiles("e2e/served-image.png");
  const image = page.locator(".canvas-card img.canvas-card-image");
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect
    .poll(() => saved(page, "dessins.canvas"))
    .toContain('"file": "dessins.assets/served-image.png');
  // Pas d'erreur affichée.
  await expect(page.locator(".status")).not.toContainText("erreur");
  // Une autre carte, à gauche de l'image, puis une flèche de l'image vers elle.
  await page.locator(".canvas-surface").dblclick({ position: { x: 130, y: 560 } });
  await page.keyboard.type("Cible");
  await page.keyboard.press("Escape");
  await expect(page.locator(".canvas-text-body")).toHaveText("Cible");
  const from = page.locator(".canvas-card:has(img.canvas-card-image)");
  const fromBox = await boxOf(page, ".canvas-card:has(img.canvas-card-image)");
  await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
  const dot = await from.locator(".canvas-link-dot-right").boundingBox();
  if (dot === null) throw new Error("le rond de la flèche n'est pas affiché");
  const target = await boxOf(page, ".canvas-card-text");
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + 20, target.y + target.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".canvas-arrow-head")).toHaveCount(1);
  await expect.poll(() => saved(page, "dessins.canvas")).toContain('"toNode"');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/canvas-image-corrigee.png` });
});

test("une photo en hauteur ajoutée au canvas : la carte suit ses proportions, sans bande, et se redimensionne sans les déformer (thème sombre)", async ({
  page,
}) => {
  const notes = {
    "photos.canvas": { content: JSON.stringify({ nodes: [], edges: [] }), modified: 10 },
  };
  const params = new URLSearchParams({
    notes: JSON.stringify(notes),
    folders: "[]",
    remembered: "1",
    servedImages: "tall",
  });
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await page.locator(".note-item", { hasText: "photos" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await page.evaluate(() => (document.documentElement.dataset.appearance = "dark"));
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Ajouter un média" }).click();
  await (await chooser).setFiles("e2e/served-tall.png");
  const image = page.locator(".canvas-card img.canvas-card-image");
  await expect(image).toBeVisible();
  // Image de 300 × 600 : largeur 400 donnerait 800, plafonné à 600 de haut, donc 300 de large.
  await expect.poll(() => saved(page, "photos.canvas")).toContain('"width": 300');
  expect(await saved(page, "photos.canvas")).toContain('"height": 600');
  // Aucune bande : le rectangle de l'image est celui de la carte (à un point près), et il a les proportions 1 : 2.
  const cardBox = await boxOf(page, ".canvas-card:has(img.canvas-card-image)");
  const imageBox = await boxOf(page, ".canvas-card img.canvas-card-image");
  for (const key of ["x", "y", "width", "height"] as const)
    expect(Math.abs(imageBox[key] - cardBox[key])).toBeLessThanOrEqual(1);
  expect(Math.abs(cardBox.height / cardBox.width - 2)).toBeLessThan(0.02);
  const shown = await image.evaluate((img: HTMLImageElement) => [
    img.naturalWidth,
    img.naturalHeight,
  ]);
  expect(shown).toEqual([300, 600]);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/canvas-image-proportions-corrigee.png` });
  // Redimensionner à la souris par le coin bas droit conserve le rapport 1 : 2. La carte, grande, descend jusque sous la
  // barre de contrôles de la vue (en bas à droite) : un zoom arrière dégage son coin.
  await page.getByRole("button", { name: "Zoom arrière" }).click();
  await page.getByRole("button", { name: "Zoom arrière" }).click();
  const startBox = await boxOf(page, ".canvas-card:has(img.canvas-card-image)");
  await page.locator(".canvas-card:has(img.canvas-card-image)").click();
  const grip = await boxOf(page, ".canvas-card .canvas-grip-rb");
  const gx = grip.x + grip.width / 2;
  const gy = grip.y + grip.height / 2;
  await page.mouse.move(gx, gy);
  await page.mouse.down();
  await page.mouse.move(gx - 40, gy - 80, { steps: 6 });
  await page.mouse.up();
  const resized = await boxOf(page, ".canvas-card:has(img.canvas-card-image)");
  expect(resized.width).toBeLessThan(startBox.width - 20);
  expect(Math.abs(resized.height / resized.width - 2)).toBeLessThan(0.02);
  const imageAfter = await boxOf(page, ".canvas-card img.canvas-card-image");
  expect(Math.abs(imageAfter.width - resized.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(imageAfter.height - resized.height)).toBeLessThanOrEqual(1);
});

for (const appearance of ["dark", "light"]) {
  test(`le bouton « Exporter en image » de la barre de contrôles lance l'export ; son icône est mesurée (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page, NOTES, { servedImages: "1" });
    await page.evaluate((a) => (document.documentElement.dataset.appearance = a), appearance);
    await page.locator(".note-item", { hasText: "plan" }).click();
    await expect(page.locator(".canvas-view")).toBeVisible();
    const exportButton = page.getByRole("button", { name: "Exporter en image" });
    await expect(exportButton).toBeEnabled();
    await expect(exportButton).toHaveAttribute("title", "Exporter en image");
    const icon = await exportButton.evaluate((b) => {
      const svg = b.querySelector("svg") as SVGElement;
      const box = svg.getBoundingClientRect();
      const outer = b.getBoundingClientRect();
      const stroke = getComputedStyle(svg.querySelector("path") as Element).stroke;
      return {
        w: box.width,
        h: box.height,
        inside: box.left >= outer.left && box.right <= outer.right,
        stroke,
        color: getComputedStyle(b).color,
      };
    });
    expect(icon).toMatchObject({ w: 18, h: 18, inside: true });
    expect(icon.stroke).toBe(icon.color);
    expect(icon.color).toBe(appearance === "dark" ? "rgb(232, 230, 225)" : "rgb(31, 31, 31)");
    if (SHOTS && appearance === "dark")
      await page
        .locator(".view-controls")
        .screenshot({ path: `${SHOTS}/canvas-bouton-export.png` });
    await exportButton.click();
    const path = "/Users/moi/Notes/plan.png";
    await expect
      .poll(() => page.evaluate((p) => window.backend.exportedImages[p]?.length ?? 0, path))
      .toBeGreaterThan(1000);
  });
}

test("le clic droit sur le fond propose « Aller à un groupe » : la liste des groupes, puis la vue centrée sur le choisi", async ({
  page,
}) => {
  await launch(page, NOTES);
  await page.locator(".note-item", { hasText: "plan" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await page.locator(".canvas-surface").click({ button: "right", position: { x: 5, y: 5 } });
  await page.getByRole("menuitem", { name: "Aller à un groupe" }).click();
  await page.getByRole("dialog", { name: "Aller à un groupe" }).getByText("Phase 1").click();
  await expect(page.locator('.canvas-card[data-id="a1a1a1a1a1a1a1a1"]')).toHaveClass(/selected/);
});

test("la barre de contrôles remplace la colonne de droite : boutons nommés dans l'ordre, niveau de zoom, annuler au clavier seulement", async ({
  page,
}) => {
  await launch(page, NOTES);
  await page.locator(".note-item", { hasText: "plan" }).click();
  await expect(page.locator(".canvas-view")).toBeVisible();
  await expect(page.locator(".canvas-controls")).toHaveCount(0);
  const bar = page.getByRole("toolbar", { name: "Contrôles de la vue" });
  await expect(bar).toBeVisible();
  const names = await bar
    .getByRole("button")
    .evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-label")));
  expect(names).toEqual([
    "Zoom arrière",
    "Zoom avant",
    "Tout afficher",
    "Exporter en image",
    "Réglages du canvas",
    "Rétablir le zoom",
    "Aide",
  ]);
  await bar.getByRole("button", { name: "Rétablir le zoom" }).click();
  await expect(bar.locator("output")).toHaveText(/^100\s%$/);
  await bar.getByRole("button", { name: "Zoom avant" }).click();
  await expect(bar.locator("output")).toHaveText(/^125\s%$/);
  await bar.getByRole("button", { name: "Réglages du canvas" }).click();
  await expect(page.getByRole("menuitem", { name: "Lecture seule" })).toBeVisible();
});
