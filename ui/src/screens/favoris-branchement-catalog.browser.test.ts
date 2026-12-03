import { afterEach, describe, expect, it } from "vitest";
import "../theme.css";
import "../style.css";
import { setLanguage, useCatalog } from "../i18n";
import { connectionSettingsGroup, renderConnectionSettings } from "./connection-settings";
import { createFavoriteStar, favoriteStarButton } from "./favorite-star";
import { favoritesGroup } from "./favorites-setting";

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

/** Le vrai catalogue français, plus un anglais réduit : les favoris, l'étoile et le branchement d'une IA. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": ["commun-copier = Copy", "commun-favoris = Favorites"].join("\n"),
    "/locales/en/reglages.ftl": [
      "reglages-categorie-branchement = Connect an AI",
      "reglages-favoris-aucune = None",
      "reglages-favoris-choisir = Choose a note",
      "reglages-etoile-ajouter = Add to favorites",
      "reglages-branchement-creer = Create a connection key",
      "reglages-branchement-cle-creee = Connection key created on { $date }.",
      "reglages-branchement-copie = ✓ Copied",
      "reglages-branchement-copier-nom = Copy: { $titre }",
      "reglages-branchement-copie-nom = Copied: { $titre }",
      "reglages-branchement-cle = Connection key",
      "reglages-branchement-web = An AI connected from outside reads the web with its own tools.",
      "reglages-branchement-coller-codex = Paste this block at the end of the file { $fichier }.",
    ].join("\n"),
  };
}

const ACTIONS = { create: () => undefined, revoke: () => undefined, allow: () => undefined };

function connection(info: Parameters<typeof renderConnectionSettings>[1]) {
  const frame = connectionSettingsGroup();
  document.body.replaceChildren(frame);
  renderConnectionSettings(frame, info, [], { ...ACTIONS, copy: () => Promise.resolve(true) });
  return frame;
}

const KEY = {
  key: { secret: "abc", createdOn: "25 novembre 2026", claudeConfig: "{}", codexConfig: "[x]" },
};

describe("l'onglet « Favoris » lit ses textes dans le catalogue", () => {
  const mount = () => {
    const group = favoritesGroup({
      folders: [],
      choose: () => undefined,
      create: () => undefined,
      stop: () => undefined,
    });
    document.body.replaceChildren(group.element);
    group.show(null);
    return group.element;
  };

  it("affiche le français du catalogue, mot pour mot", () => {
    const element = mount();
    expect(element.querySelector("legend")?.textContent).toBe("Favoris");
    expect(element.querySelector("output")?.textContent).toBe("Aucune");
    expect(
      [...element.querySelectorAll(".favorites-actions button")].map((b) => b.textContent),
    ).toEqual([
      "Choisir une note",
      "Créer la note des favoris",
      "Ne plus utiliser de note des favoris",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const element = mount();
    expect(element.querySelector("legend")?.textContent).toBe("Favorites");
    expect(element.querySelector("output")?.textContent).toBe("None");
    expect(element.querySelector(".favorites-actions button")?.textContent).toBe("Choose a note");
    expect(element.querySelectorAll(".favorites-actions button")[1]?.textContent).toBe(
      "Créer la note des favoris",
    );
  });

  it("donne à l'étoile son nom et sa bulle dans la langue", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const button = favoriteStarButton();
    createFavoriteStar(button, () => undefined).show("empty");
    expect(button.title).toBe("Add to favorites");
    expect(button.getAttribute("aria-label")).toBe("Étoile");
  });
});

describe("l'onglet « Brancher une IA » lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const frame = connection(KEY);
    expect(frame.querySelector("legend")?.textContent).toBe("Brancher une IA");
    expect(frame.querySelector(".connection-copyable button")?.textContent).toBe("Copier");
    expect(frame.querySelector(".connection-copyable button")?.getAttribute("aria-label")).toBe(
      "Copier : Clé de branchement",
    );
    expect(frame.textContent).toContain("Clé de branchement créée le 25 novembre 2026.");
    expect(frame.textContent).toContain(
      "Collez ce bloc tel quel à la fin du fichier ~/.codex/config.toml.",
    );
  });

  it("suit la langue de l'interface, le nom du fichier restant en style code", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const frame = connection(KEY);
    expect(frame.querySelector("legend")?.textContent).toBe("Connect an AI");
    expect(frame.textContent).toContain("Connection key created on 25 novembre 2026.");
    const copy = frame.querySelector(".connection-copyable button");
    expect(copy?.textContent).toBe("Copy");
    expect(copy?.getAttribute("aria-label")).toBe("Copy: Connection key");
    const where = [...frame.querySelectorAll(".connection-where")].at(-1);
    expect(where?.textContent).toBe(
      "Paste this block at the end of the file ~/.codex/config.toml.",
    );
    expect(where?.querySelector("code")?.textContent).toBe("~/.codex/config.toml");
    // Pas encore traduit : le français prend le relais.
    expect(frame.textContent).toContain("Révoquer la clé");
  });

  it("dit dans la langue que l'IA extérieure lit le web sans retenue, en français tant que ce n'est pas traduit", () => {
    expect(
      connection({ key: null }).querySelector(".connection-web-notice")?.textContent,
    ).toContain("lit le web avec ses propres outils");
    useCatalog(translatedCatalog());
    setLanguage("en");
    expect(connection({ key: null }).querySelector(".connection-web-notice")?.textContent).toBe(
      "An AI connected from outside reads the web with its own tools.",
    );
  });

  it("propose de créer une clé dans la langue quand il n'y en a pas", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const frame = connection({ key: null });
    expect(frame.querySelector("button")?.textContent).toBe("Create a connection key");
  });
});
