import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { folderChoiceLine } from "./folder-choice";
import { startFolderCreation } from "./folders-list";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function shown(): string[] {
  const line = folderChoiceLine({
    id: "setting-x",
    name: "x",
    label: "Dossier",
    help: "Aide",
    folders: ["Perso"],
    current: null,
    creation: true,
    choose: () => undefined,
  });
  const container = document.createElement("div");
  startFolderCreation(container, "", () => undefined);
  return [
    ...[...line.querySelectorAll("option")].map((option) => option.textContent ?? ""),
    line.querySelector("input")?.placeholder ?? "",
    line.querySelector("input")?.getAttribute("aria-label") ?? "",
    ...[...line.querySelectorAll(".folder-new button")].map((button) => button.textContent ?? ""),
    line.querySelector(".setting-error")?.textContent ?? "",
    container.querySelector("input")?.placeholder ?? "",
  ];
}

describe("le choix de dossier lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(shown().slice(-7)).toEqual([
      "Nouveau dossier…",
      "Nom ou chemin (Perso/Carnet)",
      "Nom du nouveau dossier",
      "Créer",
      "Annuler",
      "Ce nom ne convient pas : chaque dossier du chemin a un nom, ni caché (point au début), ni « .assets », ni « node_modules ».",
      "Nom du dossier",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": "commun-creer = Create",
      "/locales/en/espaces.ftl": [
        "espaces-dossier-nouveau = New folder…",
        "espaces-dossier-nom = Folder name",
      ].join("\n"),
    });
    setLanguage("en");
    expect(shown().slice(-7)).toEqual([
      "New folder…",
      "Nom ou chemin (Perso/Carnet)",
      "Nom du nouveau dossier",
      "Create",
      "Annuler",
      "Ce nom ne convient pas : chaque dossier du chemin a un nom, ni caché (point au début), ni « .assets », ni « node_modules ».",
      "Folder name",
    ]);
  });
});
