import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Le reporting de la semaine (`doc/specs/reporting-hebdomadaire.md`) : la commande ouvre, et crée seulement s'il
// n'existe pas, le reporting de la semaine d'aujourd'hui (le lundi 16 novembre 2026, semaine 47) ; les réglages de
// l'espace de travail (dossier, premier jour de la semaine, jours actifs) sont gardés par Rust ; le reporting porte le
// repère de type turquoise.
type Notes = Record<string, { content: string; modified: number }>;

const WORKSPACE: Notes = { "courses.md": { content: "# Courses\npain", modified: 30 } };
const WEEK = "agenda52/2026/47-16Nov-22Nov.md";
const TITLE = "# Semaine 47 : du 16 novembre au 22 novembre 2026";
const TURQUOISE = "rgb(20, 184, 176)";

async function launch(page: Page, notes: Notes = WORKSPACE) {
  const params = new URLSearchParams({ notes: JSON.stringify(notes), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, /./);
}

const tabs = (page: Page) => page.getByRole("region", { name: "Colonne" }).getByRole("tab");
const noteAt = (page: Page, path: string) =>
  page.evaluate((name) => window.backend.notes[name]?.content ?? null, path);
const paths = (page: Page) => page.evaluate(() => Object.keys(window.backend.notes).sort());

async function runCommand(page: Page) {
  await page.keyboard.press("Meta+Shift+P");
  await page.keyboard.type("Reporting de la semaine");
  const palette = page.getByRole("dialog", { name: "Palette de commandes" });
  await expect(palette.getByRole("option")).toHaveText(["Reporting de la semaine"]);
  await page.keyboard.press("Enter");
}

/** La partie « Reporting » de l'onglet Écriture des réglages. */
const settingsTab = async (page: Page) => {
  await page.getByRole("button", { name: "Réglages" }).click();
  const dialog = page.getByRole("dialog", { name: "Réglages" });
  await dialog.getByRole("tab", { name: "Écriture" }).click();
  return { dialog, reporting: dialog.getByRole("group", { name: "Reporting", exact: true }) };
};

const checkbox = (reporting: Locator, day: string) =>
  reporting.getByRole("checkbox", { name: day, exact: true });

test("la commande crée le reporting de la semaine avec une section par jour actif et l'ouvre ; la relancer ne le recrée ni ne le réécrit", async ({
  page,
}) => {
  await launch(page);
  await runCommand(page);
  await expect(tabs(page)).toHaveText([
    "Courses×",
    "Semaine 47 : du 16 novembre au 22 novembre 2026×",
  ]);
  await expect(page.locator(".cm-line", { hasText: TITLE.replace("# ", "") })).toBeVisible();
  expect(await noteAt(page, WEEK)).toBe(
    `---\ntype: reporting\n---\n${TITLE}\n` +
      "\n## Lundi 16 novembre\n\n## Mardi 17 novembre\n\n## Mercredi 18 novembre\n" +
      "\n## Jeudi 19 novembre\n\n## Vendredi 20 novembre\n",
  );
  await expect(page.locator(".folder-item", { hasText: "agenda52" })).toBeVisible();

  // Le texte écrit dans la section du jour reste : la commande ne réécrit jamais le fichier.
  await page.locator(".cm-line", { hasText: "Lundi 16 novembre" }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" : revue du devis");
  await expect.poll(() => noteAt(page, WEEK)).toContain("## Lundi 16 novembre : revue du devis");
  const written = await noteAt(page, WEEK);

  await page.getByRole("tab", { name: /^Courses/ }).click();
  await runCommand(page);
  await expect(tabs(page)).toHaveCount(2);
  expect(await noteAt(page, WEEK)).toBe(written);
  expect((await paths(page)).filter((path) => path.startsWith("agenda52/"))).toEqual([WEEK]);
});

test("la commande est aussi dans le menu Fichier de l'application, sans raccourci, et l'ouvre", async ({
  page,
}) => {
  await launch(page);
  const menu = await page.evaluate(() => window.backend.menu);
  const entry = menu[1]?.entries.find((e) => e.kind === "command" && e.id === "weekly-reporting");
  expect(entry).toMatchObject({ label: "Reporting de la semaine" });
  expect(entry).toMatchObject({ accelerator: null });
  await page.evaluate(() => window.backend.chooseMenu("weekly-reporting"));
  await expect(tabs(page)).toHaveCount(2);
  expect(await noteAt(page, WEEK)).toContain("type: reporting");
});

test("les réglages du reporting : dossier, premier jour et jours actifs sont gardés, et la commande les suit", async ({
  page,
}) => {
  await launch(page);
  let { dialog, reporting } = await settingsTab(page);
  await expect(reporting.getByLabel("Dossier des reportings")).toHaveValue("agenda52");
  await expect(reporting.getByLabel("Premier jour de la semaine")).toHaveValue("monday");
  const order = () => reporting.locator(".reporting-days label").allTextContents();
  const MONDAY_FIRST = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
  const SUNDAY_FIRST = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  expect(await order()).toEqual(MONDAY_FIRST);
  await expect(checkbox(reporting, "Vendredi")).toBeChecked();
  await expect(checkbox(reporting, "Samedi")).not.toBeChecked();

  await reporting.getByLabel("Dossier des reportings").selectOption({ label: "Nouveau dossier…" });
  await reporting.getByLabel("Nom du nouveau dossier").fill("Suivi");
  await reporting.getByLabel("Nom du nouveau dossier").press("Enter");
  await expect(reporting.getByLabel("Dossier des reportings")).toHaveValue("Suivi");
  await reporting.getByLabel("Premier jour de la semaine").selectOption({ label: "Dimanche" });
  expect(await order()).toEqual(SUNDAY_FIRST);
  await checkbox(reporting, "Samedi").check();
  await checkbox(reporting, "Mardi").uncheck();
  await dialog.getByRole("button", { name: "Fermer" }).click();

  // Gardés par le moteur : relus à la réouverture, puis après un rechargement de la page.
  for (const reload of [false, true]) {
    if (reload) await launch(page);
    ({ dialog, reporting } = await settingsTab(page));
    await expect(reporting.getByLabel("Dossier des reportings")).toHaveValue("Suivi");
    await expect(reporting.getByLabel("Premier jour de la semaine")).toHaveValue("sunday");
    expect(await order()).toEqual(SUNDAY_FIRST);
    await expect(checkbox(reporting, "Mardi")).not.toBeChecked();
    await expect(checkbox(reporting, "Samedi")).toBeChecked();
    await expect(checkbox(reporting, "Dimanche")).not.toBeChecked();
    await dialog.getByRole("button", { name: "Fermer" }).click();
  }

  // La semaine du dimanche 15 au samedi 21 novembre est la semaine 46 ; seuls les jours actifs ont une section.
  await runCommand(page);
  const created = "Suivi/2026/46-15Nov-21Nov.md";
  await expect(tabs(page)).toHaveCount(2);
  expect(await noteAt(page, created)).toBe(
    "---\ntype: reporting\n---\n# Semaine 46 : du 15 novembre au 21 novembre 2026\n" +
      "\n## Lundi 16 novembre\n\n## Mercredi 18 novembre\n\n## Jeudi 19 novembre\n" +
      "\n## Vendredi 20 novembre\n\n## Samedi 21 novembre\n",
  );
  expect((await paths(page)).filter((path) => path.startsWith("agenda52/"))).toEqual([]);
});

test("la dernière case cochée est grisée avec sa raison, et se libère dès qu'une autre est cochée", async ({
  page,
}) => {
  await launch(page);
  const { reporting } = await settingsTab(page);
  for (const day of ["Mardi", "Mercredi", "Jeudi", "Vendredi"])
    await checkbox(reporting, day).uncheck();
  const last = checkbox(reporting, "Lundi");
  const reason = reporting.getByText(
    "Au moins un jour reste actif : cette case ne peut pas être décochée.",
  );
  await expect(last).toBeChecked();
  await expect(last).toBeDisabled();
  await expect(reason).toBeVisible();
  await checkbox(reporting, "Dimanche").check();
  await expect(last).toBeEnabled();
  await expect(reason).toBeHidden();
});

test("un reporting porte l'icône de type turquoise dans la liste des notes, comme l'Agenda 12", async ({
  page,
}) => {
  await launch(page, {
    ...WORKSPACE,
    "agenda.md": { content: "---\ntype: agenda-12\n---\n# Un agenda", modified: 20 },
    "semaine.md": { content: `---\ntype: reporting\n---\n${TITLE}\n`, modified: 10 },
  });
  const markOf = (title: string) =>
    page
      .locator(".note-item")
      .filter({ has: page.getByText(title, { exact: true }) })
      .evaluate(
        (element) => getComputedStyle(element.querySelector(".note-type-icon") as Element).color,
      );
  expect(await markOf("Semaine 47 : du 16 novembre au 22 novembre 2026")).toBe(TURQUOISE);
  expect(await markOf("Un agenda")).toBe(TURQUOISE);
  expect(await markOf("Courses")).not.toBe(TURQUOISE);
});
