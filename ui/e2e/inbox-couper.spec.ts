// Couper puis coller un élément de l'Inbox (spécification `doc/specs/inbox.md` § 8.2) : la carte coupée est marquée ;
// ⌘V dans une note y colle un texte, une adresse web en lien titré, une image en pièce jointe qui s'affiche, puis
// l'élément quitte l'Inbox ; dans la zone de saisie d'un cahier, une image est refusée en orange et reste coupée ;
// une copie faite dans l'application retire la marque. Rust est remplacé par le faux ; le presse-papiers du Mac aussi.
import { expect, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";

const NOTES = {
  "courses.md": { content: "# Courses\npain", modified: 60 },
  "levures.md": { content: "---\ntype: cahier-de-recherche\n---\n# Levures\n", modified: 30 },
};

async function launch(page: Page) {
  await page.setViewportSize({ width: 1500, height: 900 });
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const entry = (page: Page) => page.locator(".folders [data-inbox]");
const screen = (page: Page) => page.getByRole("region", { name: "Inbox" });
const field = (page: Page) => screen(page).getByRole("textbox", { name: "Écrire dans l'Inbox" });
const card = (page: Page, text: string) => screen(page).locator(".inbox-item", { hasText: text });
const saved = (page: Page, path: string) =>
  page.evaluate((note) => window.backend.notes[note]?.content, path);

/** Active l'Inbox, puis y jette un texte, une adresse web et une image. */
async function filled(page: Page) {
  await entry(page).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await settings.getByRole("checkbox", { name: "Activer l'Inbox" }).check();
  await settings.getByRole("button", { name: "Fermer" }).click();
  await entry(page).click();
  await field(page).fill("Rappeler Paul");
  await page.keyboard.press("Meta+Enter");
  await expect(card(page, "Rappeler Paul")).toBeVisible();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "capture.png");
    data.items.add(new File(["x"], "capture.png", { type: "image/png" }));
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(screen(page).locator(".inbox-item")).toHaveCount(2);
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "https://www.inkandswitch.com/local-first/");
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(screen(page).locator(".inbox-item")).toHaveCount(3);
}

/** Ferme l'écran de l'Inbox par un dossier, puis ouvre la note de ce titre dans la liste. */
async function openNote(page: Page, title: string) {
  await page.locator(".folders-list .folder-item").first().click();
  await page.locator(".note-item", { hasText: title }).click();
  await expect(page.locator(".cm-content")).toContainText(title);
}

async function cut(page: Page, text: string) {
  await card(page, text).hover();
  await card(page, text).getByRole("button", { name: "Couper" }).click();
  await expect(card(page, text)).toHaveClass(/is-cut/);
}

/** ⌘V : le Mac colle le texte brut de son presse-papiers, que couper vient d'y mettre. */
async function pasteInto(page: Page, selector: string) {
  await page
    .locator(selector)
    .first()
    .evaluate((target) => {
      const data = new DataTransfer();
      data.setData("text/plain", window.backend.copiedMarkdown.at(-1) ?? "");
      target.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    });
}

test("couper chaque sorte et la coller dans une note : texte, lien titré, image qui s'affiche", async ({
  page,
}) => {
  await launch(page);
  await filled(page);
  await cut(page, "Rappeler Paul");
  await expect(card(page, "Rappeler Paul")).toContainText("Coupé : collez-le dans une note (⌘V)");
  await expect(screen(page).locator(".inbox-item.is-cut")).toHaveCount(1);

  await openNote(page, "Courses");
  await page.locator(".cm-line").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await pasteInto(page, ".cm-content");
  await expect.poll(() => saved(page, "courses.md")).toBe("# Courses\npain\nRappeler Paul");
  await expect(page.locator(".toast-success")).toContainText("2");
  await expect(entry(page).locator(".inbox-count")).toHaveText("2");

  await entry(page).click();
  await cut(page, "inkandswitch.com");
  await openNote(page, "Courses");
  await page.locator(".cm-line").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await pasteInto(page, ".cm-content");
  await expect
    .poll(() => saved(page, "courses.md"))
    .toContain(
      "\n[https://www.inkandswitch.com/local-first/](https://www.inkandswitch.com/local-first/)",
    );

  await entry(page).click();
  await cut(page, "capture.png");
  await openNote(page, "Courses");
  await page.locator(".cm-line").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await pasteInto(page, ".cm-content");
  await expect.poll(() => saved(page, "courses.md")).toContain("![](courses.assets/capture.png)");
  await page.locator(".cm-line").first().click();
  await expect(page.locator("img.cm-lp-image")).toHaveAttribute(
    "src",
    /courses\.assets%2Fcapture\.png/,
  );
  await expect(entry(page).locator(".inbox-count")).toBeHidden();
});

test("une image dans la zone de saisie d'un cahier : refusée en orange, elle reste coupée ; une copie retire la marque", async ({
  page,
}) => {
  await launch(page);
  await filled(page);
  await cut(page, "capture.png");
  await openNote(page, "Levures");
  await pasteInto(page, ".notebook-entry-text");
  await expect(page.locator(".toast-warning")).toContainText("ne se colle pas ici");
  await expect(page.locator(".notebook-entry-text")).toHaveValue("");

  await entry(page).click();
  await expect(card(page, "capture.png")).toHaveClass(/is-cut/);
  await expect(entry(page).locator(".inbox-count")).toHaveText("3");
  await cut(page, "Rappeler Paul");
  await expect(card(page, "capture.png")).not.toHaveClass(/is-cut/);
  await page.evaluate(() => document.dispatchEvent(new ClipboardEvent("copy", { bubbles: true })));
  await expect(screen(page).locator(".inbox-item.is-cut")).toHaveCount(0);
});

test("une adresse web dans la zone de saisie d'un cahier : son lien y arrive", async ({ page }) => {
  await launch(page);
  await filled(page);
  await cut(page, "inkandswitch.com");
  await openNote(page, "Levures");
  await pasteInto(page, ".notebook-entry-text");
  await expect(page.locator(".notebook-entry-text")).toHaveValue(
    "[https://www.inkandswitch.com/local-first/](https://www.inkandswitch.com/local-first/)",
  );
  await expect(page.locator(".toast-success")).toBeVisible();
});
