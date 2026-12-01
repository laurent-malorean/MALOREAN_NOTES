import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Les champs de recherche du CRM (Kanban, Personnes, Entreprises) montrent leur texte d'invite en entier, dans
// les six langues et aux trois tailles de fenêtre : « Rechercher une entreprise » ne doit pas finir en
// « Rechercher une entrepris ». On écrit l'invite dans le champ : si le texte dépasse la place que le champ lui
// laisse (marges et loupe comprises), le champ défile (`scrollWidth` > `clientWidth`).

/** Les six langues de l'interface, chacune avec la langue du Mac qui la choisit. */
const LOCALES = ["fr-FR", "en-US", "pt-BR", "it-IT", "es-ES", "de-DE"];
const SIZES = [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
];
const TABS = [
  { tab: "kanban", field: ".crm-search" },
  { tab: "people", field: ".crm-list-search" },
  { tab: "companies", field: ".crm-list-search" },
];

const fiche = (type: string, title: string) => `---\ntype: ${type}\n---\n# ${title}\n`;
const NOTES = {
  "courses.md": { content: "# Courses\n- lait", modified: 20 },
  "clients.md": { content: fiche("crm", "Clients"), modified: 10 },
  "clients/entreprises/acme.md": { content: fiche("crm-entreprise", "Acme"), modified: 1 },
  "clients/personnes/jean-dupont.md": {
    content: fiche("crm-personne", "Jean Dupont"),
    modified: 2,
  },
};

async function openClients(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
  await page.locator(".note-item", { hasText: "Clients" }).click();
}

for (const locale of LOCALES) {
  test.describe(locale, () => {
    test.use({ locale });
    for (const size of SIZES) {
      test(`les invites de recherche du CRM sont entières à ${size.width} sur ${size.height}`, async ({
        page,
      }) => {
        await openClients(page, size);
        for (const { tab, field } of TABS) {
          await page.locator(`.crm-tab[data-tab="${tab}"]`).click();
          const input = page.locator(field).first();
          await expect(input).toBeVisible();
          const cut = await input.evaluate((element) => {
            const search = element as HTMLInputElement;
            const placeholder = search.placeholder;
            search.value = placeholder;
            return { placeholder, by: search.scrollWidth - search.clientWidth };
          });
          expect(cut.by, `${tab} : « ${cut.placeholder} » est coupé`).toBeLessThanOrEqual(0);
        }
      });
    }
  });
}
