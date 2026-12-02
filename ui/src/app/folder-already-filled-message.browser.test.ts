// Un CRM ne revient pas de la corbeille dans un dossier qui contient déjà des notes (fiche 0163) : le message de refus
// se lit en entier, dans les six langues, dans une fenêtre de 900×600 (aucun texte tronqué ni hors de la fenêtre).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../theme.css";
import "../style.css";
import { errorMessage } from "../bridge/error-message";
import { setLanguage } from "../i18n";
import { createMessages } from "./messages";

beforeAll(() => page.viewport(900, 600));
afterEach(() => document.body.replaceChildren());
afterAll(() => setLanguage("fr"));

const LANGUAGES = ["fr", "en", "pt-BR", "it", "es", "de"];
const NAME = "Clients de la région Auvergne-Rhône-Alpes";

function shown(key: string, language: string): HTMLElement {
  setLanguage(language);
  const status = document.createElement("div");
  status.className = "status";
  document.body.replaceChildren(status);
  createMessages(status, errorMessage).error({ key, params: { nom: NAME } });
  return status.querySelector<HTMLElement>(".toast-text") as HTMLElement;
}

describe("le message d'un dossier déjà rempli", () => {
  for (const key of ["erreurs-dossier-deja-rempli-crm", "erreurs-dossier-deja-rempli-agenda"]) {
    it.each(LANGUAGES)(`${key} : se lit en entier en %s`, (language) => {
      const text = shown(key, language);
      expect(text.textContent).toContain(NAME);
      expect(text.textContent).toContain(key.endsWith("crm") ? "CRM" : "12");
      expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
      expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight);
      const box = (text.closest(".toast") as HTMLElement).getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(900);
      expect(box.bottom).toBeLessThanOrEqual(600);
    });
  }

  it("dit en français : choisis un autre nom pour le CRM", () => {
    expect(shown("erreurs-dossier-deja-rempli-crm", "fr").textContent).toBe(
      `un dossier « ${NAME} » contient déjà des notes : choisis un autre nom pour le CRM`,
    );
  });
});
