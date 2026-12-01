// Saisie vocale (fiche 0103), à la souris et au clavier : le micro de la bande du haut, le texte provisoire grisé,
// le texte fixé, l'annulation, l'arrêt, les erreurs, et l'onglet « Saisie vocale » des réglages. Le moteur est
// remplacé par le faux : les événements sont écrits d'avance (`window.backend.emitVoice`), aucun vrai micro.
import { expect, type Page, test } from "@playwright/test";
import { detailText } from "./detail-text";
import {
  cursorAtEnd,
  grey,
  launch,
  lastLine,
  listen,
  mic,
  say,
  settings,
  toast,
  voice,
} from "./voice-journey";
import { waitForNote } from "./journey";

test("le micro est dans la bande du haut, avant le sélecteur de date, avec son raccourci dans la bulle", async ({
  page,
}) => {
  await launch(page);
  await expect(mic(page)).toBeEnabled();
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌃⇧D");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  const names = await page
    .getByRole("toolbar", { name: "Mise en forme" })
    .getByRole("button")
    .evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-label")));
  expect(names.indexOf("Saisie vocale") + 1).toBe(names.indexOf("Insérer la date du jour"));
  const sizes = await page.evaluate(() => {
    const box = (label: string) =>
      document
        .querySelector(`.format-bar [aria-label="${label}"]`)
        ?.getBoundingClientRect()
        .toJSON();
    return [box("Saisie vocale"), box("Insérer la date du jour")].map((b) => [b.width, b.height]);
  });
  expect(sizes[0]).toEqual(sizes[1]);
});

test("un clic démarre l'écoute au curseur, l'éditeur garde le focus ; un second clic l'arrête", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  expect((await voice(page)).starts).toBe(1);
  await expect(page.locator(".cm-content")).toBeFocused();
  await say(page, { kind: "level", value: 0.8 });
  await expect(mic(page).locator(".voice-level")).toBeVisible();
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌃⇧D");
  expect((await voice(page)).stops).toBe(1);
  await expect(page.locator(".cm-content")).toBeFocused();
});

test("la préparation de la langue fait tourner l'icône, puis l'écoute commence", async ({
  page,
}) => {
  await launch(page);
  await cursorAtEnd(page);
  await page.evaluate(() => void (window.backend.voice.silentStart = true));
  await mic(page).click();
  await say(page, { kind: "preparing" });
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale : préparation de la langue…");
  await say(page, { kind: "listening" });
  await expect(mic(page)).toHaveAttribute("title", "Arrêter la saisie vocale");
});

test("le texte provisoire est grisé et remplacé, le texte fixé entre dans la note, une seule annulation", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "provisional", text: "bon" });
  await say(page, { kind: "provisional", text: "bonjour tout" });
  await expect(grey(page)).toHaveCount(1);
  await expect(grey(page)).toHaveText(" bonjour tout");
  await expect(lastLine(page)).toHaveText("Un beau départ. bonjour tout");
  await say(page, { kind: "fixed", text: "Bonjour tout le monde." });
  await expect(grey(page)).toHaveCount(0);
  await say(page, { kind: "provisional", text: "comment" });
  await say(page, { kind: "fixed", text: "Comment allez-vous ?" });
  await say(page, { kind: "provisional", text: "très bien" });
  await expect(lastLine(page)).toHaveText(
    "Un beau départ. Bonjour tout le monde. Comment allez-vous ? très bien",
  );
  // Le provisoire n'est pas dans la note enregistrée.
  await expect
    .poll(() => page.evaluate(() => window.backend.notes["voyage.md"]?.content))
    .toBe("# Voyage\n\nUn beau départ. Bonjour tout le monde. Comment allez-vous ?");
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await expect(lastLine(page)).toHaveText(
    "Un beau départ. Bonjour tout le monde. Comment allez-vous ? très bien",
  );
  await page.keyboard.press("ControlOrMeta+Z");
  await expect(lastLine(page)).toHaveText("Un beau départ.");
});

test("le curseur reste visible et la note longue défile avec le texte fixé", async ({ page }) => {
  await launch(page);
  await listen(page);
  for (let n = 0; n < 40; n++) await say(page, { kind: "fixed", text: `Phrase numéro ${n}.` });
  const visible = await page.evaluate(() => {
    const caret = window.getSelection()?.getRangeAt(0).getBoundingClientRect();
    const view = document.querySelector(".cm-scroller")?.getBoundingClientRect();
    return !!caret && !!view && caret.bottom <= view.bottom + 1 && caret.top >= view.top - 1;
  });
  expect(visible).toBe(true);
});

