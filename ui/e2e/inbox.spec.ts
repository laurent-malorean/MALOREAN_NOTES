// L'Inbox (spécification `doc/specs/inbox.md`), à la souris et au clavier : l'entrée de la barre latérale ouvre les
// réglages tant qu'elle n'est pas activée, puis l'écran ; écrire, coller, glisser des fichiers, ouvrir un texte et le
// modifier, supprimer puis annuler ; le compteur suit ; une note qui s'ouvre ferme l'écran. Rust est remplacé par le faux.
import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

const NOTES = { "courses.md": { content: "# Courses\n- pain", modified: 60 } };

async function launch(page: Page, size = { width: 1500, height: 900 }) {
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
  await page.setViewportSize(size);
}

const entry = (page: Page) => page.locator(".folders [data-inbox]");
const screen = (page: Page) => page.getByRole("region", { name: "Inbox" });
const field = (page: Page) => screen(page).getByRole("textbox", { name: "Écrire dans l'Inbox" });
const cards = (page: Page) => screen(page).locator(".inbox-item");

async function activate(page: Page) {
  await entry(page).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await expect(settings.getByRole("tab", { name: "Inbox" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(settings.locator(".inbox-settings-folder")).toHaveText("inbox/");
  await settings.getByRole("checkbox", { name: "Activer l'Inbox" }).check();
  await settings.getByRole("button", { name: "Fermer" }).click();
  await entry(page).click();
  await expect(screen(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
}

async function write(page: Page, text: string) {
  await field(page).fill(text);
  await page.keyboard.press("Meta+Enter");
  await expect(field(page)).toHaveValue("");
}

/** Colle sur l'écran, hors du champ : le texte ou les fichiers donnés. */
async function paste(page: Page, text: string, files: { name: string; type: string }[] = []) {
  await screen(page).locator(".inbox-head").click();
  await page.evaluate(
    ({ text, files }) => {
      const data = new DataTransfer();
      if (text !== "") data.setData("text/plain", text);
      for (const file of files) data.items.add(new File(["x"], file.name, { type: file.type }));
      document.dispatchEvent(new Event("beforepaste", { cancelable: true }));
      document.body.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    { text, files },
  );
}

test("pas activée, l'entrée ouvre les réglages ; activée, écrire et coller ajoutent, le compteur suit", async ({
  page,
}) => {
  await launch(page);
  await expect(entry(page).locator(".inbox-count")).toBeHidden();
  await activate(page);
  await expect(screen(page).getByText("L'Inbox est vide", { exact: false })).toBeVisible();
  await write(page, "Rappeler Paul\nau sujet du devis");
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first()).toContainText("Rappeler Paul");
  await expect(entry(page).locator(".inbox-count")).toHaveText("1");
  await paste(page, "https://www.inkandswitch.com/local-first/");
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toContainText("Aperçu indisponible");
  await expect(entry(page).locator(".inbox-count")).toHaveText("2");
  await expect(screen(page).locator(".inbox-week-now")).toBeVisible();
  await expect(page.locator(".notes-panel")).toBeHidden();

  await page.locator(".folders-list .folder-item").first().click();
  await expect(screen(page)).toBeHidden();
  await expect(page.locator(".notes-panel")).toBeVisible();
});

test("des fichiers collés : l'image est ajoutée, le fichier refusé nommé en orange", async ({
  page,
}) => {
  await launch(page);
  await activate(page);
  await paste(page, "", [
    { name: "capture.png", type: "image/png" },
    { name: "presentation.key", type: "" },
  ]);
  await expect(cards(page)).toHaveCount(1);
  const warning = page.locator(".toast-warning");
  await expect(warning).toContainText("presentation.key");
  await expect(warning).toContainText("L'autre fichier est ajouté.");
});

test("ouvrir un texte, le modifier ; supprimer puis annuler ; une note ouverte ferme l'écran", async ({
  page,
}) => {
  await launch(page);
  await activate(page);
  await write(page, "Idée : trier par couleur");
  await cards(page).first().locator(".inbox-item-open").press("Enter");
  const window = page.getByRole("dialog", { name: "Texte" });
  await expect(window).toBeVisible();
  await window.locator(".cm-content").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" et par date");
  await page.keyboard.press("Escape");
  await expect(window).toBeHidden();
  await expect(cards(page).first()).toContainText("Idée : trier par couleur et par date");

  await cards(page).first().hover();
  await cards(page).first().getByRole("button", { name: "Supprimer" }).click();
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(cards(page)).toHaveCount(1);

  await page.locator("input.search-field").fill("pain");
  await page.locator(".search-words .search-result", { hasText: "Courses" }).click();
  await expect(screen(page)).toBeHidden();
  await expect(entry(page)).not.toHaveAttribute("aria-current", "page");
});

for (const size of [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
]) {
  test(`l'écran tient dans une fenêtre de ${size.width}×${size.height}`, async ({ page }) => {
    await launch(page, size);
    await activate(page);
    await write(
      page,
      "Un texte assez long pour remplir toute la ligne de la carte, et même un peu plus",
    );
    for (const part of [".inbox-head", ".inbox-write", ".inbox-item"]) {
      const overflow = await screen(page)
        .locator(part)
        .first()
        .evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow, part).toBeLessThanOrEqual(1);
    }
    await expect(screen(page).getByRole("button", { name: /Ajouter/ })).toBeInViewport();
    const width = await screen(page)
      .locator(".inbox-item")
      .first()
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(860);
  });
}
