// Parcours des annotations (`doc/specs/annotations.md`) : annoter par le menu de la sélection, la palette et Cmd+Maj+M,
// modifier, supprimer, deux colonnes, restaurer une version, changer le type dans l'en-tête, valider l'annotation en
// attente en changeant d'onglet, couper un passage par Entrée dans une puce. Le faux Rust annote, modifie et supprime
// comme le domaine (`fake-annotation-gestures.ts`, borné par les cas partagés) ; rejoué avec la lecture ralentie.
import { expect, type Page, test } from "@playwright/test";
import { selectText, waitForNote } from "./journey";

type Notes = Record<string, { content: string; modified: number }>;

const DEVIS = "# Devis\n\nLe client a refusé le devis de mars.\n";
const ANNOTATED =
  "# Devis\n\nLe client a refusé ==le devis==[^a-1111] de mars.\n\n[^a-1111]: Pourquoi ?\n";

async function launch(
  page: Page,
  notes: Notes,
  first: string | RegExp,
  extra: Record<string, string> = {},
) {
  const params = new URLSearchParams({
    notes: JSON.stringify(notes),
    folders: "[]",
    remembered: "1",
    ...extra,
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, first);
}

const content = (page: Page, path: string) =>
  page.evaluate((p) => window.backend.notes[p]?.content ?? null, path);
const cards = (page: Page) => page.locator(".annotation-card");
const pending = (page: Page) => page.locator(".annotation-input");

/** Écrit le texte de l'annotation en attente et l'enregistre par Cmd+Entrée. */
async function write(page: Page, remark: string) {
  await expect(pending(page)).toBeFocused();
  await page.keyboard.type(remark);
  await page.keyboard.press("Meta+Enter");
}

test("annoter par le menu de la sélection : la carte en attente, puis le passage et la définition dans le fichier", async ({
  page,
}) => {
  await launch(page, { "devis.md": { content: DEVIS, modified: 1 } }, "Devis");
  await expect(page.locator(".annotations-panel")).toContainText("Aucune annotation");
  await selectText(page, "le devis");
  // Clic droit au milieu de la sélection : le menu de la sélection.
  const box = await page.evaluate(() => {
    const rect = window.getSelection()?.getRangeAt(0).getBoundingClientRect();
    return {
      x: (rect?.x ?? 0) + (rect?.width ?? 0) / 2,
      y: (rect?.y ?? 0) + (rect?.height ?? 0) / 2,
    };
  });
  await page.mouse.click(box.x, box.y, { button: "right" });
  await page.getByRole("menuitem", { name: "Annoter" }).click();
  await expect(cards(page)).toHaveCount(1);
  // Avant la validation, rien n'est écrit.
  expect(await content(page, "devis.md")).toBe(DEVIS);
  await write(page, "Pourquoi ?");
  await expect.poll(() => content(page, "devis.md")).toBe(ANNOTATED.replaceAll("a-1111", "a-0001"));
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).locator(".annotation-text")).toHaveText("Pourquoi ?");
  await expect(page.locator(".cm-annotation-passage")).toHaveText("le devis");
});

test("Ctrl+clic sur la sélection (le clic du menu contextuel du Mac), puis « Annoter » : la carte neuve s'ouvre", async ({
  page,
}) => {
  const journal = "# Jour\n\n\n\nretrtrte\n";
  await launch(page, { "jour.md": { content: journal, modified: 1 } }, "Jour");
  const word = page.locator(".cm-line", { hasText: "retrtrte" });
  await word.dblclick({ position: { x: 20, y: 8 } });
  const box = await word.boundingBox();
  if (box === null) throw new Error("la ligne du mot n'est pas à l'écran");
  // Au relâchement de Ctrl+clic, l'éditeur posait le curseur dans le mot : « Annoter » ne trouvait plus la sélection.
  await page.keyboard.down("Control");
  await page.mouse.click(box.x + 20, box.y + box.height / 2);
  await page.keyboard.up("Control");
  await page.getByRole("menuitem", { name: "Annoter" }).click();
  await write(page, "Une faute de frappe");
  await expect
    .poll(() => content(page, "jour.md"))
    .toBe("# Jour\n\n\n\n==retrtrte==[^a-0001]\n\n[^a-0001]: Une faute de frappe\n");
});

