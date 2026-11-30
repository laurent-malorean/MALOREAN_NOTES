// Réglages > Affichage > Apparence : trois boutons segmentés (Clair, Sombre, Système), sombre par défaut ; « Système » suit le Mac en direct.
// Rust est remplacé par le faux. L'essai se fait avec un Mac en clair, puis en sombre.
import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";

const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };

async function launch(page: Page, mac: "light" | "dark") {
  await page.emulateMedia({ colorScheme: mac });
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
}

const appearance = (page: Page) => page.evaluate(() => document.documentElement.dataset.appearance);
const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function openAppearance(page: Page) {
  await page.getByRole("button", { name: "Réglages" }).click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  await settings.getByRole("tab", { name: "Affichage" }).click();
  return settings.getByRole("radiogroup", { name: "Apparence" });
}

for (const mac of ["light", "dark"] as const) {
  test(`l'apparence est sombre par défaut, avec trois choix, même avec un Mac en ${mac === "light" ? "clair" : "sombre"}`, async ({
    page,
  }) => {
    await launch(page, mac);
    expect(await appearance(page)).toBe("dark");
    const choices = await openAppearance(page);
    await expect(choices.getByRole("radio")).toHaveCount(3);
    await expect(choices.locator("label")).toHaveText(["Clair", "Sombre", "Système"]);
    await expect(choices.getByRole("radio", { name: "Sombre" })).toBeChecked();
  });
}

test("Clair puis Système : Système suit le Mac, y compris quand il change", async ({ page }) => {
  await launch(page, "dark");
  const dark = await background(page);
  const choices = await openAppearance(page);

  await choices.getByRole("radio", { name: "Clair" }).check();
  expect(await appearance(page)).toBe("light");
  const light = await background(page);
  expect(light).not.toBe(dark);

  // Clair ne suit pas le Mac.
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await appearance(page)).toBe("light");

  await choices.getByRole("radio", { name: "Système" }).check();
  expect(await appearance(page)).toBe("dark");
  expect(await background(page)).toBe(dark);

  // Le Mac passe en clair puis en sombre : l'interface suit sans recharger.
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => appearance(page)).toBe("light");
  expect(await background(page)).toBe(light);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => appearance(page)).toBe("dark");
});

test("le choix se retrouve au lancement suivant, déjà posé avant l'affichage", async ({ page }) => {
  await launch(page, "dark");
  const choices = await openAppearance(page);
  await choices.getByRole("radio", { name: "Clair" }).check();
  await page.reload();
  await waitForLaunchedNote(page, NOTES);
  expect(await appearance(page)).toBe("light");
  const second = await openAppearance(page);
  await expect(second.getByRole("radio", { name: "Clair" })).toBeChecked();
});

test("un ancien réglage « auto » devient « Système »", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("malorean.settings"))
      localStorage.setItem("malorean.settings", JSON.stringify({ appearance: "auto" }));
  });
  await launch(page, "light");
  expect(await appearance(page)).toBe("light");
  const choices = await openAppearance(page);
  await expect(choices.getByRole("radio", { name: "Système" })).toBeChecked();
});
