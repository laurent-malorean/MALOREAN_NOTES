import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { renderTrash } from "./trash-view";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ACTIONS = {
  restoreNote: () => undefined,
  restoreFolder: () => undefined,
  empty: () => undefined,
};

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function show(notes: boolean): HTMLElement {
  const container = document.createElement("nav");
  document.body.replaceChildren(container);
  const trash = { folders: [], notes: notes ? [{ path: "a.md", title: "A" }] : [] };
  renderTrash(container, "Notes", trash, ACTIONS);
  return container;
}

describe("la corbeille lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(show(false).textContent).toBe("La corbeille est vide");
    const container = show(true);
    const buttons = [...container.querySelectorAll("button")].map((b) => b.textContent);
    expect(buttons).toEqual(["Vider la corbeille", "Restaurer"]);
    container.querySelector<HTMLButtonElement>(".trash-header button")?.click();
    expect(container.querySelector(".trash-confirm")?.textContent).toBe(
      "Supprimer définitivement tout ce que contient la corbeille ?Vider définitivementAnnuler",
    );
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/corbeille.ftl":
        "corbeille-vide = The trash is empty\ncorbeille-vider = Empty the trash",
    });
    setLanguage("en");
    expect(show(false).textContent).toBe("The trash is empty");
    const buttons = [...show(true).querySelectorAll("button")].map((b) => b.textContent);
    expect(buttons).toEqual(["Empty the trash", "Restaurer"]);
  });
});
