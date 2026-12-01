import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

// La fenêtre de recherche : une liste en deux sections (mots, sens), des filtres par type (fiche 0132, qui reprend
// l'ordre des sections de la fiche 0093 : canvas, cartes mentales, cahiers, CRM, notes en dernier), un résultat choisi
// et son aperçu, le clavier. Un canvas, une carte mentale (avec son nœud), une fiche de CRM et deux notes, trouvés par
// le même mot.
const NOTES = {
  "Notes de labo.md": { content: "# Notes de labo\n\nLa levure monte vite.", modified: 90 },
  "Idées.md": { content: "# Idées\n\nUne levure sauvage.", modified: 80 },
  "Plan.md": { content: "# Plan\n\nrien", modified: 100 },
  "Labo/schéma.canvas": { content: '{"nodes":[{"text":"levure"}],"edges":[]}', modified: 70 },
  "Labo/carte.md": {
    content:
      "---\ntype: carte-mentale\nracines: [{x: 0, y: 0}]\n---\n# Carte\n\n- Racine\n  - Levure mère\n",
    modified: 60,
  },
  "crm-fake.md": { content: "---\ntype: crm\n---\n# Prospects\n", modified: 40 },
  "crm-fake/actions/devis.md": {
    content: "---\ntype: crm-action\nstatut: TODO\n---\n# Devis levure\n",
    modified: 50,
  },
};

async function launch(page: Page) {
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Labo", "crm-fake", "crm-fake/actions"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
}

const field = (page: Page) => page.getByRole("searchbox", { name: "Rechercher" });

test("une recherche qui trouve un canvas, une carte mentale et son nœud, une fiche de CRM et deux notes les met dans la section des mots, avec un filtre par type", async ({
  page,
}) => {
  await launch(page);
  await field(page).fill("levure");

  const words = page.locator(".search-words");
  await expect(words.locator(".search-result")).toHaveCount(6);
  await expect(words.locator(".search-section-title")).toHaveText("Contient « levure »6");
  await expect(page.locator(".search-chip")).toHaveText([
    "Tout6",
    "Canvas1",
    "Cartes mentales2",
    "CRM1",
    "Notes2",
  ]);
  await expect(page.locator(".search-chip.active")).toHaveText("Tout6");
  // Le type est écrit sous le titre de ce qui n'est pas une note.
  await expect(words.locator(".search-type")).toHaveText([
    "Canvas",
    "Carte mentale",
    "Nœud · Carte",
    "Action",
  ]);
  // Le sens n'est pas prêt dans le faux : la section du bas est la ligne qui le dit.
  await expect(page.locator(".search-meaning button")).toHaveText(
    "Recherche par le sens indisponible — télécharger le modèle",
  );

  await page.locator(".search-chip", { hasText: "Notes" }).click();
  await expect(words.locator(".search-result .note-title")).toHaveText(["Notes de labo", "Idées"]);
  await expect(page.locator(".search-chip.active")).toHaveText("Notes2");
  await page.locator(".search-chip", { hasText: "Tout" }).click();
  await expect(words.locator(".search-result")).toHaveCount(6);
});

test("le fond assombri recouvre l'application sans cacher le champ, et un clic dessus ferme la fenêtre", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await launch(page);
  await field(page).fill("levure");
  const backdrop = page.locator(".search-backdrop");
  await expect(backdrop).toBeVisible();
  const color = await backdrop.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(color).not.toMatch(/rgba\(.*,\s*0\)$|transparent/);
  // Le champ reste au-dessus du fond : on peut y continuer de taper.
  const top = await field(page).evaluate((element) => {
    const box = element.getBoundingClientRect();
    return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === element;
  });
  expect(top).toBe(true);
  await page.mouse.click(30, 700);
  await expect(page.locator(".search-window")).toBeHidden();
  await expect(backdrop).toBeHidden();
  await expect(field(page)).toHaveValue("");
});

test("le premier résultat est choisi et son aperçu est affiché ; les flèches et Entrée ouvrent le résultat choisi", async ({
  page,
}) => {
  await launch(page);
  await field(page).fill("levure");
  const chosen = page.locator(".search-result.selected .note-title");
  await expect(chosen).toHaveText("Notes de labo");
  await expect(page.locator(".search-preview-title")).toHaveText("Notes de labo");
  await expect(page.locator(".search-preview-text")).toContainText("La levure monte vite.");
  await field(page).press("ArrowDown");
  await expect(chosen).toHaveText("Idées");
  await expect(page.locator(".search-preview-title")).toHaveText("Idées");
  await field(page).press("ArrowDown");
  await field(page).press("ArrowUp");
  await expect(chosen).toHaveText("Idées");
  await field(page).press("Enter");
  await expect(page.locator(".search-window")).toBeHidden();
  await expect(page.locator(".cm-line").first()).toHaveText("Idées");
});

test("le pied de fenêtre dit les touches : choisir, ouvrir, ouvrir dans un nouvel onglet", async ({
  page,
}) => {
  await launch(page);
  await field(page).fill("levure");
  await expect(page.locator(".search-help span")).toHaveText([
    "↑↓ choisir",
    "↩ ouvrir",
    "⌘↩ ouvrir dans un nouvel onglet",
  ]);
});

test("ouvrir un résultat l'ouvre, et le titre d'une section n'ouvre rien", async ({ page }) => {
  await launch(page);
  await field(page).fill("levure");
  const words = page.locator(".search-words");
  await words.locator(".search-section-title").click({ force: true });
  await expect(page.locator(".search-window")).toBeVisible();
  await words.getByRole("button", { name: /Devis levure/ }).click();
  await expect(page.locator(".search-window")).toBeHidden();
  await expect(page.locator(".crm-aw [data-field='title']")).toHaveValue("Devis levure");
});
