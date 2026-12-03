import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { createCountryField } from "./agenda-12-country";
import { dateField } from "../components/assembled/date-picker";
import "../theme.css";
import "../style.css";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit : le calendrier et le champ du pays. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/agenda.ftl": [
      "agenda-calendrier-ouvrir = Open the calendar",
      "agenda-calendrier-format = DD/MM/YYYY",
      "agenda-pays = Country",
      "agenda-pays-aucun = No country",
    ].join("\n"),
  };
}

const COUNTRIES = { load: async () => [], change: () => undefined, error: () => undefined };

function showDateField() {
  return dateField({
    value: "",
    label: "Date",
    today: "2026-11-25",
    clearable: true,
    change: () => undefined,
  });
}

describe("l'agenda et le sélecteur de date lisent leurs textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const date = showDateField();
    expect(date.input.placeholder).toBe("JJ/MM/AAAA");
    expect(date.element.querySelector(".date-open")?.getAttribute("aria-label")).toBe(
      "Ouvrir le calendrier",
    );
    const country = createCountryField(COUNTRIES);
    expect(country.input.placeholder).toBe("Aucun pays");
    expect(country.input.getAttribute("aria-label")).toBe("Pays");
    expect(country.element.querySelector(".agenda-country-clear")?.getAttribute("title")).toBe(
      "Retirer le pays",
    );
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const date = showDateField();
    expect(date.input.placeholder).toBe("DD/MM/YYYY");
    expect(date.element.querySelector(".date-open")?.getAttribute("aria-label")).toBe(
      "Open the calendar",
    );
    const country = createCountryField(COUNTRIES);
    expect(country.input.placeholder).toBe("No country");
    expect(country.input.getAttribute("aria-label")).toBe("Country");
    // Pas encore traduit : le français prend le relais.
    expect(country.element.querySelector(".agenda-country-clear")?.getAttribute("title")).toBe(
      "Retirer le pays",
    );
  });
});
