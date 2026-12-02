import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Une fiche du CRM cliquée ailleurs que dans la recherche s'ouvre aussi là où elle se montre, pas comme une note :
// liens entrants, Récentes, ouverture rapide (spécification du CRM, § 12 ; fiche 0144).

const fiche = (type: string, title: string, header: string[] = [], body = "") =>
  `---\ntype: ${type}\n${header.map((line) => `${line}\n`).join("")}---\n# ${title}\n${body}`;

const NOTES = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "clients.md": { content: fiche("crm", "Clients"), modified: 10 },
  "clients/personnes/jean-dupont.md": {
    content: fiche("crm-personne", "Jean Dupont", [], "Voir [[Courses]]\n"),
    modified: 2,
  },
  "clients/actions/2026-11-20-devis.md": {
    content: fiche(
      "crm-action",
      "Devis urgent",
      ["statut: TODO", "date: '2026-11-20'"],
      "Penser aux [[Courses]]\n",
    ),
    modified: 5,
  },
};

async function launch(page: Page, recent: string[] = []) {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.addInitScript((paths) => {
    if (paths.length > 0)
      localStorage.setItem("malorean.recent:/Users/moi/Notes", JSON.stringify(paths));
  }, recent);
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const backlink = (page: Page, title: string) => page.locator(".backlink", { hasText: title });

test("les liens entrants d'une fiche du CRM montrent « Type · titre », comme les résultats de recherche ; une note, son titre seul", async ({
  page,
}) => {
  await launch(page);
  await expect(page.locator(".backlink-title")).toHaveText([
    "Action · Devis urgent",
    "Personne · Jean Dupont",
  ]);
});

test("une action des liens entrants s'ouvre dans le Kanban de son CRM, sa fenêtre ouverte", async ({
  page,
}) => {
  await launch(page);
  await backlink(page, "Devis urgent").click();
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Kanban");
  await expect(page.locator(".crm-aw [data-field='title']")).toHaveValue("Devis urgent");
  await expect(page.locator(".cm-editor")).toBeHidden();
});

test("une personne des liens entrants s'ouvre dans l'onglet Personnes de son CRM, sa fiche dans un panneau, sans onglet de fiche", async ({
  page,
}) => {
  await launch(page);
  await backlink(page, "Jean Dupont").click();
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Personnes");
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
  await expect(page.locator(".tab", { hasText: "Jean Dupont" })).toHaveCount(0);
});

test("deux fiches des liens entrants s'ouvrent l'une après l'autre dans le même CRM, sans second onglet", async ({
  page,
}) => {
  await launch(page);
  await backlink(page, "Devis urgent").click();
  await expect(page.locator(".crm-aw [data-field='title']")).toHaveValue("Devis urgent");
  await page.keyboard.press("Escape");
  await page.locator(".tab", { hasText: "Courses" }).click();
  await backlink(page, "Jean Dupont").click();
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
  await expect(page.locator(".tab", { hasText: "Clients" })).toHaveCount(1);
});

test("une personne de Récentes s'ouvre dans le panneau de sa fiche, dans son CRM", async ({
  page,
}) => {
  await launch(page, ["clients/personnes/jean-dupont.md"]);
  await page.getByRole("button", { name: "Récentes" }).click();
  await page.locator(".note-item", { hasText: "Jean Dupont" }).click();
  await expect(page.locator(".crm-tab[aria-selected='true']")).toHaveText("Personnes");
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
  await expect(page.locator(".tab", { hasText: "Jean Dupont" })).toHaveCount(0);
});

test("une action de Récentes s'ouvre dans le Kanban de son CRM ; « Ouvrir à droite » place le CRM à droite", async ({
  page,
}) => {
  await launch(page, ["clients/actions/2026-11-20-devis.md"]);
  await page.getByRole("button", { name: "Récentes" }).click();
  await page.locator(".note-item", { hasText: "Devis urgent" }).click({ button: "right" });
  await page.locator(".context-menu button", { hasText: "Ouvrir à droite" }).click();
  await expect(page.locator(".column")).toHaveCount(2);
  await expect(page.locator(".column").nth(1).locator(".tab", { hasText: "Clients" })).toHaveCount(
    1,
  );
  await expect(page.locator(".crm-aw [data-field='title']")).toHaveValue("Devis urgent");
});

test("l'ouverture rapide d'une fiche l'ouvre dans son CRM", async ({ page }) => {
  await launch(page);
  await page.keyboard.press("Meta+O");
  const picker = page.getByRole("dialog", { name: "Ouvrir une note" });
  await picker.locator("input").fill("Dupont");
  await picker.getByRole("option").first().click();
  await expect(page.locator(".crm-fp .crm-fiche-title")).toHaveText("Jean Dupont");
});
