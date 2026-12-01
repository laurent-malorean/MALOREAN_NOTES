import { expect, type Page, test } from "@playwright/test";
import { openNote, waitForNote } from "./journey";

const WORKSPACE = {
  "voyage.md": { content: "# Voyage\nUn beau départ.\nvalise\nsac\ncarte", modified: 20 },
  "courses.md": { content: "# Courses\n- pain", modified: 10 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(WORKSPACE),
    folders: "[]",
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
}

const saved = (page: Page) =>
  page.evaluate(() => window.backend.notes["voyage.md"]?.content ?? null);
const bar = (page: Page) => page.getByRole("toolbar", { name: "Mise en forme" });
const button = (page: Page, name: string) => bar(page).getByRole("button", { name, exact: true });

/** Sélectionne un mot de la note par un double clic, à la souris seule. */
async function selectWord(page: Page, word: string) {
  const box = await page.evaluate((wanted) => {
    const content = document.querySelector(".cm-content") as HTMLElement;
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf(wanted) ?? -1;
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    }
    throw new Error(`mot introuvable : ${wanted}`);
  }, word);
  await page.mouse.dblclick(box.x, box.y);
}

/** L'éditeur garde le focus, et ce qui y est sélectionné. */
async function editorSelection(page: Page) {
  return page.evaluate(() => ({
    focused: document.activeElement?.closest(".cm-editor") !== null,
    selected: window.getSelection()?.toString() ?? "",
  }));
}

test("la barre est sous les onglets de la colonne, au-dessus des étiquettes et du texte, et ses bulles d'aide donnent les raccourcis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 700 });
  await launch(page);
  const barBox = await bar(page).boundingBox();
  const tabsBox = await page.getByRole("tab").first().boundingBox();
  const tagsBox = await page.locator(".column .tag-bar").boundingBox();
  const textBox = await page.locator(".cm-editor").boundingBox();
  if (!barBox || !tabsBox || !tagsBox || !textBox) throw new Error("barre, onglet ou texte absent");
  expect(barBox.y).toBeGreaterThanOrEqual(tabsBox.y + tabsBox.height - 1);
  expect(tagsBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height - 1);
  expect(textBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height - 1);
  // Plus rien de la mise en forme dans la bande du haut.
  await expect(page.locator(".window-bar").getByRole("toolbar")).toHaveCount(0);
  await expect(button(page, "Gras")).toHaveAttribute("title", "Gras");
  await expect(button(page, "Gras")).toHaveAttribute("data-shortcut", "⌘B");
  await expect(button(page, "Copier en Markdown")).toHaveAttribute("title", "Copier en Markdown");
  await expect(button(page, "Copier en Markdown")).toHaveAttribute("data-shortcut", "⌃⌘C");
});

test("Gras, Italique et Lien posent leur syntaxe autour de la sélection, qui reste dans l'éditeur", async ({
  page,
}) => {
  await launch(page);
  await selectWord(page, "beau");
  await button(page, "Gras").click();
  await expect.poll(() => saved(page)).toContain("Un **beau** départ.");
  expect(await editorSelection(page)).toEqual({ focused: true, selected: "beau" });

  await button(page, "Italique").click();
  await expect.poll(() => saved(page)).toContain("Un ***beau*** départ.");
  expect(await editorSelection(page)).toEqual({ focused: true, selected: "beau" });

  await selectWord(page, "valise");
  await button(page, "Lien").click();
  await page.getByRole("option", { name: "Une page web" }).click();
  await expect.poll(() => saved(page)).toContain("[valise](");
  expect((await editorSelection(page)).focused).toBe(true);
});

test("Lien propose « Une note ou un contenu » et « Une page web » ; le texte sélectionné devient le lien", async ({
  page,
}) => {
  await launch(page);
  await selectWord(page, "sac");
  await button(page, "Lien").click();
  await expect(page.getByRole("dialog").getByRole("option")).toHaveText([
    "Une note ou un contenu",
    "Une page web",
  ]);
  await page.getByRole("option", { name: "Une note ou un contenu" }).click();
  await page.getByRole("option", { name: /Courses/ }).click();
  await expect.poll(() => saved(page)).toContain("[[Courses|sac]]");
  expect((await editorSelection(page)).focused).toBe(true);
});

test("Lien fonctionne aussi sans sélection : le lien est écrit au curseur", async ({ page }) => {
  await launch(page);
  await page.locator(".cm-content").click();
  await button(page, "Lien").click();
  await page.getByRole("option", { name: "Une note ou un contenu" }).click();
  await page.getByRole("option", { name: /Courses/ }).click();
  await expect.poll(() => saved(page)).toContain("[[Courses]]");
});

