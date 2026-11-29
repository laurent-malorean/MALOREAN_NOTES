import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { entriesOf, entriesShown } from "../../test-support/notebook-entries";
import { setLanguage, useCatalog } from "../i18n";
import { createEditor } from "./editor";
import "../theme.css";
import "../style.css";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n\n- 18:30 - un\n";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

async function notebook(): Promise<HTMLElement> {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, {
    entriesOf,
    addEntry: async () => true,
    copyReference: () => undefined,
    today: () => new Date(2026, 10, 23),
  });
  editor.show(NOTEBOOK);
  expect(EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement)).not.toBeNull();
  await entriesShown();
  await expect.poll(() => parent.querySelector(".entry-number")).not.toBeNull();
  return parent;
}

const texts = (parent: HTMLElement) => [
  parent.querySelector(".notebook-entry-message")?.textContent,
  parent.querySelector(".notebook-entry-text")?.getAttribute("aria-label"),
  parent.querySelector(".notebook-entry-footer span")?.textContent,
  parent.querySelector(".notebook-entry-footer button")?.textContent,
  parent.querySelector(".entry-number")?.getAttribute("aria-label"),
];

describe("le cahier de recherche lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", async () => {
    expect(texts(await notebook())).toEqual([
      "Nouvelle entrée — elle sera datée au moment de l'ajout et rangée sous « Lundi 23 novembre »",
      "Nouvelle entrée",
      "Le reste du cahier est en lecture seule.",
      "Ajouter l'entrée",
      "Copier la référence de l'entrée 0001",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", async () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/cahier-de-recherche.ftl": [
        "cahier-de-recherche-ajouter = Add the entry",
        "cahier-de-recherche-copier-reference = Copy the reference of entry { $numero }",
        "cahier-de-recherche-entree-message = New entry, filed under “{ $jour }”",
      ].join("\n"),
    });
    setLanguage("en");
    expect(texts(await notebook())).toEqual([
      "New entry, filed under “Monday, November 23”",
      "Nouvelle entrée",
      "Le reste du cahier est en lecture seule.",
      "Add the entry",
      "Copy the reference of entry 0001",
    ]);
  });
});
