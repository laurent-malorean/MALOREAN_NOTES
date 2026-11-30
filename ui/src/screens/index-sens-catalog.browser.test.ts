import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { indexBarView, indexStatusLines } from "../state/index-status";
import { indexLines, type MeaningState, modelRows } from "../state/meaning";
import { indexSettingsGroup, renderIndexSettings } from "./index-settings";
import { meaningSettingsFrame, renderMeaningSettings } from "./meaning-settings";
import "../theme.css";
import "../style.css";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
  document.body.replaceChildren();
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit : l'index de mots et la recherche par le sens. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": ["commun-reconstruire-l-index = Rebuild the index"].join("\n"),
    "/locales/en/reglages.ftl": [
      "reglages-categorie-index = Index",
      "reglages-index-notes-indexees = { $nombre ->",
      "    [one] { $affiche } note indexed",
      "   *[other] { $affiche } notes indexed",
      "  }",
      "reglages-index-ecrit = { $fait } of { $total }, { $pourcentage }%",
      "reglages-groupe-sens = Search by meaning",
      "reglages-sens-telecharger = Download",
      "reglages-sens-telecharge = downloaded",
      "reglages-sens-taille = { $nombre } MB",
      'reglages-sens-action-nom = { $action } "{ $modele }"',
      "reglages-sens-notes-sans-texte = Notes: { $nombre } ({ $sans } without text)",
    ].join("\n"),
  };
}

const STATE: MeaningState = {
  overview: {
    models: [
      {
        model: "e5-small",
        label: "E5 petit",
        size: 470_000_000,
        downloaded: true,
        downloading: false,
      },
      {
        model: "e5-large",
        label: "E5 grand",
        size: 2_240_000_000,
        downloaded: false,
        downloading: false,
      },
    ],
    chosen: "e5-small",
    notes: 1234,
    notesWithoutText: 3,
    segments: 4000,
    withVector: 1000,
    computing: false,
  } as MeaningState["overview"],
  download: null,
  compute: null,
};

const ACTIONS = {
  choose: () => undefined,
  download: () => undefined,
  cancelDownload: () => undefined,
  remove: () => undefined,
  rebuild: () => undefined,
};

function meaningScreen() {
  const fieldset = meaningSettingsFrame();
  document.body.replaceChildren(fieldset);
  renderMeaningSettings(
    fieldset,
    { rows: modelRows(STATE), lines: indexLines(STATE), percent: 25 },
    ACTIONS,
  );
  return fieldset;
}

describe("l'onglet « Index » lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const fieldset = indexSettingsGroup();
    document.body.replaceChildren(fieldset);
    const overview = { notes: 1234, total: 2000, rebuilt: null };
    renderIndexSettings(
      fieldset,
      indexStatusLines(overview),
      () => undefined,
      indexBarView(overview),
    );
    expect(fieldset.querySelector("legend")?.textContent).toBe("Index");
    expect(fieldset.querySelector(".index-bar-name")?.textContent).toBe("Index des notes");
    expect(fieldset.querySelector(".index-bar-percent")?.textContent).toBe("1 234 sur 2 000, 61 %");
    expect([...fieldset.querySelectorAll("p.setting-help")].map((p) => p.textContent)).toEqual([
      "1 234 notes indexées",
      "Dernière reconstruction : aucune depuis le lancement",
    ]);
    expect(fieldset.querySelector("button")?.textContent).toBe("Reconstruire l'index");
  });

  it("suit la langue de l'interface, accorde le pluriel, et garde le français pour le reste", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const fieldset = indexSettingsGroup();
    document.body.replaceChildren(fieldset);
    const overview = { notes: 1, total: 2, rebuilt: "today" };
    renderIndexSettings(
      fieldset,
      indexStatusLines(overview),
      () => undefined,
      indexBarView(overview),
    );
    expect(fieldset.querySelector("button")?.textContent).toBe("Rebuild the index");
    expect(fieldset.querySelector(".index-bar-percent")?.textContent).toBe("1 of 2, 50%");
    expect(fieldset.querySelector("p.setting-help")?.textContent).toBe("1 note indexed");
    expect(indexStatusLines({ notes: 0, total: 0, rebuilt: null })[0]).toBe("0 notes indexed");
    expect(indexStatusLines(overview)[1]).toBe("Dernière reconstruction : today");
  });
});

describe("la recherche par le sens lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const fieldset = meaningScreen();
    expect(fieldset.querySelector("legend")?.textContent).toBe("Recherche par le sens");
    expect([...fieldset.querySelectorAll(".meaning-status")].map((s) => s.textContent)).toEqual([
      "téléchargé",
      "non téléchargé",
    ]);
    expect([...fieldset.querySelectorAll(".meaning-weight")].map((s) => s.textContent)).toEqual([
      "448 Mo",
      "2 136 Mo",
    ]);
    expect(fieldset.querySelector(".meaning-used")?.textContent).toBe("utilisé");
    expect(fieldset.querySelector("[aria-label='Télécharger « E5 grand »']")).not.toBeNull();
    expect([...fieldset.querySelectorAll(".meaning-index p")].map((p) => p.textContent)).toEqual([
      "Notes : 1 234 (3 sans texte)",
      "Segments : 4 000",
      "Segments calculés : 1 000 sur 4 000",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const fieldset = meaningScreen();
    expect(fieldset.querySelector("legend")?.textContent).toBe("Search by meaning");
    expect(fieldset.querySelector(".meaning-weight")?.textContent).toBe("448 MB");
    expect(fieldset.querySelector(".meaning-status")?.textContent).toBe("downloaded");
    expect(fieldset.querySelector("[aria-label='Download \"E5 grand\"']")?.textContent).toBe(
      "Download",
    );
    expect(fieldset.querySelector(".meaning-index p")?.textContent).toBe(
      "Notes: 1,234 (3 without text)",
    );
    // Pas encore traduit : le français prend le relais.
    expect(fieldset.querySelector(".meaning-used")?.textContent).toBe("utilisé");
  });
});
