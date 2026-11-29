import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { createNewContents } from "./new-contents";

const dialog = document.createElement("dialog");
document.body.append(dialog);

const contents = createNewContents({
  backend: {},
  screen: { get: () => ({ kind: "workspace", folder: "Idees" }) },
  columns: {},
  workspace: {},
  dialog,
} as never);

afterEach(() => {
  dialog.close();
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit aux demandes de nom. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": "commun-creer = Create",
    "/locales/en/menus.ftl": [
      "menus-carte-mentale-nom = Name of the new mind map",
      "menus-crm-nom = Name of the new CRM",
      "menus-agenda-12-titre = Title of the new agenda 12",
      "menus-canvas-nom = Name of the new canvas",
    ].join("\n"),
  };
}

const ASKS = [
  [
    "la carte mentale",
    () => contents.createMindMap(),
    "Nom de la nouvelle carte mentale",
    "Name of the new mind map",
  ],
  ["le CRM", () => contents.createCrm(), "Nom du nouveau CRM", "Name of the new CRM"],
  [
    "l'agenda 12",
    () => contents.createAgenda12(),
    "Titre du nouvel agenda 12",
    "Title of the new agenda 12",
  ],
  ["le canvas", () => contents.createCanvas(), "Nom du nouveau canvas", "Name of the new canvas"],
] as const;

const question = () => dialog.querySelector(".confirmation-question")?.textContent ?? "";
const confirm = () => dialog.querySelector("button.primary")?.textContent;

describe("les demandes d'un nom à la création lisent le catalogue", () => {
  for (const [what, ask, french, english] of ASKS) {
    it(`demande le nom de ${what} en français, puis suit la langue de l'interface`, () => {
      void ask();
      expect(question()).toContain(french);
      expect(confirm()).toBe("Créer");
      dialog.close();
      useCatalog(translatedCatalog());
      setLanguage("en");
      void ask();
      expect(question()).toContain(english);
      expect(confirm()).toBe("Create");
    });
  }
});