test("annoter par la palette : « Annoter la sélection »", async ({ page }) => {
  await launch(page, { "devis.md": { content: DEVIS, modified: 1 } }, "Devis");
  await selectText(page, "de mars");
  await page.keyboard.press("Meta+Shift+P");
  await page.keyboard.type("Annoter la sélection");
  await page.keyboard.press("Enter");
  await write(page, "Le mois exact");
  await expect
    .poll(() => content(page, "devis.md"))
    .toBe(
      "# Devis\n\nLe client a refusé le devis ==de mars==[^a-0001].\n\n[^a-0001]: Le mois exact\n",
    );
});

test("annoter par Cmd+Maj+M ; Échap sur une carte vide abandonne sans rien écrire", async ({
  page,
}) => {
  await launch(page, { "devis.md": { content: DEVIS, modified: 1 } }, "Devis");
  await selectText(page, "client");
  await page.keyboard.press("Meta+Shift+M");
  await expect(pending(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(cards(page)).toHaveCount(0);
  expect(await content(page, "devis.md")).toBe(DEVIS);
  await selectText(page, "client");
  await page.keyboard.press("Meta+Shift+M");
  await write(page, "Lequel ?");
  await expect
    .poll(() => content(page, "devis.md"))
    .toBe("# Devis\n\nLe ==client==[^a-0001] a refusé le devis de mars.\n\n[^a-0001]: Lequel ?\n");
});

test("modifier le texte d'une annotation, puis la supprimer : le passage reste", async ({
  page,
}) => {
  await launch(page, { "devis.md": { content: ANNOTATED, modified: 1 } }, "Devis");
  await expect(cards(page)).toHaveCount(1);
  await cards(page).locator(".annotation-text").click();
  await expect(pending(page)).toBeFocused();
  await page.keyboard.press("Meta+a");
  await page.keyboard.type("Trop cher");
  await page.keyboard.press("Meta+Enter");
  await expect
    .poll(() => content(page, "devis.md"))
    .toBe(ANNOTATED.replace("Pourquoi ?", "Trop cher"));
  await expect(cards(page).locator(".annotation-text")).toHaveText("Trop cher");
  await cards(page).hover();
  const remove = page.getByRole("button", { name: "Supprimer l'annotation" });
  await expect(remove).toHaveAttribute("title", "Supprimer l'annotation");
  await remove.click();
  await expect(cards(page)).toHaveCount(0);
  await expect.poll(() => content(page, "devis.md")).toBe(DEVIS);
  await expect(page.locator(".cm-line", { hasText: "le devis" })).toHaveText(
    "Le client a refusé le devis de mars.",
  );
});

test("deux colonnes : chaque panneau montre les annotations de sa note, annoter n'écrit que dans la sienne", async ({
  page,
}) => {
  await launch(
    page,
    {
      "devis.md": { content: ANNOTATED, modified: 2 },
      "idee.md": { content: "# Idée\n\nUne idée à creuser.\n", modified: 1 },
    },
    "Devis",
  );
  await page.getByTitle("Diviser la colonne").first().click();
  const columns = page.locator(".column");
  await expect(columns).toHaveCount(2);
  await page.locator(".note-item", { hasText: "Idée" }).click();
  await waitForNote(columns.nth(1), "Idée");
  await expect(columns.nth(0).locator(".annotation-card")).toHaveCount(1);
  await expect(columns.nth(1).locator(".annotation-card")).toHaveCount(0);
  await selectText(page, "idée à creuser", undefined, columns.nth(1).locator(".cm-content"));
  await page.keyboard.press("Meta+Shift+M");
  await write(page, "Quand ?");
  await expect
    .poll(() => content(page, "idee.md"))
    .toBe("# Idée\n\nUne ==idée à creuser==[^a-0001].\n\n[^a-0001]: Quand ?\n");
  await expect(columns.nth(1).locator(".annotation-card")).toHaveCount(1);
  await expect(columns.nth(0).locator(".annotation-card")).toHaveCount(1);
  expect(await content(page, "devis.md")).toBe(ANNOTATED);
});

test("restaurer une version : le panneau montre les annotations de la version restaurée", async ({
  page,
}) => {
  await launch(page, { "devis.md": { content: ANNOTATED, modified: 1 } }, "Devis");
  await expect(cards(page)).toHaveCount(1);
  await page.evaluate(() =>
    window.backend.changeOutside("devis.md", "# Devis\n\nSans annotation.\n"),
  );
  await expect(page.locator(".cm-line", { hasText: "Sans annotation" })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await page.evaluate(() => window.backend.chooseMenu("note-history"));
  const history = page.getByRole("dialog", { name: "Historique" });
  await history.getByRole("button", { name: "Restaurer" }).click();
  await expect(history).toBeHidden();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).locator(".annotation-text")).toHaveText("Pourquoi ?");
  expect(await content(page, "devis.md")).toBe(ANNOTATED);
});

test("changer le type dans l'en-tête : le panneau disparaît pour une carte mentale et revient pour une note", async ({
  page,
}) => {
  const note = `---\ntype: note\n---\n${ANNOTATED}`;
  await launch(page, { "devis.md": { content: note, modified: 1 } }, /Devis|type/);
  const zone = page.locator(".annotations-zone");
  await expect(cards(page)).toHaveCount(1);
  const mindMap = note.replace("type: note", "type: carte-mentale");
  await page.evaluate((text) => window.backend.changeOutside("devis.md", text), mindMap);
  await expect(zone).toBeHidden();
  expect(await content(page, "devis.md")).toBe(mindMap);
  await page.evaluate((text) => window.backend.changeOutside("devis.md", text), note);
  await expect(zone).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
});

test("une annotation en attente, son texte écrit, est validée par le changement d'onglet", async ({
  page,
}) => {
  await launch(
    page,
    {
      "devis.md": { content: DEVIS, modified: 2 },
      "idee.md": { content: "# Idée\n\nUne idée.\n", modified: 1 },
    },
    "Devis",
  );
  await page.locator(".note-item", { hasText: "Idée" }).click({ modifiers: ["Meta"] });
  await expect(page.locator(".tab")).toHaveCount(2);
  // L'onglet neuf montre sa note : attendre sa lecture avant de revenir, sinon la relecture de « Devis » arrive après.
  await waitForNote(page, "Idée");
  await page.locator(".tab", { hasText: "Devis" }).click();
  await waitForNote(page, "Devis");
  await selectText(page, "le devis");
  await page.keyboard.press("Meta+Shift+M");
  await expect(pending(page)).toBeFocused();
  await page.keyboard.type("À relancer");
  await page.locator(".tab", { hasText: "Idée" }).click();
  await waitForNote(page, "Idée");
  await expect
    .poll(() => content(page, "devis.md"))
    .toBe(ANNOTATED.replaceAll("a-1111", "a-0001").replace("Pourquoi ?", "À relancer"));
});

test("Entrée au milieu d'un passage de puce coupe la puce : l'annotation est retirée, le texte reste", async ({
  page,
}) => {
  const bullet = "# Liste\n\n- un passage annoté ici\n";
  await launch(
    page,
    {
      "liste.md": {
        content: "# Liste\n\n- un ==passage annoté==[^a-1111] ici\n\n[^a-1111]: À voir\n",
        modified: 1,
      },
    },
    "Liste",
  );
  await expect(cards(page)).toHaveCount(1);
  // Le curseur juste après « passage », au milieu du passage annoté.
  await selectText(page, "passage");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(cards(page)).toHaveCount(0);
  await expect
    .poll(() => content(page, "liste.md"))
    .toBe(bullet.replace("passage annoté", "passage\n-  annoté"));
});

test("lecture ralentie : les cartes n'apparaissent qu'après la lecture de la note ouverte, jamais celles d'avant", async ({
  page,
}) => {
  await launch(
    page,
    {
      "devis.md": { content: ANNOTATED, modified: 2 },
      "idee.md": { content: "# Idée\n\nUne idée.\n", modified: 1 },
    },
    "Devis",
    { readDelay: "400" },
  );
  await expect(cards(page)).toHaveCount(1);
  await page.locator(".note-item", { hasText: "Idée" }).click();
  await waitForNote(page, "Idée");
  await expect(cards(page)).toHaveCount(0);
  await page.locator(".note-item", { hasText: "Devis" }).click();
  await waitForNote(page, "Devis");
  await expect(cards(page)).toHaveCount(1);
});