test("taper pendant l'écoute fixe le texte provisoire tel quel, et l'écoute continue", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "provisional", text: "alors" });
  await page.keyboard.type("!");
  await expect(grey(page)).toHaveCount(0);
  await expect(lastLine(page)).toHaveText("Un beau départ.! alors");
  await say(page, { kind: "provisional", text: "alors voilà" });
  await expect(grey(page)).toHaveText(" voilà");
  await say(page, { kind: "fixed", text: "alors voilà." });
  await expect(lastLine(page)).toHaveText("Un beau départ.! alors voilà.");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
});

test("déplacer le curseur fixe le texte provisoire, et l'écoute continue à la nouvelle place", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "provisional", text: "alors" });
  await page.keyboard.press("ArrowLeft");
  await expect(grey(page)).toHaveCount(0);
  await expect(lastLine(page)).toHaveText("Un beau départ. alors");
  await say(page, { kind: "fixed", text: "oui" });
  await expect(lastLine(page)).toHaveText("Un beau départ oui. alors");
});

test("Ctrl+Maj+D démarre et arrête l'écoute ; Cmd+Maj+D reste la date du jour", async ({
  page,
}) => {
  await launch(page);
  await cursorAtEnd(page);
  await page.keyboard.press("Control+Shift+D");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cm-content")).toBeFocused();
  await page.waitForTimeout(150);
  await page.keyboard.press("Control+Shift+D");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect((await voice(page)).starts).toBe(1);
  expect((await voice(page)).stops).toBe(1);
});

test("Échap arrête l'écoute et fixe le texte provisoire", async ({ page }) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "provisional", text: "à bientôt" });
  await page.keyboard.press("Escape");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await expect(grey(page)).toHaveCount(0);
  await expect(lastLine(page)).toHaveText("Un beau départ. à bientôt");
  expect((await voice(page)).stops).toBe(1);
});

test("changer de note arrête l'écoute et garde le texte provisoire dans la note quittée", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "provisional", text: "dernier mot" });
  await page.locator(".note-item", { hasText: "Courses" }).click();
  await waitForNote(page, "Courses");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect((await voice(page)).stops).toBe(1);
  await expect(grey(page)).toHaveCount(0);
  await expect(lastLine(page)).toHaveText("pain");
  await expect
    .poll(() => page.evaluate(() => window.backend.notes["voyage.md"]?.content))
    .toBe("# Voyage\n\nUn beau départ. dernier mot");
  expect(await page.evaluate(() => window.backend.notes["courses.md"]?.content)).toBe(
    "# Courses\n\npain",
  );
});

test("le silence est dit par un bref message, puis le micro revient au repos", async ({ page }) => {
  await launch(page);
  await listen(page);
  await say(page, { kind: "silence" });
  await say(page, { kind: "ended" });
  await expect(toast(page, "Saisie vocale arrêtée : silence")).toBeVisible();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
});

test("une erreur du moteur est montrée telle quelle ; la saisie peut être relancée", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await say(page, {
    kind: "failed",
    reason: "stopped",
    error: detailText("La saisie vocale s'est arrêtée."),
  });
  await say(page, { kind: "ended" });
  await expect(toast(page, "La saisie vocale s'est arrêtée.")).toHaveClass(/toast-error/);
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
});

test("accès refusé : le micro est grisé, un clic ouvre le message et son bouton ouvre les réglages de macOS", async ({
  page,
}) => {
  await launch(page, "denied");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale : accès au micro refusé");
  await expect(mic(page)).toHaveClass(/voice-unavailable/);
  await mic(page).click();
  const message = toast(page, "La saisie vocale a besoin du micro et de la reconnaissance vocale.");
  await expect(message).toBeVisible();
  await message.getByRole("button", { name: "Ouvrir les réglages de macOS" }).click();
  expect((await voice(page)).privacyOpened).toBe(1);
  expect((await voice(page)).starts).toBe(0);
});

test("premier clic : l'accès est demandé par le moteur, puis l'écoute commence", async ({
  page,
}) => {
  await launch(page, "undecided");
  await cursorAtEnd(page);
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  expect((await voice(page)).access).toBe("allowed");
});

test("macOS trop ancien : le micro est grisé et la bulle dit pourquoi", async ({ page }) => {
  await launch(page, "old");
  await expect(mic(page)).toBeDisabled();
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale : macOS 26 minimum");
});