test("les titres, les listes et la date du jour visent la ligne du curseur, à la souris seule", async ({
  page,
}) => {
  await launch(page);
  const steps: [string, string, string][] = [
    ["valise", "Titre 1", "# valise"],
    ["valise", "Titre 2", "## valise"],
    ["valise", "Titre 3", "### valise"],
    ["sac", "Liste à puces", "- sac"],
    ["carte", "Liste numérotée", "1. carte"],
  ];
  for (const [word, name, line] of steps) {
    await selectWord(page, word);
    await button(page, name).click();
    await expect.poll(() => saved(page)).toContain(`\n${line}`);
    expect((await editorSelection(page)).focused).toBe(true);
  }
  await selectWord(page, "beau");
  await button(page, "Insérer la date du jour").click();
  await expect.poll(() => saved(page)).toMatch(/^# Voyage\nUn \d{1,2}(?:er)? \S+ \d{4} départ\./);
  expect((await editorSelection(page)).focused).toBe(true);
});

test("les deux boutons de copie copient la note de la colonne active", async ({ page }) => {
  await launch(page);
  await button(page, "Copier en Markdown").click();
  await expect
    .poll(() => page.evaluate(() => window.backend.copiedMarkdown))
    .toEqual([WORKSPACE["voyage.md"].content]);
  await button(page, "Copier en texte mis en forme").click();
  await expect
    .poll(() => page.evaluate(() => window.backend.copied.map((copy) => copy.text)))
    .toEqual(["Voyage\n\nUn beau départ.\nvalise\nsac\ncarte"]);
});

test("sans note montrée, la barre n'est pas là ; elle revient avec une note", async ({ page }) => {
  await launch(page);
  await expect(bar(page).getByRole("button")).toHaveCount(12);
  await page.getByRole("button", { name: "Fermer l'onglet" }).click();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
  await openNote(page, "Courses");
  await expect(bar(page).getByRole("button")).toHaveCount(12);
  for (const each of await bar(page).getByRole("button").all()) {
    if ((await each.getAttribute("aria-label")) !== "Saisie vocale")
      await expect(each).toBeEnabled();
  }
});

test("elle n'est montrée que pour une note qu'on écrit : ni carte mentale, canvas, CRM, cahier de recherche", async ({
  page,
}) => {
  const notes = {
    "voyage.md": { content: "# Voyage\nUn beau départ.", modified: 50 },
    "carte.md": { content: "---\ntype: carte-mentale\n---\n# Carte\n\n- Un\n", modified: 40 },
    "plan.canvas": { content: JSON.stringify({ nodes: [], edges: [] }), modified: 30 },
    "clients.md": { content: "---\ntype: crm\n---\n# Clients\n", modified: 20 },
    "levures.md": {
      content: "---\ntype: cahier-de-recherche\n---\n# Levures\n",
      modified: 10,
    },
  };
  const params = new URLSearchParams({ notes: JSON.stringify(notes), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Voyage");
  await expect(bar(page)).toHaveCount(1);
  for (const title of ["Carte", "plan", "Clients", "Levures"]) {
    await page.locator(".note-item", { hasText: title }).click();
    await expect(page.getByRole("tab", { name: new RegExp(title) })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(bar(page)).toHaveCount(0);
  }
  await page.locator(".note-item", { hasText: "Voyage" }).click();
  await expect(bar(page)).toHaveCount(1);
});

test("chaque colonne a sa barre ; un bouton de la barre d'une autre colonne agit sur sa note", async ({
  page,
}) => {
  await launch(page);
  await page.getByTitle("Diviser la colonne").first().click();
  await expect(page.getByRole("region", { name: "Colonne" })).toHaveCount(2);
  // Le premier texte de la page est celui de la première colonne : on attend la note dans la seconde.
  await page.locator(".note-item", { hasText: "Courses" }).click();
  await expect(
    page.getByRole("region", { name: "Colonne" }).nth(1).locator(".cm-line").first(),
  ).toHaveText("Courses");
  await expect(bar(page)).toHaveCount(2);
  const first = page.getByRole("region", { name: "Colonne" }).first();
  await first.locator(".cm-line", { hasText: "valise" }).click();
  await first.getByRole("button", { name: "Titre 2" }).click();
  await expect.poll(() => saved(page)).toContain("\n## valise");
});

test("la mention dit « Enregistrement… » dès qu'on tape, puis « Enregistré » une fois la note écrite", async ({
  page,
}) => {
  await launch(page);
  const status = bar(page).locator(".format-saved > :visible");
  await expect(status).toHaveText("Enregistré");
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+End");
  await page.keyboard.type(" suite");
  await expect(status).toHaveText("Enregistrement…");
  await expect.poll(() => saved(page)).toContain("suite");
  await expect(status).toHaveText("Enregistré");
});

test("dans une fenêtre étroite, la barre passe à la ligne sans cacher de bouton", async ({
  page,
}) => {
  await page.setViewportSize({ width: 760, height: 700 });
  await launch(page);
  for (const each of await bar(page).getByRole("button").all()) await expect(each).toBeInViewport();
  const overflow = await bar(page).evaluate((row) => row.scrollWidth - row.clientWidth);
  expect(overflow).toBe(0);
  await button(page, "Copier en Markdown").click();
  await expect.poll(() => page.evaluate(() => window.backend.copiedMarkdown.length)).toBe(1);
});
