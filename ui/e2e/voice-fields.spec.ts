// Saisie vocale dans tous les champs de texte de l'application (fiche 0140) : le micro de l'en-tête de la colonne et le raccourci
// écrivent dans le champ qui a le focus, ici le champ « Description » et le champ « Commentaire » de la fenêtre d'une action du CRM,
// et un champ qui n'a rien de spécial (la recherche dans toutes les notes). Le moteur est le faux (`window.backend.emitVoice`).
import { expect, type Page, test } from "@playwright/test";
import { say, toast, voice } from "./voice-journey";
import { waitForNote } from "./journey";

const note = (content: string, modified: number) => ({ content, modified });
const NOTES = {
  "courses.md": note("# Courses\n- lait", 20),
  "clients.md": note("---\ntype: crm\n---\n# Clients\n", 10),
  "clients/actions/2026-11-20-devis.md": note(
    "---\ntype: crm-action\nstatut: TODO\ndate: '2026-11-20'\n---\n# Devis\n\nPour 3 postes\n",
    5,
  ),
};
const DEVIS = "clients/actions/2026-11-20-devis.md";

async function launch(page: Page) {
  await page.setViewportSize({ width: 1700, height: 900 });
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Clients"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Courses");
}

const saved = (page: Page, path: string) =>
  page.evaluate((name) => window.backend.notes[name]?.content ?? null, path);
const panel = (page: Page) => page.locator(".action-window-panel");
/** Le micro de l'en-tête de la colonne, celui d'un contenu sans barre de mise en forme (CRM, canvas, carte mentale, fiche). */
const headerMic = (page: Page) => page.locator(".column-header .column-microphone");
/** Le micro de l'en-tête de la fenêtre d'une action : son fond assombri garde la souris, la bande du haut n'est pas atteignable. */
const panelMic = (page: Page) => page.locator(".action-window-head .panel-microphone");

async function openDevis(page: Page) {
  await launch(page);
  await page.locator(".note-item", { hasText: "Clients" }).click();
  await page.locator(".crm-card", { hasText: "Devis" }).click();
  await expect(panel(page)).toBeVisible();
}

/** Le curseur à la fin du champ, qui a le focus. */
async function cursorAtEnd(field: ReturnType<Page["locator"]>) {
  await field.focus();
  await field.evaluate((element) => {
    const area = element as HTMLTextAreaElement;
    area.setSelectionRange(area.value.length, area.value.length);
  });
}

test("CRM : le micro de l'en-tête est grisé sans champ, actif dans un champ, et la bulle dit quoi faire", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".note-item", { hasText: "Clients" }).click();
  await expect(page.locator(".crm-card", { hasText: "Devis" })).toBeVisible();
  await expect(headerMic(page)).toBeDisabled();
  await expect(headerMic(page)).toHaveAttribute(
    "title",
    "Saisie vocale : placez le curseur dans un champ de texte",
  );
  await page.locator(".crm-search").first().click();
  await expect(headerMic(page)).toBeEnabled();
  await expect(headerMic(page)).toHaveAttribute("title", "Saisie vocale");
  // Un clic sur le micro ne fait pas perdre le focus au champ ; la dictée y écrit.
  await headerMic(page).click();
  await expect(headerMic(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".crm-search").first()).toBeFocused();
  await say(page, { kind: "listening" });
  await say(page, { kind: "fixed", text: "devis" });
  await expect(page.locator(".crm-search").first()).toHaveValue("devis");
  await headerMic(page).click();
  await say(page, { kind: "ended" });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(headerMic(page)).toBeDisabled();
});

