import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { countText, tallyBadges } from "../state/crm-lists";
import { lateText } from "../state/crm-card";
import { weekTitle } from "../state/crm-days";
import { createFiltersBar } from "./crm-filters";
import { removeChecklistQuestion } from "../state/crm-action-window";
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

/** Le vrai catalogue français, plus un anglais réduit : le filtre, les comptes et les questions. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/crm.ftl": [
      "crm-filtre-rechercher-action = Search an action",
      "crm-filtre-par-personne = Filter by person",
      "crm-filtre-toutes-les-personnes = All people",
      "crm-semaine-titre = Week of { $debut } to { $fin }",
      "crm-en-retard = { $nombre } late",
      "crm-compte-personnes = { $nombre ->",
      "    [one] { $nombre } person",
      "   *[other] { $nombre } people",
      "  }",
      "crm-carte-en-retard-de = { $jours ->",
      "    [1] Late by { $jours } day",
      "   *[other] Late by { $jours } days",
      "  }",
    ].join("\n"),
  };
}

const NOBODY_IN_CRM = {
  people: [],
  companies: [],
  projects: [],
  tags: [],
} as never;

describe("le CRM lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const bar = createFiltersBar({} as never);
    bar.update(NOBODY_IN_CRM, { search: "", person: null, company: null, projects: [], tags: [] });
    expect(bar.element.querySelector("input")?.placeholder).toBe("Rechercher une action");
    expect(bar.element.querySelector("select")?.getAttribute("aria-label")).toBe(
      "Filtrer par personne",
    );
    expect(bar.element.querySelector("option")?.textContent).toBe("Toutes les personnes");
    expect(countText(2, "personne")).toBe("2 personnes");
    expect(lateText(1)).toBe("En retard de 1 jour");
    expect(weekTitle("2026-11-23", "2026-11-29", "2026-11-25")).toBe(
      "Semaine du 23 nov. au 29 nov.",
    );
    expect(removeChecklistQuestion({ name: "N", done: 0, items: [] })).toBe(
      "Supprimer la checklist « N » ?",
    );
  });

  it("suit la langue de l'interface, pluriels compris, et garde le français pour le reste", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const bar = createFiltersBar({} as never);
    bar.update(NOBODY_IN_CRM, { search: "", person: null, company: null, projects: [], tags: [] });
    expect(bar.element.querySelector("input")?.placeholder).toBe("Search an action");
    expect(bar.element.querySelector("option")?.textContent).toBe("All people");
    expect(countText(1, "personne")).toBe("1 person");
    expect(countText(3, "personne")).toBe("3 people");
    expect(lateText(1)).toBe("Late by 1 day");
    expect(lateText(2)).toBe("Late by 2 days");
    expect(tallyBadges({ open: 1, late: 2, today: 0 }).late).toBe("2 late");
    // Les dates suivent la langue (Intl), le reste du texte vient du catalogue.
    expect(weekTitle("2026-11-23", "2026-11-29", "2026-11-25")).toBe("Week of Nov 23 to Nov 29");
    // Pas encore traduit : le français prend le relais.
    expect(countText(2, "ouverte")).toBe("2 ouvertes");
  });
});
