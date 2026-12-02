import { describe, expect, it } from "vitest";
import type { LinkingNoteItem } from "../bridge";
import { placeLabel } from "../state/content-type";
import { renderBacklinks } from "./backlinks-view";

const note = (path: string, title: string, folder = ""): LinkingNoteItem => ({
  path,
  title,
  folder,
});

function render(notes: readonly LinkingNoteItem[]) {
  const container = document.createElement("nav");
  const opened: string[] = [];
  renderBacklinks(container, notes, (path) => opened.push(path));
  return { container, opened };
}

describe("liens entrants", () => {
  it("sont cachés quand aucune note ne pointe vers la note ouverte", () => {
    const { container } = render([note("a.md", "A")]);
    renderBacklinks(container, [], () => {});
    expect(container.hidden).toBe(true);
    expect(container.childElementCount).toBe(0);
  });

  it("listent les notes qui pointent ici, avec leur dossier", () => {
    const { container } = render([
      note("Travail/lundi.md", "Lundi", "Travail"),
      note("b.md", "Mardi"),
    ]);
    expect(container.hidden).toBe(false);
    expect(container.querySelector(".backlinks-title")?.textContent).toBe("Liens entrants");
    const items = [...container.querySelectorAll("button.backlink")].map((b) => [
      b.querySelector(".backlink-title")?.textContent,
      b.querySelector(".backlink-folder")?.textContent ?? null,
    ]);
    expect(items).toEqual([
      ["Lundi", "Travail"],
      ["Mardi", null],
    ]);
  });

  it("montrent « Type · titre » pour une fiche du CRM ou un contenu typé, comme les résultats de recherche", () => {
    const { container } = render([
      { ...note("clients/actions/devis.md", "Devis", "clients/actions"), contentType: "crmAction" },
      { ...note("clients/personnes/jean.md", "Jean"), contentType: "crmPerson" },
      { ...note("clients/entreprises/acme.md", "Acme"), contentType: "crmCompany" },
      { ...note("clients/projets/refonte.md", "Refonte"), contentType: "crmProject" },
      { ...note("clients.md", "Clients"), contentType: "crm" },
      { ...note("simple.md", "Simple"), contentType: "note" },
    ]);
    const titles = [...container.querySelectorAll(".backlink-title")].map((e) => e.textContent);
    expect(titles).toEqual([
      "Action · Devis",
      "Personne · Jean",
      "Entreprise · Acme",
      "Projet · Refonte",
      "CRM · Clients",
      "Simple",
    ]);
    expect(container.querySelector(".backlink-folder")?.textContent).toBe("clients/actions");
  });

  it("le libellé « Type · titre » est celui des résultats de recherche (une seule fonction)", () => {
    const { container } = render([{ ...note("a.md", "Devis"), contentType: "crmAction" }]);
    expect(container.querySelector(".backlink-title")?.textContent).toBe(
      placeLabel("crmAction", "Devis"),
    );
  });

  it("ouvrent la note cliquée", () => {
    const { container, opened } = render([note("a.md", "A"), note("b.md", "B")]);
    container.querySelectorAll<HTMLButtonElement>("button.backlink")[1]?.click();
    expect(opened).toEqual(["b.md"]);
  });

  it("remplacent la liste précédente", () => {
    const { container } = render([note("a.md", "A"), note("b.md", "B")]);
    renderBacklinks(container, [note("c.md", "C")], () => {});
    expect(container.querySelectorAll("button.backlink")).toHaveLength(1);
  });
});
