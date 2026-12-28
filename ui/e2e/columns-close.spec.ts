import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote, waitForNote } from "./journey";

type Notes = Record<string, { content: string; modified: number }>;

const WORKSPACE: Notes = {
  "courses.md": { content: "# Courses\n- pain", modified: 40 },
  "idee.md": { content: "# Idée\n## Détail\ntexte", modified: 30 },
  "vieille-note.md": { content: "# Vieille note\ntexte", modified: 20 },
  "projet.md": { content: "# Projet\ntexte", modified: 10 },
};

async function launch(page: Page) {
  const params = new URLSearchParams({ notes: JSON.stringify(WORKSPACE), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, WORKSPACE);
}

const columns = (page: Page) => page.getByRole("region", { name: "Colonne" });
const tabs = (page: Page, index: number) => columns(page).nth(index).getByRole("tab");
const menuChoice = (page: Page, label: string) =>
  page.getByRole("menuitem", { name: label, exact: true }).click();
const openInNewTab = (page: Page, title: string) =>
  page.locator(".note-item", { hasText: title }).click({ modifiers: ["Meta"] });

/**
 * Quatre onglets dans la première colonne : Courses, Idée, Vieille note, Projet. Les onglets
 * apparaissent avant la lecture de leur note : on attend que celle du dernier (l'onglet actif) soit
 * montrée, sinon un clic ou une frappe qui suit tombe dans la note qu'elle remplace.
 */
async function fourTabs(page: Page) {
  await launch(page);
  for (const title of ["Idée", "Vieille note", "Projet"]) await openInNewTab(page, title);
  await expect(tabs(page, 0)).toHaveCount(4);
  await waitForNote(columns(page).first(), "Projet");
}

test("« Fermer les autres » ne laisse que l'onglet cliqué, actif", async ({ page }) => {
  await fourTabs(page);
  const names = await tabs(page, 0).allTextContents();
  await tabs(page, 0).nth(1).click({ button: "right" });
  await menuChoice(page, "Fermer les autres");
  await expect(tabs(page, 0)).toHaveCount(1);
  await expect(tabs(page, 0).first()).toHaveText(names[1] as string);
  await expect(tabs(page, 0).first()).toHaveAttribute("aria-selected", "true");
  await expect(columns(page).first().locator(".cm-line").first()).toHaveText("Idée");
});

test("« Fermer les autres » est grisé pour un onglet seul dans sa colonne", async ({ page }) => {
  await launch(page);
  await tabs(page, 0).first().click({ button: "right" });
  await expect(
    page.getByRole("menuitem", { name: "Fermer les autres", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("menuitem", { name: "Fermer tout", exact: true })).toBeEnabled();
});

test("« Fermer tout » vide la colonne, qui reste là quand elle est seule", async ({ page }) => {
  await fourTabs(page);
  await tabs(page, 0).nth(2).click({ button: "right" });
  await menuChoice(page, "Fermer tout");
  await expect(columns(page)).toHaveCount(1);
  await expect(tabs(page, 0)).toHaveCount(0);
  await expect(columns(page).first().locator(".cm-placeholder")).toBeVisible();
  // Aucune note n'est perdue : on peut la rouvrir.
  await page.locator(".note-item", { hasText: "Idée" }).click();
  await expect(tabs(page, 0)).toHaveCount(1);
});

test("avec deux colonnes, l'autre n'est pas touchée ; « Fermer tout » ferme la colonne", async ({
  page,
}) => {
  await fourTabs(page);
  await tabs(page, 0).first().click({ button: "right" });
  await menuChoice(page, "Ouvrir à droite");
  await expect(columns(page)).toHaveCount(2);
  await openInNewTab(page, "Projet");
  await expect(tabs(page, 1)).toHaveCount(2);
  const right = await tabs(page, 1).allTextContents();

  await tabs(page, 0).nth(1).click({ button: "right" });
  await menuChoice(page, "Fermer les autres");
  await expect(tabs(page, 0)).toHaveCount(1);
  await expect(tabs(page, 1)).toHaveText(right);

  await tabs(page, 0).first().click({ button: "right" });
  await menuChoice(page, "Fermer tout");
  await expect(columns(page)).toHaveCount(1);
  await expect(tabs(page, 0)).toHaveText(right);
});

/**
 * On tape « bio » à la fin de Courses, le premier des quatre onglets. On attend que Courses soit
 * montrée avant de cliquer : la lecture d'une note peut tarder, et un clic ou une frappe qui la
 * devance tombe dans la note qu'on quitte ou dans le vide.
 */
async function typeInCourses(page: Page) {
  await tabs(page, 0).first().click();
  const lines = columns(page).first().locator(".cm-line");
  await waitForNote(columns(page).first(), "Courses");
  await lines.last().click();
  await page.keyboard.press("End");
  await page.keyboard.type(" bio");
  await expect(lines.last()).toHaveText("- pain bio");
}

const savedCourses = (page: Page) =>
  page.evaluate(() => window.backend.notes["courses.md"]?.content ?? null);

test("« Fermer tout » enregistre ce qui est tapé, comme « Fermer »", async ({ page }) => {
  await fourTabs(page);
  await typeInCourses(page);
  await tabs(page, 0).nth(2).click({ button: "right" });
  await menuChoice(page, "Fermer tout");
  await expect(tabs(page, 0)).toHaveCount(0);
  await expect.poll(() => savedCourses(page)).toBe("# Courses\n- pain bio");
});

test("« Fermer les autres » enregistre ce qui est tapé dans l'onglet qui se ferme", async ({
  page,
}) => {
  await fourTabs(page);
  await typeInCourses(page);
  await tabs(page, 0).nth(2).click({ button: "right" });
  await menuChoice(page, "Fermer les autres");
  await expect(tabs(page, 0)).toHaveCount(1);
  await expect.poll(() => savedCourses(page)).toBe("# Courses\n- pain bio");
});

test("« Fermer les onglets à droite » et « … à gauche » ne ferment que leur côté", async ({
  page,
}) => {
  await fourTabs(page);
  const names = await tabs(page, 0).allTextContents();
  await tabs(page, 0).nth(2).click({ button: "right" });
  await menuChoice(page, "Fermer les onglets à droite");
  await expect(tabs(page, 0)).toHaveText(names.slice(0, 3));
  await tabs(page, 0).nth(1).click({ button: "right" });
  await menuChoice(page, "Fermer les onglets à gauche");
  await expect(tabs(page, 0)).toHaveText(names.slice(1, 3));
});

test("un onglet épinglé résiste à toutes les fermetures, garde sa note, et reste épinglé au relancement", async ({
  page,
}) => {
  await fourTabs(page);
  await tabs(page, 0).first().click();
  await waitForNote(columns(page).first(), "Courses");
  await tabs(page, 0).first().click({ button: "right" });
  await menuChoice(page, "Épingler l'onglet");
  const pins = page.getByRole("button", { name: "Désépingler l'onglet" });
  await expect(pins).toHaveCount(1);
  await tabs(page, 0).first().click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Fermer", exact: true })).toBeDisabled();
  await menuChoice(page, "Fermer tout");
  await expect(tabs(page, 0)).toHaveText(["Courses"]);
  // Une autre note choisie dans la liste s'ouvre à côté.
  await page.locator(".note-item", { hasText: "Idée" }).click();
  await expect(tabs(page, 0)).toHaveText(["Courses", "Idée×"]);
  await waitForNote(columns(page).first(), "Idée");
  await page.reload();
  await expect(tabs(page, 0)).toHaveText(["Courses", "Idée×"]);
  await pins.click();
  await expect(tabs(page, 0)).toHaveText(["Courses×", "Idée×"]);
});