test("le micro est grisé hors d'un éditeur de texte : canvas ; actif dans un cahier de recherche (sa zone de saisie)", async ({
  page,
}) => {
  await launch(page);
  await expect(mic(page)).toBeEnabled();
  await page.locator(".note-item", { hasText: "Levures" }).click();
  await expect(page.locator(".notebook-entry-text")).toBeVisible();
  // Un cahier se lit : pas de barre de mise en forme (fiche 0138), le micro est celui de sa zone de saisie.
  const zone = page.locator(".notebook-entry-microphone");
  await expect(mic(page)).toHaveCount(0);
  await expect(zone).toBeEnabled();
  await expect(zone).toHaveAttribute("title", "Saisie vocale");
  await expect(zone).toHaveAttribute("data-shortcut", "⌃⇧D");
  // Un canvas n'est pas un éditeur de texte : ni barre de mise en forme, ni micro.
  await page.locator(".note-item", { hasText: "plan" }).click();
  await expect(mic(page)).toHaveCount(0);
  await expect(zone).toHaveCount(0);
  await page.locator(".note-item", { hasText: "Courses" }).click();
  await expect(mic(page)).toBeEnabled();
});

test("Réglages, onglet « Saisie vocale » : la langue, le téléchargement, l'échec et « Réessayer »", async ({
  page,
}) => {
  await launch(page);
  await page.getByRole("button", { name: "Réglages" }).click();
  await settings(page).getByRole("tab", { name: "Saisie vocale" }).click();
  const panel = settings(page).getByRole("tabpanel");
  await expect(panel).toContainText("Le son reste sur le Mac");
  const language = panel.getByRole("combobox", { name: "Langue" });
  await expect(language).toHaveValue("");
  await expect(panel.locator(".voice-status")).toHaveText("français (France) : prête");
  await language.selectOption("en-US");
  await expect(panel.locator(".voice-status")).toHaveText("anglais (États-Unis) : à télécharger");
  expect(await page.evaluate(() => window.backend.voice.chosen)).toBe("en-US");

  await page.evaluate(() => {
    window.backend.voice.failNextPrepare =
      "Le modèle de la langue n'a pas pu être téléchargé : vérifiez la connexion, puis réessayez.";
    window.backend.voice.prepareDelay = 300;
  });
  await panel.getByRole("button", { name: "Télécharger le modèle de langue" }).click();
  await expect(panel.locator(".voice-status")).toHaveText("Préparation de la langue…");
  await expect(panel.getByRole("alert")).toHaveText(
    "Le modèle de la langue n'a pas pu être téléchargé : vérifiez la connexion, puis réessayez.",
  );
  await panel.getByRole("button", { name: "Réessayer" }).click();
  await expect(panel.locator(".voice-status")).toHaveText("anglais (États-Unis) : prête");
  expect(await page.evaluate(() => window.backend.voice.prepared)).toEqual(["en-US"]);
  await language.selectOption("");
  await expect(panel.locator(".voice-status")).toHaveText("français (France) : prête");
});

test("changer de langue pendant l'écoute est refusé, avec le message du moteur", async ({
  page,
}) => {
  await launch(page);
  await listen(page);
  await page.getByRole("button", { name: "Réglages" }).click();
  await settings(page).getByRole("tab", { name: "Saisie vocale" }).click();
  await settings(page).getByRole("combobox", { name: "Langue" }).selectOption("en-US");
  await expect(toast(page, "Arrêtez la saisie vocale avant de changer de langue.")).toBeVisible();
  await expect(settings(page).getByRole("combobox", { name: "Langue" })).toHaveValue("");
});

/** Les réglages, onglet « Saisie vocale » ouvert. */
async function openVoiceSettings(page: Page) {
  await page.getByRole("button", { name: "Réglages" }).click();
  await settings(page).getByRole("tab", { name: "Saisie vocale" }).click();
  return settings(page).getByRole("tabpanel");
}

