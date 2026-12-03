import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../../i18n";
import { askClosing, askTrash, askWorkspaceRemoval } from "./confirmation";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function dialog(): HTMLDialogElement {
  const element = document.createElement("dialog");
  document.body.replaceChildren(element);
  return element;
}

function asked(open: (element: HTMLDialogElement) => unknown): string[] {
  const element = dialog();
  void open(element);
  const texts = [
    element.getAttribute("aria-label") ?? "",
    element.querySelector(".confirmation-question")?.textContent ?? "",
    ...[...element.querySelectorAll("button")].map((button) => button.textContent ?? ""),
  ];
  element.close();
  return texts;
}

describe("les confirmations lisent leurs textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(asked((element) => askTrash(element, "CRM1", 0))).toEqual([
      "Confirmation",
      "Placer « CRM1 » dans la corbeille ?",
      "Annuler",
      "Placer dans la corbeille",
    ]);
    expect(asked((element) => askTrash(element, "CRM1", 1))[1]).toBe(
      "Placer « CRM1 » et sa fiche dans la corbeille ?",
    );
    expect(asked((element) => askTrash(element, "CRM1", 3))[1]).toBe(
      "Placer « CRM1 » et ses 3 fiches dans la corbeille ?",
    );
    expect(asked((element) => askWorkspaceRemoval(element, "Perso"))).toEqual([
      "Confirmation",
      "Retirer « Perso » de la liste des espaces de travail ? Ses notes restent dans leur dossier.",
      "Annuler",
      "Retirer",
    ]);
    expect(asked((element) => askClosing(element, "Salon A"))).toEqual([
      "Confirmation",
      "Clore « Salon A » ? Il passe dans les archives.",
      "Annuler",
      "Clore",
      "Clore et préparer le suivant",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": ["commun-annuler = Cancel", "commun-clore = Close"].join("\n"),
      "/locales/en/notifications.ftl": [
        "notifications-corbeille-question = { $fiches ->",
        "        [0] Move “{ $nom }” to the trash?",
        "       *[other] Move “{ $nom }” and its { $fiches } records to the trash?",
        "    }",
      ].join("\n"),
    });
    setLanguage("en");
    expect(asked((element) => askTrash(element, "CRM1", 3))).toEqual([
      "Confirmation",
      "Move “CRM1” and its 3 records to the trash?",
      "Cancel",
      "Placer dans la corbeille",
    ]);
    expect(asked((element) => askClosing(element, "Salon A"))).toEqual([
      "Confirmation",
      "Clore « Salon A » ? Il passe dans les archives.",
      "Cancel",
      "Close",
      "Clore et préparer le suivant",
    ]);
  });
});