test("CRM : la dictée écrit dans le champ « Description » de la fenêtre d'une action, et s'enregistre à la sortie du champ", async ({
  page,
}) => {
  await openDevis(page);
  const description = panel(page).getByRole("textbox", { name: "Description" });
  await expect(panelMic(page)).toBeDisabled();
  await cursorAtEnd(description);
  await expect(panelMic(page)).toBeEnabled();
  await panelMic(page).click();
  await expect(panelMic(page)).toHaveAttribute("aria-pressed", "true");
  // Le clic sur le micro n'a pas fait perdre le focus au champ.
  await expect(description).toBeFocused();
  await expect(description).toHaveClass(/dictating/);
  await say(page, { kind: "listening" });
  await say(page, { kind: "provisional", text: "et un" });
  await expect(description).toHaveValue("Pour 3 postes et un");
  await say(page, { kind: "provisional", text: "et un écran" });
  await say(page, { kind: "fixed", text: "et un écran." });
  await expect(description).toHaveValue("Pour 3 postes et un écran.");
  await panelMic(page).click();
  await expect(panelMic(page)).toHaveAttribute("aria-pressed", "false");
  await say(page, { kind: "ended" });
  await expect(description).not.toHaveClass(/dictating/);
  // Quitter le champ enregistre la description, avec le texte dicté.
  await panel(page).getByRole("textbox", { name: "Titre" }).click();
  await expect.poll(() => saved(page, DEVIS)).toContain("Pour 3 postes et un écran.");
});

test("CRM : la dictée, lancée par le raccourci, écrit dans le champ « Commentaire », et « Ajouter le commentaire » l'enregistre", async ({
  page,
}) => {
  await openDevis(page);
  const comment = panel(page).getByRole("textbox", { name: "Ajouter un commentaire" });
  await comment.click();
  await page.keyboard.press("Control+Shift+D");
  await expect(panelMic(page)).toHaveAttribute("aria-pressed", "true");
  await say(page, { kind: "listening" });
  await say(page, { kind: "provisional", text: "Rappeler" });
  await say(page, { kind: "fixed", text: "Rappeler jeudi." });
  await expect(comment).toHaveValue("Rappeler jeudi.");
  // Échap arrête la dictée (sans fermer la fenêtre de l'action) ; le texte provisoire en cours est fixé.
  await say(page, { kind: "provisional", text: "Merci" });
  await page.keyboard.press("Escape");
  await say(page, { kind: "fixed", text: "Merci" });
  await say(page, { kind: "ended" });
  await expect(comment).toHaveValue("Rappeler jeudi. Merci");
  expect((await voice(page)).stops).toBe(1);
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("button", { name: "Ajouter le commentaire" }).click();
  await expect.poll(() => saved(page, DEVIS)).toContain("· Rappeler jeudi. Merci");
});

test("la dictée s'arrête quand le champ perd le focus : le texte provisoire est fixé, le moteur n'écrit plus", async ({
  page,
}) => {
  await openDevis(page);
  const comment = panel(page).getByRole("textbox", { name: "Ajouter un commentaire" });
  await comment.click();
  await panelMic(page).click();
  await say(page, { kind: "listening" });
  await say(page, { kind: "provisional", text: "bonjour" });
  await expect(comment).toHaveValue("bonjour");
  await panel(page).getByRole("textbox", { name: "Description" }).click();
  await expect.poll(async () => (await voice(page)).stops).toBe(1);
  await say(page, { kind: "fixed", text: "bonjour" });
  await say(page, { kind: "ended" });
  await expect(comment).toHaveValue("bonjour");
  await expect(panel(page).getByRole("textbox", { name: "Description" })).toHaveValue(
    "Pour 3 postes",
  );
});

test("un champ ordinaire de l'application est dicté sans rien de plus : la recherche dans toutes les notes", async ({
  page,
}) => {
  await launch(page);
  const search = page.getByRole("searchbox", { name: "Rechercher" });
  await expect(search).toBeVisible();
  await search.click();
  await page.keyboard.press("Control+Shift+D");
  await say(page, { kind: "listening" });
  await say(page, { kind: "fixed", text: "courses" });
  await expect(search).toHaveValue("courses");
  await page.keyboard.press("Control+Shift+D");
  await say(page, { kind: "ended" });
  await expect(search).toHaveValue("courses");
  await expect(toast(page, "Saisie vocale")).toHaveCount(0);
});

test("sans champ de texte, le raccourci dit où placer le curseur", async ({ page }) => {
  await openDevis(page);
  await expect(panel(page)).toBeFocused();
  await page.keyboard.press("Control+Shift+D");
  await expect(
    toast(page, "Saisie vocale : placez le curseur dans un champ de texte"),
  ).toBeVisible();
  expect((await voice(page)).starts).toBe(0);
});