test("Réglages : choisir le raccourci de la saisie vocale ; la bulle, le clavier et le rétablissement le suivent", async ({
  page,
}) => {
  await launch(page);
  const panel = await openVoiceSettings(page);
  const key = panel.locator(".shortcut-key");
  await expect(key).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Rétablir le raccourci par défaut" }),
  ).toBeHidden();
  await key.click();
  await expect(key).toHaveText("Appuyez sur la combinaison…");
  await page.keyboard.press("Control+Shift+E");
  await expect(panel.getByRole("button", { name: "Raccourci : ⌃⇧E" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBe("Ctrl+Maj+E");
  await page.keyboard.press("Escape");
  await expect(settings(page)).toBeHidden();
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌃⇧E");

  await cursorAtEnd(page);
  await page.keyboard.press("Control+Shift+D");
  expect((await voice(page)).starts).toBe(0);
  await page.keyboard.press("Control+Shift+E");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  // Une bascule ne bascule qu'une fois par pression : un doigt ne presse pas deux fois en moins de 100 ms.
  await page.waitForTimeout(150);
  await page.keyboard.press("Control+Shift+E");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");

  const again = await openVoiceSettings(page);
  await again.getByRole("button", { name: "Rétablir le raccourci par défaut" }).click();
  await expect(again.getByRole("button", { name: "Raccourci : ⌃⇧D" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBeNull();
  await page.keyboard.press("Escape");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌃⇧D");
});

test("Réglages : un raccourci déjà pris est refusé en nommant la commande ; Échap annule la saisie sans fermer les réglages", async ({
  page,
}) => {
  await launch(page);
  const panel = await openVoiceSettings(page);
  const key = panel.locator(".shortcut-key");
  await key.click();
  await page.keyboard.press("Meta+B");
  await expect(panel.getByRole("alert").filter({ hasText: "Gras" })).toHaveText(
    "Ce raccourci est déjà pris par « Gras ».",
  );
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBeNull();
  await key.click();
  await page.keyboard.press("Escape");
  await expect(settings(page)).toBeVisible();
  await expect(key).toHaveText("⌃⇧D");
  await key.click();
  await page.keyboard.press("Shift+D");
  await expect(panel.getByRole("alert").filter({ hasText: "Ctrl ou Cmd" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBeNull();
});

test("Réglages : les bips sont décochés par défaut ; cochés, un bip joue au début et un à la fin, y compris au silence", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const notes: number[] = [];
    (window as unknown as { notes: number[] }).notes = notes;
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const oscillator = create.call(this);
      notes.push(0);
      return oscillator;
    };
  });
  const notes = (page: Page) =>
    page.evaluate(() => (window as unknown as { notes: number[] }).notes.length);
  await launch(page);
  await listen(page);
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect(await notes(page)).toBe(0);

  const panel = await openVoiceSettings(page);
  const box = panel.getByRole("checkbox", { name: "Bip au début et à la fin de la dictée" });
  await expect(box).not.toBeChecked();
  await box.check();
  expect(await page.evaluate(() => window.backend.voice.beeps)).toBe(true);
  await page.keyboard.press("Escape");
  await listen(page);
  await expect.poll(() => notes(page)).toBe(2);
  await mic(page).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => notes(page)).toBe(4);

  await listen(page);
  await expect.poll(() => notes(page)).toBe(6);
  await say(page, { kind: "silence" });
  await say(page, { kind: "ended" });
  await expect.poll(() => notes(page)).toBe(8);
});

/** Presse et relâche une touche de modificateur seule (un tapotement), dans les 500 ms. */
async function tap(page: Page, code: string) {
  await page.keyboard.down(code);
  await page.keyboard.up(code);
}

/** Choisit le raccourci dans les réglages par un tapotement de cette touche, puis ferme les réglages. */
async function chooseTap(page: Page, code: string) {
  const panel = await openVoiceSettings(page);
  await panel.locator(".shortcut-key").click();
  await tap(page, code);
  await page.keyboard.press("Escape");
  await expect(settings(page)).toBeHidden();
}

test("Réglages : choisir Cmd droite seule ; elle s'écrit ⌘ droite, la bulle la dit, un tapotement démarre et arrête l'écoute", async ({
  page,
}) => {
  await launch(page);
  const panel = await openVoiceSettings(page);
  const key = panel.locator(".shortcut-key");
  await key.click();
  await expect(key).toHaveText("Appuyez sur la combinaison…");
  await page.keyboard.down("MetaRight");
  await expect(key).toHaveText("Appuyez sur la combinaison…");
  await page.keyboard.up("MetaRight");
  await expect(panel.getByRole("button", { name: "Raccourci : ⌘ droite" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBe("Cmd droite");
  await page.keyboard.press("Escape");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌘ droite");

  await cursorAtEnd(page);
  await tap(page, "MetaRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cm-content")).toBeFocused();
  await tap(page, "MetaRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect(await voice(page)).toMatchObject({ starts: 1, stops: 1 });

  const again = await openVoiceSettings(page);
  await again.getByRole("button", { name: "Rétablir le raccourci par défaut" }).click();
  await expect(again.getByRole("button", { name: "Raccourci : ⌃⇧D" })).toBeVisible();
  await page.keyboard.press("Escape");
  await tap(page, "MetaRight");
  expect((await voice(page)).starts).toBe(1);
});

test("Cmd droite seule : l'autre côté, un maintien, une combinaison et Cmd + clic ne déclenchent rien ; Cmd droite + C garde son effet", async ({
  page,
}) => {
  await launch(page);
  await chooseTap(page, "MetaRight");
  await cursorAtEnd(page);
  await page.evaluate(() => {
    (window as unknown as { copies: number }).copies = 0;
    document.addEventListener("copy", () => (window as unknown as { copies: number }).copies++);
  });

  await tap(page, "MetaLeft");
  await page.keyboard.down("MetaRight");
  await page.waitForTimeout(650);
  await page.keyboard.up("MetaRight");
  await page.keyboard.down("MetaRight");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("MetaRight");
  await page.keyboard.down("MetaRight");
  await page.locator(".cm-line").first().click();
  await page.keyboard.up("MetaRight");
  expect((await voice(page)).starts).toBe(0);

  await page.keyboard.press("Meta+A");
  await page.keyboard.down("MetaRight");
  await page.keyboard.press("KeyC");
  await page.keyboard.up("MetaRight");
  expect((await voice(page)).starts).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { copies: number }).copies)).toBe(1);
});

test("Option droite seule démarre l'écoute, et aussi dans un champ de formulaire (la recherche)", async ({
  page,
}) => {
  await launch(page);
  await chooseTap(page, "AltRight");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌥ droite");
  await cursorAtEnd(page);
  await tap(page, "AltRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  await tap(page, "AltRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("searchbox").first().click();
  await tap(page, "AltRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  await tap(page, "AltRight");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect(await voice(page)).toMatchObject({ starts: 2, stops: 2 });
});

test("Réglages : F5 seule est permise et lance l'écoute ; une touche qui tape du texte est refusée avec son message", async ({
  page,
}) => {
  await launch(page);
  const panel = await openVoiceSettings(page);
  const key = panel.locator(".shortcut-key");
  await expect(panel).toContainText("La touche Fn n'est pas lisible par l'application.");
  await key.click();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("alert").filter({ hasText: "ne peut pas servir" })).toBeVisible();
  await key.click();
  await page.keyboard.press("D");
  await expect(panel.getByRole("alert").filter({ hasText: "tape du texte" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBeNull();
  await key.click();
  await page.keyboard.press("F5");
  await expect(panel.getByRole("button", { name: "Raccourci : F5" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBe("F5");
  await page.keyboard.press("Escape");
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "F5");

  await cursorAtEnd(page);
  await page.keyboard.press("F5");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(150);
  await page.keyboard.press("F5");
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  expect(await voice(page)).toMatchObject({ starts: 1, stops: 1 });
});

test("un raccourci avec Option (Ctrl+Option+E) bascule deux fois de suite ; puis le raccourci par défaut de même (28/11)", async ({
  page,
}) => {
  await launch(page);
  const panel = await openVoiceSettings(page);
  await panel.locator(".shortcut-key").click();
  await page.keyboard.press("Control+Alt+E");
  await expect(panel.getByRole("button", { name: "Raccourci : ⌃⌥E" })).toBeVisible();
  expect(await page.evaluate(() => window.backend.voice.shortcut)).toBe("Ctrl+Alt+E");
  await page.keyboard.press("Escape");
  await expect(settings(page)).toBeHidden();
  await expect(mic(page)).toHaveAttribute("title", "Saisie vocale");
  await expect(mic(page)).toHaveAttribute("data-shortcut", "⌃⌥E");

  await cursorAtEnd(page);
  const toggle = async (chord: string, listening: boolean) => {
    await page.waitForTimeout(150);
    await page.keyboard.press(chord);
    await expect(mic(page)).toHaveAttribute("aria-pressed", String(listening));
    if (listening) await say(page, { kind: "listening" });
    else await say(page, { kind: "ended" });
  };
  await toggle("Control+Alt+E", true);
  await expect(page.locator(".cm-content")).toBeFocused();
  await toggle("Control+Alt+E", false);
  await toggle("Control+Alt+E", true);
  await toggle("Control+Alt+E", false);
  expect(await voice(page)).toMatchObject({ starts: 2, stops: 2 });
  // Le texte de la note n'a reçu aucun caractère composé (Option+E tape « ´ »).
  await expect(lastLine(page)).toHaveText("Un beau départ.");

  const again = await openVoiceSettings(page);
  await again.getByRole("button", { name: "Rétablir le raccourci par défaut" }).click();
  await page.keyboard.press("Escape");
  await toggle("Control+Shift+D", true);
  await toggle("Control+Shift+D", false);
  await toggle("Control+Shift+D", true);
  await toggle("Control+Shift+D", false);
  expect(await voice(page)).toMatchObject({ starts: 4, stops: 4 });
});
