import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { nodeMenu } from "./mind-map-menu";
import { confirmDeletion } from "./mind-map-paint";

const HOST = {
  color: () => undefined,
  add: () => undefined,
  edit: () => undefined,
  remove: () => undefined,
};

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit à quelques textes de la carte mentale. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": "commun-supprimer = Delete",
    "/locales/en/carte-mentale.ftl": [
      "carte-mentale-ajouter-enfant = Add a child",
      "carte-mentale-suppression-question =",
      "    { $nombre ->",
      "        [1] Delete this node and its descendant?",
      "       *[other] Delete this node and its { $nombre } descendants?",
      "    }",
    ].join("\n"),
  };
}

const labels = () => nodeMenu(HOST, [0], null).map((entry) => entry.label);
const question = (count: number) => {
  const host = document.createElement("div");
  void confirmDeletion(host, count);
  return host.querySelector("p")?.textContent;
};

describe("la carte mentale lit ses textes dans le catalogue", () => {
  it("montre le français du catalogue, mot pour mot", () => {
    expect(labels().slice(-5)).toEqual([
      "Sans couleur",
      "Ajouter un enfant",
      "Ajouter un frère",
      "Modifier",
      "Supprimer",
    ]);
    expect(question(1)).toBe("Supprimer ce nœud et son descendant ?");
    expect(question(3)).toBe("Supprimer ce nœud et ses 3 descendants ?");
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    expect(labels().slice(-5)).toEqual([
      "Sans couleur",
      "Add a child",
      "Ajouter un frère",
      "Modifier",
      "Delete",
    ]);
    expect(question(1)).toBe("Delete this node and its descendant?");
    expect(question(3)).toBe("Delete this node and its 3 descendants?");
  });
});
