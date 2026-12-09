// Parcours des liens d'une note : un simple clic les ouvre, un clic qui glisse sélectionne.
import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote, waitForNote } from "./journey";

type Notes = Record<string, { content: string; modified: number }>;

async function launch(page: Page, notes: Notes) {
  const params = new URLSearchParams({ notes: JSON.stringify(notes), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, notes);
}

const opened = (page: Page) => page.evaluate(() => window.backend.opened);

test("un simple clic sur un lien entre notes ouvre la note visée", async ({ page }) => {
  await launch(page, {
    "courses.md": { content: "# Courses\npain", modified: 1 },
    "lundi.md": { content: "# Lundi\nPenser aux [[courses]] demain", modified: 2 },
  });
  await page.locator(".cm-note-link", { hasText: "courses" }).click();
  await waitForNote(page, "Courses");
});

test("un simple clic sur un lien Markdown ouvre sa pièce jointe ou son adresse web", async ({
  page,
}) => {
  await launch(page, {
    "voyage.md": {
      content:
        "# Voyage\n[Billet](voyage.assets/Billet.pdf) et [la carte](https://example.com/carte)",
      modified: 1,
    },
  });
  await page.getByText("Billet", { exact: true }).click();
  await page.getByText("la carte", { exact: true }).click();
  await expect
    .poll(() => opened(page))
    .toEqual(["voyage.assets/Billet.pdf", "https://example.com/carte"]);
});

test("un clic qui glisse sur un lien sélectionne du texte sans l'ouvrir", async ({ page }) => {
  await launch(page, {
    "courses.md": { content: "# Courses\npain", modified: 1 },
    "lundi.md": { content: "# Lundi\nPenser aux [[courses]] demain", modified: 2 },
  });
  const link = await page.locator(".cm-note-link").boundingBox();
  if (!link) throw new Error("lien absent de l'écran");
  const y = link.y + link.height / 2;
  await page.mouse.move(link.x + link.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(link.x + link.width + 60, y, { steps: 5 });
  await page.mouse.up();
  const selected = await page.evaluate(() => window.getSelection()?.toString() ?? "");
  expect(selected.length).toBeGreaterThan(0);
  await expect(page.locator(".cm-line").first()).toHaveText("Lundi");
});

test("les crochets d'un lien entre notes se cachent, et reviennent quand le curseur y entre", async ({
  page,
}) => {
  await launch(page, {
    "courses.md": { content: "# Courses\npain", modified: 1 },
    "lundi.md": { content: "# Lundi\nPenser aux [[courses]] demain", modified: 2 },
  });
  const line = page.locator(".cm-line").nth(1);
  await expect(line).toHaveText("Penser aux courses demain");
  // Un clic juste après le lien place le curseur contre lui : ses crochets reviennent.
  const link = await page.locator(".cm-note-link").boundingBox();
  if (!link) throw new Error("lien absent de l'écran");
  await page.mouse.click(link.x + link.width + 1, link.y + link.height / 2);
  await expect(line).toHaveText("Penser aux [[courses]] demain");
  await waitForNote(page, "Lundi");
  // Plus loin sur la ligne, ils se cachent de nouveau.
  await page.keyboard.press("End");
  await expect(line).toHaveText("Penser aux courses demain");
  // Revenu dans le lien avec les flèches, on modifie son texte.
  for (let i = 0; i < " demain".length + 3; i++) await page.keyboard.press("ArrowLeft");
  await expect(line).toHaveText("Penser aux [[courses]] demain");
  await page.keyboard.type("x");
  await expect(line).toHaveText("Penser aux [[coursexs]] demain");
});

const scrollOf = (page: Page) =>
  page
    .locator(".cm-scroller")
    .first()
    .evaluate((element) => Math.round(element.scrollTop));

test("« ← » ramène à la note d'où l'on vient, à la même position ; « → » repart", async ({
  page,
}) => {
  const lines = Array.from({ length: 80 }, (_, i) => `ligne ${i}`);
  await launch(page, {
    "courses.md": { content: "# Courses\npain\nlait", modified: 1 },
    "lundi.md": { content: `# Lundi\n${lines.join("\n")}\nvoir [[courses]] fin`, modified: 2 },
  });
  const back = page.getByRole("button", { name: "Revenir à la note précédente" });
  const forward = page.getByRole("button", { name: "Aller à la note suivante" });
  // Dans la bande du haut (fiche 0138), toujours là : grisées tant que l'onglet n'a pas de parcours.
  await expect(back).toBeDisabled();
  await expect(forward).toBeDisabled();
  // Défilé vers le bas, le curseur posé sur « ligne 75 », le lien à l'écran.
  // Un saut d'un coup en bas s'arrête à mi-chemin dans la zone du texte de la colonne (CodeMirror n'a pas mesuré les
  // lignes hors écran) : on défile d'une page à la fois jusqu'à ce que « ligne 75 » soit dessinée.
  const scroller = page.locator(".cm-scroller").first();
  await expect
    .poll(async () => {
      await scroller.evaluate((element) => (element.scrollTop += element.clientHeight));
      return page.locator(".cm-line", { hasText: "ligne 75" }).count();
    })
    .toBe(1);
  await page.locator(".cm-line", { hasText: "ligne 75" }).click();
  const link = page.locator(".cm-note-link", { hasText: "courses" });
  await expect(link).toBeVisible();
  const scrolled = await scrollOf(page);
  expect(scrolled).toBeGreaterThan(100);
  await link.click();
  await waitForNote(page, /Courses/);
  await expect(back).toBeEnabled();
  await expect(forward).toBeDisabled();
  await back.click();
  await expect(page.locator(".cm-line", { hasText: "ligne 75" })).toBeVisible();
  await expect.poll(() => scrollOf(page)).toBe(scrolled);
  // Le curseur est revenu sur « ligne 75 » : ce qu'on tape y va.
  await page.keyboard.type("Z");
  const typed = page.locator(".cm-line", { hasText: "Z" });
  await expect(typed).toHaveCount(1);
  expect((await typed.textContent())?.replace("Z", "")).toBe("ligne 75");
  await expect(back).toBeDisabled();
  await forward.click();
  await waitForNote(page, /Courses/);
  await expect(forward).toBeDisabled();
});
