import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { LINK_KINDS } from "../state/link-choice";
import { renderBacklinks } from "./backlinks-view";
import { linkEntry } from "./link-entry";
import { renderRelatedNotes } from "./related-view";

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
  const related = document.createElement("div");
  renderRelatedNotes(related, [], () => undefined);
  const backlinks = document.createElement("div");
  renderBacklinks(backlinks, [{ path: "a.md", title: "A", folder: "" }], () => undefined);
  const root = linkEntry({
    title: "Plan",
    folder: "",
    link: "/Plan.canvas",
    contentType: "canvas",
  } as unknown as Parameters<typeof linkEntry>[0]);
  return [
    related.querySelector("h2")?.textContent ?? "",
    related.querySelector(".related-none")?.textContent ?? "",
    backlinks.querySelector("h2")?.textContent ?? "",
    root.detail ?? "",
    ...LINK_KINDS.map((kind) => kind.label),
  ];
}

describe("les liens lisent leurs textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(shown()).toEqual([
      "Notes proches",
      "Aucune note proche (le sens n'est pas encore calculé)",
      "Liens entrants",
      "Racine",
      "Une note ou un contenu",
      "Une page web",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": [
        "commun-notes-proches = Related notes",
        "commun-racine = Root",
      ].join("\n"),
      "/locales/en/liens.ftl": ["liens-type-web = A web page"].join("\n"),
    });
    setLanguage("en");
    expect(shown()).toEqual([
      "Related notes",
      "Aucune note proche (le sens n'est pas encore calculé)",
      "Liens entrants",
      "Root",
      "Une note ou un contenu",
      "A web page",
    ]);
  });
});
