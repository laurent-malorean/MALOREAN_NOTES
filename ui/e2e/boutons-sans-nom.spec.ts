import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

// Garde des bulles d'aide (fiche 0136) : tout bouton sans texte à lire (une icône, un signe comme « × » ou « ＋ ») des
// écrans principaux porte un nom d'aide (`title`), donc une bulle. Le parcours monte chaque écran et inventorie.

const CANVAS = JSON.stringify({
  nodes: [
    { id: "b2b2b2b2b2b2b2b2", type: "text", text: "Idée", x: 0, y: 0, width: 200, height: 80 },
  ],
  edges: [],
});
const MAP =
  "---\ntype: carte-mentale\nracines: [{x: 0, y: 0}]\n---\n# Lancement\n\n- Clients\n  - Artisans\n";
const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n";
const CRM = "---\ntype: crm\n---\n# Clients\n";
const AGENDA = "---\ntype: agenda-12\n---\n# Salons\n";
const NOTES = {
  "courses.md": {
    content:
      "# Courses\n- ==lait==[^a-1111]\n\nVoir [[Plan]].\n\n[^a-1111]: Entier ou demi-écrémé ?\n",
    modified: 90,
  },
  "Tout/billet.md": {
    content: "# Billet\n\n[Billet.pdf](billet.assets/Billet.pdf)\n",
    modified: 85,
  },
  "Tout/plan.canvas": { content: CANVAS, modified: 80 },
  "Tout/lancement.md": { content: MAP, modified: 70 },
  "Tout/levures.md": { content: NOTEBOOK, modified: 60 },
  "Tout/clients.md": { content: CRM, modified: 50 },
  "Tout/salons.md": { content: AGENDA, modified: 40 },
  "Tout/clients/personnes/marie-durand.md": {
    content: "---\ntype: crm-personne\n---\n# Marie Durand\n",
    modified: 30,
  },
  "Tout/clients/actions/2026-11-20-devis.md": {
    content: "---\ntype: crm-action\nstatut: TODO\ndate: '2026-11-20'\n---\n# Devis\n",
    modified: 20,
  },
  "Tout/salons/embedded.md": {
    content: "---\ntype: agenda-12-evenement\nmois: 2\njour: 10\nannee: 2027\n---\n# Salon\n",
    modified: 10,
  },
};

/** Les boutons visibles sans texte à lire, et sans nom d'aide : de quoi les retrouver à l'œil. */
const unnamedButtons = (page: Page) =>
  page.evaluate(() => {
    const readable = /[\p{L}\p{N}]/u;
    const visible = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden";
    };
    return [...document.querySelectorAll("button, [role=button], summary")]
      .filter((element) => visible(element) && !readable.test(element.textContent ?? ""))
      .filter((element) => (element.getAttribute("title") ?? "") === "")
      .map(
        (element) =>
          `${element.tagName.toLowerCase()}.${element.className} ${element.getAttribute("aria-label") ?? ""}`,
      );
  });

async function launch(page: Page) {
  await page.setViewportSize({ width: 1700, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Tout"]),
    remembered: "1",
    servedPdf: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const openIn = async (page: Page, title: string) => {
  await page
    .locator(".folder-item", { hasText: title === "Courses" ? /^Toutes les notes/ : /^Tout(?!es)/ })
    .first()
    .click();
  await page.locator(".note-item", { hasText: title }).click();
};

/** Le panneau des annotations : la carte survolée montre son bouton de suppression, nommé, avec sa bulle d'aide. */
async function hoverAnnotationCard(page: Page) {
  await page.locator(".annotation-card").hover();
  const remove = page.getByRole("button", { name: "Supprimer l'annotation" });
  await expect(remove).toBeVisible();
  await expect(remove).toHaveAttribute("title", "Supprimer l'annotation");
}

/** Les colonnes Claude Code (vide, puis avec une conversation) et Codex, l'une après l'autre. */
async function checkAssistantColumns(page: Page, check: (screen: string) => Promise<void>) {
  await page.evaluate(() => window.backend.chooseMenu("toggle-claude-column"));
  await expect(page.getByRole("region", { name: "Claude Code" })).toBeVisible();
  await check("colonne Claude");
  const column = page.getByRole("region", { name: "Claude Code" });
  await column.getByRole("textbox", { name: "Message à Claude" }).fill("Bonjour");
  await column.getByRole("textbox", { name: "Message à Claude" }).press("Enter");
  await page.waitForTimeout(500);
  await column.locator("[data-new-conversation]").click();
  await check("colonne Claude, avec une conversation");
  await page.evaluate(() => window.backend.chooseMenu("toggle-claude-column"));
  await page.evaluate(() => window.backend.chooseMenu("toggle-codex-column"));
  await expect(page.getByRole("region", { name: "Codex" })).toBeVisible();
  await page.waitForTimeout(300);
  await check("colonne Codex");
  await page.evaluate(() => window.backend.chooseMenu("toggle-codex-column"));
}

test("tout bouton-icône d'un écran principal a un nom d'aide", async ({ page }) => {
  await launch(page);
  const found: Record<string, string[]> = {};
  const check = async (screen: string) => {
    found[screen] = await unnamedButtons(page);
  };
  await check("note");
  await hoverAnnotationCard(page);
  await check("note annotée, carte d'annotation survolée");
  await checkAssistantColumns(page, check);
  for (const [title, screen, select] of [
    ["Plan", "canvas", ".canvas-card"],
    ["Lancement", "carte mentale", ".mind-map-node:not(.mind-map-probe)"],
    ["Levures", "cahier de recherche", null],
    ["Clients", "CRM", ".crm-card"],
    ["Salons", "agenda", ".agenda-line, .agenda-event"],
  ] as const) {
    await openIn(page, title);
    await page.waitForTimeout(300);
    await check(screen);
    if (select === null) continue;
    await page.locator(select).first().click();
    await page.waitForTimeout(200);
    await check(`${screen}, un élément choisi`);
    await page.keyboard.press("Escape");
  }
  await openIn(page, "Billet");
  await expect(page.locator(".pdf-reader canvas").first()).toBeVisible();
  await check("note avec un lecteur de PDF");
  await openIn(page, "Courses");
  await page.evaluate(() => window.backend.chooseMenu("note-history"));
  await check("historique");
  await page.keyboard.press("Escape");
  await page.locator("input.search-field").fill("lait");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await check("recherche");
  await page.keyboard.press("Escape");
  const settings = page.getByRole("button", { name: "Réglages" });
  await settings.click();
  for (const tab of await page.getByRole("dialog", { name: "Réglages" }).getByRole("tab").all()) {
    await tab.click();
    await check(`réglages ${await tab.innerText()}`);
  }
  await page.keyboard.press("Escape");
  await page.locator("[data-trash]").click();
  await check("corbeille");
  const missing = Object.entries(found).filter(([, buttons]) => buttons.length > 0);
  expect(missing).toEqual([]);
});
