import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Cahier de recherche, à la souris : la barre des menus, la zone de saisie en bas du cahier.
// Le texte des entrées se tape, comme toute écriture ; aucune action ne passe par un raccourci.

const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n";
const NOTES = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "Labo/levures.md": { content: NOTEBOOK, modified: 10 },
};

async function launch(page: Page, notes: Record<string, { content: string; modified: number }>) {
  const params = new URLSearchParams({
    notes: JSON.stringify(notes),
    folders: JSON.stringify(["Labo"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const choose = (page: Page, id: string) => page.evaluate((id) => window.backend.chooseMenu(id), id);
const savedContent = (page: Page, path: string) =>
  page.evaluate((name) => window.backend.notes[name]?.content ?? null, path);
const entryArea = (page: Page) => page.locator(".notebook-entry");

test("un nouveau cahier se crée par le menu Fichier, s'ouvre en lecture seule, et reçoit une entrée par sa zone de saisie en bas", async ({
  page,
}) => {
  await launch(page, { "courses.md": NOTES["courses.md"] });
  await choose(page, "new-research-notebook");
  const ask = page.getByRole("dialog", { name: "Titre du nouveau cahier de recherche" });
  await ask.getByRole("textbox").fill("Bières");
  await ask.getByRole("button", { name: "Créer" }).click();
  await expect(entryArea(page)).toBeVisible();
  const path = "bieres.md";
  expect(await savedContent(page, path)).toBe("---\ntype: cahier-de-recherche\n---\n# Bières\n");

  // Lecture seule : un clic puis une frappe dans le texte ne changent rien.
  await page.locator(".cm-line").last().click();
  await page.keyboard.type("effacé ?");
  await page.waitForTimeout(600);
  expect(await savedContent(page, path)).toBe("---\ntype: cahier-de-recherche\n---\n# Bières\n");

  // Le jour est celui de l'horloge de la fenêtre (le jour de l'essai) : « Aujourd'hui · Lundi 30 novembre ».
  await expect(entryArea(page).locator(".notebook-entry-day")).toHaveText(
    /^Aujourd'hui · \p{Lu}\p{Ll}+ (?:1er|\d{1,2}) \p{Ll}+$/u,
  );
  const text = entryArea(page).getByRole("textbox", { name: "Nouvelle entrée" });
  await expect(text).toHaveAttribute("rows", "1");
  await text.fill("Houblon A\nmousse");
  await entryArea(page).getByRole("button", { name: "Ajouter l'entrée" }).click();
  await expect(page.locator(".status")).toContainText("Entrée ajoutée au cahier");
  await expect
    .poll(() => savedContent(page, path))
    .toBe(
      "---\ntype: cahier-de-recherche\n---\n# Bières\n\n## 2026\n\n### Novembre\n\n#### Lundi 16\n\n- 18:30 - Houblon A\n  mousse\n",
    );
  await expect(page.locator(".cm-content")).toContainText("Houblon A");
  // Cahier vide : aucun numéro avant ; l'entrée ajoutée porte le numéro 0001, sans recharger.
  await expect(page.locator(".entry-number")).toHaveText(["0001"]);
  await expect(text).toHaveValue("");
});

test("hors d'un cahier, aucune zone de saisie ni commande « Ajouter au cahier »", async ({
  page,
}) => {
  await launch(page, NOTES);
  await expect(entryArea(page)).toHaveCount(0);
  await choose(page, "command-palette");
  const palette = page.getByRole("dialog", { name: "Palette de commandes" });
  await expect(palette).toBeVisible();
  await expect(palette).toContainText("Nouveau cahier de recherche");
  await expect(palette).not.toContainText("Ajouter au cahier");
});

test("la recherche trouve une entrée seule, avec son cahier", async ({ page }) => {
  const content = `${NOTEBOOK}\n## 2026\n\n### Novembre\n\n#### Lundi 16\n\n- 18:30 - du levain qui monte\n`;
  await launch(page, { ...NOTES, "Labo/levures.md": { content, modified: 10 } });
  await page.getByRole("searchbox", { name: "Rechercher" }).fill("levain");
  const results = page.locator(".search-words .search-result");
  await expect(results).toHaveCount(2);
  await expect(results.nth(0).locator(".search-type")).toHaveText("Cahier de recherche");
  await expect(results.nth(1).locator(".note-title")).toHaveText("16 novembre 2026 à 18:30");
  await expect(results.nth(1).locator(".search-type")).toHaveText("Entrée · Levures");
  await results.nth(1).click();
  await expect(entryArea(page)).toBeVisible();
});

const LONG_NOTEBOOK = `${NOTEBOOK}
## 2026

### Novembre

#### Lundi 23

- 09:42 - Première observation
- 10:15 - Observation longue : la levure monte lentement, la mousse tient bien et l'odeur reste
  franche, sans note de solvant, pendant toute la durée de la fermentation observée ce matin.

  Un paragraphe en retrait détaille la température relevée.
  - sous-puce : 19 degrés
  - sous-puce : 20 degrés
- 11:03 - Troisième observation
`;

for (const appearance of ["light", "dark"]) {
  test(`chaque entrée du cahier a sa barre à gauche, séparée de la suivante (thème ${appearance})`, async ({
    page,
  }) => {
    await launch(page, {
      ...NOTES,
      "Labo/levures.md": { content: LONG_NOTEBOOK, modified: 10 },
    });
    await page.evaluate(
      (value) => (document.documentElement.dataset.appearance = value),
      appearance,
    );
    await page.getByRole("searchbox", { name: "Rechercher" }).fill("levure");
    await page.locator(".search-words .search-result").first().click();
    await expect(page.locator(".cm-line.entry-bar-first")).toHaveCount(3);
    const bars = await page.locator(".cm-line.entry-bar").count();
    expect(bars).toBe(8);
  });
}

test("chaque entrée montre son numéro dans la marge ; un clic copie « Titre · numéro » et le dit", async ({
  page,
}) => {
  await launch(page, { ...NOTES, "Labo/levures.md": { content: LONG_NOTEBOOK, modified: 10 } });
  await page.getByRole("searchbox", { name: "Rechercher" }).fill("levure");
  await page.locator(".search-words .search-result").first().click();
  const numbers = page.locator(".entry-number");
  await expect(numbers).toHaveText(["0001", "0002", "0003"]);

  // Dans la marge : à gauche de la barre de l'entrée, sans recouvrir aucune ligne.
  const box = await numbers.nth(1).boundingBox();
  const line = await page.locator(".cm-line.entry-bar-first").nth(1).boundingBox();
  const lefts = await page
    .locator(".cm-line")
    .evaluateAll((lines) => lines.map((l) => l.getBoundingClientRect().left));
  expect(box && line && box.x + box.width <= line.x).toBe(true);
  expect(box && lefts.every((left) => box.x + box.width <= left)).toBe(true);
  // Assez grand pour se lire et se viser : la hauteur d'une cible de clic (32 px), le texte du cahier.
  expect(box && box.height).toBeGreaterThanOrEqual(32);
  const fonts = await page.evaluate(() => [
    parseFloat(getComputedStyle(document.querySelector(".entry-number") as Element).fontSize),
    parseFloat(getComputedStyle(document.querySelector(".cm-line") as Element).fontSize),
  ]);
  expect(fonts[0]).toBeGreaterThanOrEqual((fonts[1] ?? 0) - 2);

  await numbers.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toContainText("Référence copiée");
  expect(await page.evaluate(() => window.backend.copiedMarkdown)).toEqual(["[[Levures#0002]]"]);
});

const TWO_DAYS = `${LONG_NOTEBOOK}
#### Mardi 24

- 16:40 - Fermentation plus rapide.
`;

async function openNotebook(page: Page, content: string, appearance = "light") {
  await launch(page, { ...NOTES, "Labo/levures.md": { content, modified: 10 } });
  await page.evaluate((value) => (document.documentElement.dataset.appearance = value), appearance);
  await page.getByRole("searchbox", { name: "Rechercher" }).fill("levure");
  await page.locator(".search-words .search-result").first().click();
  await expect(entryArea(page)).toBeVisible();
}

for (const appearance of ["light", "dark"]) {
  test(`le cahier montre un badge, un intertitre par jour et l'heure en marge, sans en-tête ni date ISO (thème ${appearance})`, async ({
    page,
  }) => {
    await openNotebook(page, TWO_DAYS, appearance);
    const content = page.locator(".cm-content");
    await expect(page.locator(".notebook-badge-type")).toHaveText("Cahier de recherche");
    await expect(page.locator(".notebook-badge-state")).toHaveText("4 entrées · lecture seule");
    await expect(page.locator(".notebook-day")).toHaveText([
      "Lundi 23 novembre",
      "Mardi 24 novembre",
    ]);
    await expect(page.locator(".entry-time")).toHaveText(["09:42", "10:15", "11:03", "16:40"]);
    await expect(content).not.toContainText("type: cahier-de-recherche");
    await expect(content).not.toContainText("####");
    expect(await content.innerText()).not.toMatch(/\s-\s\d\d:\d\d/);
    expect(await content.innerText()).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    // L'heure est en marge, à gauche du texte de l'entrée.
    const time = await page.locator(".entry-time").first().boundingBox();
    const first = await page.locator(".cm-line.entry-bar-first").first().boundingBox();
    expect(time && first && time.x >= first.x).toBe(true);
    // Le fichier n'a pas changé.
    expect(await savedContent(page, "Labo/levures.md")).toBe(TWO_DAYS);
  });
}

test("la zone de saisie reste collée en bas quand on lit le cahier, grandit avec le texte, et ⌘↩ ajoute l'entrée", async ({
  page,
}) => {
  await openNotebook(page, TWO_DAYS);
  const area = entryArea(page);
  const text = area.getByRole("textbox", { name: "Nouvelle entrée" });
  const editor = page.locator(".cm-editor");
  const edge = async () => {
    const [a, e] = [await area.boundingBox(), await editor.boundingBox()];
    return a && e ? Math.round(e.y + e.height - (a.y + a.height)) : NaN;
  };
  const before = await edge();
  await page.locator(".cm-scroller").evaluate((el) => (el.scrollTop = 0));
  expect(await edge()).toBe(before);
  await page.locator(".cm-scroller").evaluate((el) => (el.scrollTop = el.scrollHeight));
  expect(await edge()).toBe(before);
  expect(before).toBeLessThan(60);
  // Compacte : une ligne vide ; elle grandit avec le texte, jusqu'à un maximum, puis défile.
  const empty = (await text.boundingBox())?.height ?? 0;
  expect(empty).toBeLessThan(60);
  await text.fill("a\nb\nc");
  const three = (await text.boundingBox())?.height ?? 0;
  expect(three).toBeGreaterThan(empty + 20);
  await text.fill(Array.from({ length: 30 }, (_, i) => `ligne ${i}`).join("\n"));
  const many = (await text.boundingBox())?.height ?? 0;
  expect(many).toBeGreaterThan(three);
  expect(many).toBeLessThan(8 * 40);
  expect(await text.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  // ⌘↩ ajoute l'entrée, comme le bouton ; la zone reprend une ligne.
  await text.fill("Houblon B");
  await text.press("Meta+Enter");
  await expect(page.locator(".status")).toContainText("Entrée ajoutée au cahier");
  await expect(text).toHaveValue("");
  await expect.poll(async () => (await text.boundingBox())?.height ?? 0).toBeLessThan(60);
  await expect(page.locator(".notebook-day")).toHaveText([
    "Lundi 23 novembre",
    "Mardi 24 novembre",
    "Lundi 16 novembre",
  ]);
  await expect(page.locator(".entry-time").last()).toHaveText("18:30");
  await expect(page.locator(".notebook-badge-state")).toHaveText("5 entrées · lecture seule");
});

test("le micro de la zone de saisie porte le nom et la bulle de celui de la barre de mise en forme, qui n'est pas là pour un cahier en lecture", async ({
  page,
}) => {
  await openNotebook(page, TWO_DAYS);
  const zone = entryArea(page).locator(".notebook-entry-microphone");
  await expect(zone).toBeVisible();
  await expect(zone).toHaveAttribute("aria-label", "Saisie vocale");
  await expect(zone).toHaveAttribute("title", /^Saisie vocale/);
  // Un cahier se lit : la barre de mise en forme n'y est pas (fiche 0138), sa zone d'entrée a son propre micro.
  await expect(page.getByRole("toolbar", { name: "Mise en forme" })).toHaveCount(0);
});
