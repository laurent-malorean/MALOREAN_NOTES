import { expect, type Page, test } from "@playwright/test";
import { waitForLaunchedNote } from "./journey";
import { AUTOMATIC, LANGUAGE_NAMES, LANGUAGES } from "./languages";

// Le réglage « Langue » (fiche 0122) : choisir une langue enregistre d'abord ce qui est tapé, garde le choix pour toute
// l'application (Rust, et une copie lue avant tout au démarrage), puis recharge la fenêtre dans la nouvelle langue.
// « Automatique » suit la langue du Mac (ici celle du navigateur).

const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };

async function launch(page: Page) {
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1" });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForLaunchedNote(page, NOTES);
}

const languageList = (page: Page) => page.locator("#setting-interfaceLanguage");

test("la liste des langues : Automatique, puis chaque langue écrite dans sa propre langue", async ({
  page,
}) => {
  await launch(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.getByRole("button", { name: "Réglages" }).click();
  await expect(languageList(page).locator("option")).toHaveText(["Automatique", ...LANGUAGE_NAMES]);
  await expect(languageList(page)).toHaveValue("auto");
  await expect(page.getByRole("combobox", { name: "Langue de l'interface" })).toBeVisible();
});

test("choisir English enregistre ce qui est tapé, garde le choix, puis recharge la fenêtre en anglais", async ({
  page,
}) => {
  await launch(page);
  await page.locator(".cm-content").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" et du lait");
  // Le faux Rust repart à zéro avec la page : ce qu'il a reçu est gardé juste avant le rechargement.
  await page.evaluate(() =>
    addEventListener("pagehide", () =>
      sessionStorage.setItem(
        "test.before-reload",
        JSON.stringify({ calls: window.backend.calls, notes: window.backend.notes }),
      ),
    ),
  );
  await page.getByRole("button", { name: "Réglages" }).click();
  await languageList(page).selectOption("en");
  // La fenêtre se recharge : les réglages sont fermés, l'interface parle anglais.
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await page.evaluate(() => localStorage.getItem("malorean.language"))).toBe("en");
  expect(await page.evaluate(() => sessionStorage.getItem("fake.interface-language"))).toBe("en");
  // Ce qui était tapé a été enregistré avant que Rust garde le choix, et avant le rechargement.
  const before = JSON.parse(
    (await page.evaluate(() => sessionStorage.getItem("test.before-reload"))) ?? "{}",
  ) as { calls: string[]; notes: Record<string, { content: string }> };
  expect(before.calls.indexOf("save_note")).toBeGreaterThanOrEqual(0);
  expect(before.calls.indexOf("save_note")).toBeLessThan(
    before.calls.indexOf("choose_interface_language"),
  );
  expect(before.notes["courses.md"]?.content).toContain("pain et du lait");
  // Les notes ne changent pas avec la langue.
  await expect(page.locator(".note-item", { hasText: "Courses" })).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(languageList(page).locator("option")).toHaveText(["Automatic", ...LANGUAGE_NAMES]);
  await expect(languageList(page)).toHaveValue("en");
});

test("revenir à Automatique suit la langue du Mac : le navigateur en français donne le français", async ({
  page,
}) => {
  await launch(page);
  await page.getByRole("button", { name: "Réglages" }).click();
  await languageList(page).selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await languageList(page).selectOption("auto");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect(await page.evaluate(() => sessionStorage.getItem("fake.interface-language"))).toBeNull();
});

test.describe("Automatique avec un Mac en anglais", () => {
  test.use({ locale: "en-US" });

  test("l'interface parle anglais sans rien avoir choisi", async ({ page }) => {
    await launch(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  });
});

for (const language of LANGUAGES) {
  test(`choisir ${language.name} recharge la fenêtre dans la langue, les notes ne changent pas`, async ({
    page,
  }) => {
    await launch(page);
    await page.getByRole("button", { name: "Réglages" }).click();
    await languageList(page).selectOption(language.code);
    const settings = page.getByRole("button", { name: language.settings, exact: true });
    await expect(settings).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", language.code);
    expect(await page.evaluate(() => localStorage.getItem("malorean.language"))).toBe(
      language.code,
    );
    expect(await page.evaluate(() => sessionStorage.getItem("fake.interface-language"))).toBe(
      language.code,
    );
    await expect(page.locator(".note-item", { hasText: "Courses" })).toBeVisible();
    await settings.click();
    await expect(languageList(page)).toHaveValue(language.code);
    await expect(languageList(page).locator("option")).toHaveText([
      AUTOMATIC[language.code] ?? "",
      ...LANGUAGE_NAMES,
    ]);
  });

  // Le code exact, puis ses variantes : le Mac peut être réglé sur `it-CH`, `es-MX`, `es-419`, `de-AT`…
  for (const mac of language.macs) {
    test.describe(`Automatique avec un Mac en ${mac}`, () => {
      test.use({ locale: mac });

      test(`l'interface parle ${language.name} sans rien avoir choisi`, async ({ page }) => {
        await launch(page);
        await expect(page.locator("html")).toHaveAttribute("lang", language.code);
        await expect(
          page.getByRole("button", { name: language.settings, exact: true }),
        ).toBeVisible();
      });
    });
  }
}

test.describe("Automatique avec un Mac dans une langue que l'application ne parle pas", () => {
  test.use({ locale: "ja-JP" });

  test("l'interface parle anglais", async ({ page }) => {
    await launch(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test("le choix gardé par Rust prime sur la copie vidée : la fenêtre se recharge dans la bonne langue", async ({
  page,
}) => {
  await page.addInitScript(() => sessionStorage.setItem("fake.interface-language", "en"));
  await launch(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("malorean.language"))).toBe("en");
});
