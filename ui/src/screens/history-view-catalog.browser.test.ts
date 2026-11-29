import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { showHistory } from "./history-view";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function open(versions: { id: string; label: string }[]): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  showHistory(dialog, {
    title: "Voyage",
    versions,
    compare: () => Promise.resolve([]),
    restore: () => undefined,
    error: () => undefined,
  });
  return dialog;
}

describe("l'historique lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const dialog = open([{ id: "v1", label: "18 novembre 2026 à 14:30" }]);
    expect(dialog.getAttribute("aria-label")).toBe("Historique");
    expect(dialog.querySelector("h2")?.textContent).toBe("Historique de « Voyage »");
    expect(dialog.querySelector("ul")?.getAttribute("aria-label")).toBe("Versions");
    expect(dialog.querySelector(".history-legend")?.textContent).toBe(
      "Seulement dans cette version · Seulement dans la note actuelle",
    );
    const buttons = [...dialog.querySelectorAll(".confirmation-buttons button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Fermer", "Restaurer"]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": "commun-restaurer = Restore",
      "/locales/en/historique.ftl": [
        "historique-titre = History of “{ $titre }”",
        "historique-aucune-version = No version yet.",
      ].join("\n"),
    });
    setLanguage("en");
    const dialog = open([]);
    expect(dialog.querySelector("h2")?.textContent).toBe("History of “Voyage”");
    expect(dialog.querySelector(".history-empty")?.textContent).toBe("No version yet.");
    const buttons = [...dialog.querySelectorAll(".confirmation-buttons button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Fermer", "Restore"]);
  });
});
