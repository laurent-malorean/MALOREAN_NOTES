import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Un résultat de la recherche qui est une fiche du CRM s'ouvre là où la fiche se montre (spécification du CRM,
// § 12) : une action dans le Kanban, sa fenêtre ouverte ; un projet dans l'onglet Projets, déplié ; une personne
// dans le panneau de sa fiche (fiche 0144).

const fiche = (type: string, title: string, header: string[] = []) =>
  `---\ntype: ${type}\n${header.map((line) => `${line}\n`).join("")}---\n# ${title}\n`;

const NOTES = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "clients.md": { content: fiche("crm", "Clients"), modified: 10 },
  "clients/personnes/jean-dupont.md": {
    content: fiche("crm-personne", "Jean Dupont"),
    modified: 2,
  },
  "clients/entreprises/acme.md": { content: fiche("crm-entreprise", "Acme"), modified: 1 },
  "clients/projets/refonte.md": {
    content: fiche("crm-projet", "Refonte du site", ["couleur: bleu"]),
    modified: 4,
  },
  "clients/actions/2026-11-20-devis.md": {
    content: fiche("crm-action", "Devis urgent", ["statut: TODO", "date: '2026-11-20'"]),
    modified: 5,
  },
};

async function launch(page: Page) {
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

async function find(page: Page, word: string, title: string) {
  await page.getByRole("searchbox", { name: "Rechercher", exact: true }).fill(word);
  await page.locator(".search-words .search-result", { hasText: title }).click();
}

test("une action trouvée s'ouvre dans le Kanban de son CRM, sa fenêtre ouverte", async ({
  page,
}) => {
  await launch(page);
  await find(page, "urgent", "Devis urgent");
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Kanban");
  await expect(page.locator(".crm-aw [data-field='title']")).toHaveValue("Devis urgent");
  await expect(page.locator(".cm-editor")).toBeHidden();
  await expect(page.locator(".search-window")).toBeHidden();
});

test("un projet trouvé s'ouvre dans l'onglet Projets de son CRM, déplié", async ({ page }) => {
  await launch(page);
  await find(page, "site", "Refonte du site");
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Projets");
  await expect(page.locator(".crm-project[data-project='refonte'] .crm-unfold")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.locator(".crm-aw")).toHaveCount(0);
});

test("une personne trouvée s'ouvre dans l'onglet Personnes de son CRM, sa fiche dans un panneau", async ({
  page,
}) => {
  await launch(page);
  await find(page, "dupont", "Jean Dupont");
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Personnes");
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
  await expect(page.locator(".cm-editor")).toBeHidden();
  await expect(page.locator(".search-window")).toBeHidden();
  await expect(page.locator(".tab", { hasText: "Jean Dupont" })).toHaveCount(0);
});

test("une entreprise trouvée s'ouvre dans l'onglet Entreprises de son CRM, sa fiche dans un panneau ; Échap ferme le panneau", async ({
  page,
}) => {
  await launch(page);
  await find(page, "acme", "Acme");
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Entreprises");
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Acme");
  await page.keyboard.press("Escape");
  await expect(page.locator(".crm-fp")).toHaveCount(0);
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Entreprises");
});

test("la fiche trouvée s'ouvre dans le CRM déjà ouvert, sans second onglet, et remplace le panneau déjà ouvert", async ({
  page,
}) => {
  await launch(page);
  await find(page, "dupont", "Jean Dupont");
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
  await page.keyboard.press("Escape");
  await find(page, "acme", "Acme");
  await expect(page.locator(".crm-fp")).toHaveCount(1);
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Acme");
  await expect(page.locator(".tab", { hasText: /Jean Dupont|Acme/ })).toHaveCount(0);
  await expect(page.locator(".tab", { hasText: "Clients" })).toHaveCount(1);
});
