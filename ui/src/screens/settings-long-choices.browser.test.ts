// Liste « Après avoir lu une page web… » des Réglages (fiche 0164, cas tranchés, seconde série) : aucun choix coupé à
// 900×600, 1100×700 et 1500×900, dans les six langues ; la liste prend la largeur de son plus long choix ou passe sous
// son libellé, sans le recouvrir ni sortir de la page.
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { setLanguage, supportedLanguages, t } from "../i18n";
import { DEFAULT_SETTINGS } from "../state/settings";
import { openSettings } from "./settings-view";
import "../theme.css";
import "../style.css";

afterEach(() => {
  setLanguage("fr");
  document.body.replaceChildren();
});

const SIZES = [
  [900, 600],
  [1100, 700],
  [1500, 900],
] as const;

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

/** Les Réglages ouverts sur la catégorie « Claude » ; la liste du réglage. */
function openClaudeCategory(): HTMLSelectElement {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  openSettings(dialog, DEFAULT_SETTINGS, () => undefined, [], memoryStorage());
  const tab = [...dialog.querySelectorAll<HTMLButtonElement>("[role=tab]")].find(
    (button) => button.textContent === t("reglages-categorie-claude"),
  );
  tab?.click();
  return dialog.querySelector("select[name=claudeChangesAfterWeb]") as HTMLSelectElement;
}

/** La largeur que la liste prend quand rien ne la borne : celle de son plus long choix. */
function naturalWidth(select: HTMLSelectElement): number {
  const free = select.cloneNode(true) as HTMLSelectElement;
  free.removeAttribute("name");
  free.style.cssText =
    "position: absolute; visibility: hidden; width: max-content; max-width: none;";
  select.after(free);
  const width = free.getBoundingClientRect().width;
  free.remove();
  return width;
}

const overlap = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe("liste « Après avoir lu une page web… » des Réglages", () => {
  for (const language of supportedLanguages())
    for (const [width, height] of SIZES)
      it(`${language}, ${width}×${height} : aucun choix coupé, libellé non recouvert, liste dans la page`, async () => {
        await page.viewport(width, height);
        setLanguage(language);
        const select = openClaudeCategory();
        expect(select.options).toHaveLength(2);
        const shown = select.getBoundingClientRect();
        expect(shown.width).toBeGreaterThanOrEqual(naturalWidth(select) - 0.5);
        const row = select.closest(".setting-row") as HTMLElement;
        const label = row.querySelector("label, .setting-label") as HTMLElement;
        expect(label.textContent).toBe(t("reglages-claude-modifications-etiquette"));
        expect(overlap(label.getBoundingClientRect(), shown)).toBe(false);
        const page_ = (select.closest(".settings-panels") as HTMLElement).getBoundingClientRect();
        expect(shown.left).toBeGreaterThanOrEqual(page_.left);
        expect(shown.right).toBeLessThanOrEqual(page_.right);
      });
});
