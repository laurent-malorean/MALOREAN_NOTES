import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForNote } from "./journey";
import { expectNoOverflow } from "./layout-overflow";

// Trois messages dans les six langues, en thème clair et en thème sombre, à la plus petite fenêtre (900 × 600) : le
// refus du journal réglé dans le dossier des fiches d'un CRM, l'avertissement d'un renommage manqué après l'écriture et
// l'index de recherche qui n'a pas pu être ouvert. Chacun est dit dans la langue (texte du catalogue, jamais sa clé),
// en entier : aucun texte coupé ni débordant, le message dans la fenêtre et rien posé dessus. Rust est remplacé par le faux.

const SIZE = { width: 900, height: 600 };
const LOCALES = [
  { code: "fr", mac: "fr-FR" },
  { code: "en", mac: "en-US" },
  { code: "pt-BR", mac: "pt-BR" },
  { code: "it", mac: "it-IT" },
  { code: "es", mac: "es-ES" },
  { code: "de", mac: "de-DE" },
];
const NOTES = { "courses.md": { content: "# Courses\n\npain", modified: 30 } };
const FICHES = "Clients";
const WANTED = "liste-de-courses.md";

const escaped = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

/** Le début d'un texte du catalogue (jusqu'à sa première valeur `{ $… }`), dans la langue `code`. */
function catalogStart(code: string, file: string, key: string): string {
  const text = readFileSync(new URL(`../../locales/${code}/${file}.ftl`, import.meta.url), "utf8");
  const line = text.split("\n").find((l) => l.startsWith(`${key} = `));
  if (line === undefined) throw new Error(`${key} absent de ${code}/${file}.ftl`);
  return (line.slice(key.length + 3).split("{")[0] ?? "").trim();
}

async function launch(page: Page, appearance: string, extra: Record<string, string>) {
  await page.setViewportSize(SIZE);
  await page.addInitScript(
    (value) => localStorage.setItem("malorean.settings", JSON.stringify({ appearance: value })),
    appearance,
  );
  const params = new URLSearchParams({ notes: JSON.stringify(NOTES), remembered: "1", ...extra });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await expect(page.locator("html")).toHaveAttribute("data-appearance", appearance);
}

/** Le message est entier, dans la fenêtre, et c'est lui que le pointeur trouve au milieu de son texte. */
async function expectReadable(page: Page, toast: Locator, where: string) {
  await expect(toast).toBeVisible();
  await expectNoOverflow(page, where);
  const box = await toast.boundingBox();
  if (box === null) throw new Error(`${where} : message sans surface`);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(SIZE.width);
  expect(box.y + box.height).toBeLessThanOrEqual(SIZE.height);
  const covering = await toast.evaluate((card) => {
    const text = card.querySelector(".toast-text") ?? card;
    const rect = text.getBoundingClientRect();
    const points = [0.1, 0.5, 0.9].flatMap((x) =>
      [0.25, 0.75].map((y) => [rect.left + rect.width * x, rect.top + rect.height * y] as const),
    );
    // Un message laisse passer les clics (`pointer-events: none`) : le pointeur le trouve le temps de la mesure.
    const passing = [card, ...card.querySelectorAll("*")] as HTMLElement[];
    for (const element of passing) element.style.pointerEvents = "auto";
    const name = (e: Element | null) =>
      e === null ? "rien" : `${e.tagName}.${String(e.className)}`;
    const hits = points
      .map(([x, y]) => document.elementFromPoint(x, y))
      .filter((hit) => !card.contains(hit))
      .map(name);
    for (const element of passing) element.style.pointerEvents = "";
    return hits;
  });
  expect(covering, `${where} : ce qui recouvre le message`).toEqual([]);
}

for (const { code, mac } of LOCALES) {
  test.describe(code, () => {
    test.use({ locale: mac });
    for (const appearance of ["light", "dark"]) {
      test(`refus du journal dans le dossier des fiches, thème ${appearance}`, async ({ page }) => {
        const refusal = { key: "erreurs-dossier-fiches-reserve", params: { chemin: FICHES } };
        await launch(page, appearance, {
          journal: "1",
          failures: JSON.stringify({ create_daily_note: refusal }),
        });
        const toast = page.locator(".status .toast", { hasText: FICHES });
        await expect(toast).toContainText(escaped(catalogStart(code, "erreurs", refusal.key)));
        await expectReadable(page, toast, `refus du journal (${code}, ${appearance})`);
      });

      test(`avertissement d'un renommage manqué, montré une fois, thème ${appearance}`, async ({
        page,
      }) => {
        await launch(page, appearance, { renamingFails: WANTED });
        await waitForNote(page, "Courses");
        await page.locator(".cm-content").click();
        await page.keyboard.press("Meta+ArrowUp");
        await page.keyboard.press("End");
        await page.keyboard.type(" de la semaine");
        const toast = page.locator(".status .toast", { hasText: WANTED });
        await expect(toast).toContainText(
          escaped(catalogStart(code, "notifications", "notifications-renommage-manque")),
        );
        await expectReadable(page, toast, `renommage manqué (${code}, ${appearance})`);
        await page.keyboard.type(" encore");
        await expect
          .poll(() =>
            page.evaluate(() => window.backend.calls.filter((c) => c === "save_note").length),
          )
          .toBeGreaterThanOrEqual(2);
        await expect(toast).toHaveCount(1);
      });

      test(`index de recherche non ouvert, thème ${appearance}`, async ({ page }) => {
        const failure = { key: "erreurs-index-non-ouvert", params: {} };
        await launch(page, appearance, {
          failures: JSON.stringify({ reopen_last_workspace: failure }),
        });
        const toast = page.locator(".status .toast").first();
        await expect(toast).toContainText(escaped(catalogStart(code, "erreurs", failure.key)));
        await expectReadable(page, toast, `index non ouvert (${code}, ${appearance})`);
      });
    }
  });
}
