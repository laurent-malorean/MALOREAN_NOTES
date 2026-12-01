import type { CrmItem } from "../bridge";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sample } from "../../test-support/crm-fixture";
import { listsSample, moreBackend } from "../../test-support/crm-lists-fixture";
import { fakeBackend } from "../../test-support/pane-fixture";
import { createPane } from "./note-pane";
import { createSharedNotes } from "./shared-notes";
import { crmFolder } from "./crm-pane";
import "../theme.css";
import "../style.css";

const CRM_NOTE = "---\ntype: crm\n---\n# Clients\n";
const PERSON_NOTE = "---\ntype: crm-personne\n---\n# Jean Dupont\n";

afterEach(() => localStorage.clear());

function mount(withCrm = true, failing = false, make: () => CrmItem = sample) {
  const element = document.createElement("section");
  element.className = "column";
  element.style.cssText = "width:1400px;height:600px;display:flex;flex-direction:column";
  const backlinks = document.createElement("nav");
  const related = document.createElement("nav");
  const format = document.createElement("div");
  format.hidden = true;
  const star = document.createElement("button");
  element.append(star, backlinks, related);
  document.body.replaceChildren(element);
  const fake = fakeBackend({
    ...{ "Clients/prospects.md": CRM_NOTE, "autre.md": "# Autre\n\ntexte" },
    "Clients/prospects/personnes/jean-dupont.md": PERSON_NOTE,
  });
  const reads: string[] = [];
  const errors: unknown[] = [];
  const opened: string[] = [];
  const links: string[] = [];
  const tagReads: string[] = [];
  const ignore = () => {};
  const shared = createSharedNotes({
    backend: fake.backend,
    events: { saved: ignore, titled: ignore, deleted: ignore, error: ignore },
  });
  const crm = {
    backend: {
      readCrm: async (path: string) => {
        reads.push(path);
        if (failing) throw new Error("CRM illisible");
        return make();
      },
      createCrmAction: async () => "a",
      moveCrmAction: async () => null,
      changeCrmAction: async () => null,
      deleteCrmAction: async () => null,
      changeCrmStages: async () => [],
      copyPlainText: async () => null,
      openWebAddress: async () => null,
      ...moreBackend(async () => {}),
    },
    confirm: async () => true,
    chooseNote: async () => null,
  };
  const pane = createPane(
    { element, format, star, backlinks, related },
    {
      backend: fake.backend,
      favorites: { state: async () => "empty", toggle: async () => {} },
      shared,
      events: {
        ...{ openNote: (p) => opened.push(p), error: (e) => errors.push(e) },
        openLink: (title) => links.push(title),
      },
      resolveImage: (src) => src,
      ...(withCrm ? { crm } : {}),
      tags: {
        read: async (path) => (tagReads.push(path), []),
        change: async (_path, tags) => [...tags],
        suggestions: async () => [],
        changed: () => {},
      },
    },
  );
  return { pane, element, format, star, reads, errors, opened, links, tagReads };
}

const shown = (element: HTMLElement) => element.classList.contains("crm-shown");
const cards = (element: HTMLElement) => element.querySelectorAll(".crm-card").length;

describe("colonne : un CRM", () => {
  it("montre ses onglets à la place de l'éditeur, puis l'éditeur pour une note ordinaire", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    expect(shown(m.element)).toBe(true);
    expect(m.format.hidden).toBe(true);
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    expect(m.reads).toEqual(["Clients/prospects.md"]);
    expect(getComputedStyle(m.element.querySelector(".cm-editor") as HTMLElement).display).toBe(
      "none",
    );
    await m.pane.load("autre.md");
    expect(shown(m.element)).toBe(false);
    expect(m.format.hidden).toBe(false);
    expect(m.element.querySelector(".crm")).toBeNull();
    await m.pane.load(null);
    expect(shown(m.element)).toBe(false);
    expect(m.format.hidden).toBe(true);
  });

  it("s'ouvre sur le Kanban, et rouvre l'onglet gardé sur ce Mac pour ce CRM", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    expect(m.element.querySelector(".crm-tab[aria-selected='true']")?.textContent).toBe("Kanban");
    (m.element.querySelector(".crm-tab[data-tab='week']") as HTMLElement).click();
    expect(localStorage.getItem("crm-tab:Clients/prospects.md")).toBe("week");
    m.pane.destroy();
    const again = mount();
    await again.pane.load("Clients/prospects.md");
    await vi.waitFor(() =>
      expect(again.element.querySelector(".crm-tab[aria-selected='true']")?.textContent).toBe(
        "Ma semaine",
      ),
    );
  });

  it("suit un changement venu du disque, sur la note ou sur l'une de ses fiches", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(m.reads).toHaveLength(1));
    await m.pane.followDisk();
    expect(m.reads).toHaveLength(2);
    await m.pane.followCrm(["Clients/prospects/actions/2026-11-25-devis.md"]);
    expect(m.reads).toHaveLength(3);
  });

  it("ne relit pas le CRM pour une note qui n'est pas l'une de ses fiches", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(m.reads).toHaveLength(1));
    await m.pane.followCrm([
      "Clients/prospects-2/actions/a.md",
      "autre.md",
      "Clients/prospects.md",
    ]);
    expect(m.reads).toHaveLength(1);
  });

  it("ne fait rien pour un changement quand aucun CRM n'est montré", async () => {
    const m = mount();
    await m.pane.load("autre.md");
    await m.pane.followCrm(["Clients/prospects/actions/a.md"]);
    expect(m.reads).toEqual([]);
    const without = mount(false);
    await without.pane.load("Clients/prospects.md");
    await without.pane.followCrm(["x"]);
    expect(shown(without.element)).toBe(false);
  });

  it("détruire la colonne retire le CRM", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    m.pane.destroy();
    expect(m.element.querySelector(".crm")).toBeNull();
  });

  it("sans CRM branché, la note reste du texte", async () => {
    const m = mount(false);
    await m.pane.load("Clients/prospects.md");
    expect(shown(m.element)).toBe(false);
  });

  it("une erreur de lecture du CRM est annoncée", async () => {
    const m = mount(true, true);
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(m.errors).toHaveLength(1));
  });

  it("l'onglet gardé est celui de ce CRM, pas d'un autre", async () => {
    localStorage.setItem("crm-tab:autre/chemin.md", "week");
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    expect(m.element.querySelector(".crm-tab[aria-selected='true']")?.textContent).toBe("Kanban");
  });
});

describe("colonne : les listes d'un CRM", () => {
  const tab = (element: HTMLElement, id: string) =>
    element.querySelector<HTMLElement>(`.crm-tab[data-tab='${id}']`);

  it("garde sur ce Mac ce qui est déplié, pour ce CRM, et le retrouve", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    tab(m.element, "people")?.click();
    (m.element.querySelector(".crm-unfold") as HTMLElement).click();
    expect(localStorage.getItem("crm-unfolded:Clients/prospects.md")).toBe(
      '["people:jean-dupont"]',
    );
    expect(localStorage.getItem("crm-unfolded:autre.md")).toBeNull();
    m.pane.destroy();
    const again = mount();
    await again.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(again.element.querySelector(".crm-people")).not.toBeNull());
    expect(again.element.querySelectorAll(".crm-sub")).toHaveLength(1);
  });

  it("montre une action dans sa fenêtre, au Kanban, et un projet déplié, quand la recherche le demande", async () => {
    const m = mount(true, false, listsSample);
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    m.pane.revealCrmCard({ crm: "Clients/prospects.md", kind: "action", name: "devis" });
    expect(document.querySelector(".crm-aw")).not.toBeNull();
    m.pane.revealCrmCard({ crm: "Clients/prospects.md", kind: "project", name: "refonte" });
    expect(m.element.querySelector(".crm-tab[aria-selected='true']")?.textContent).toBe("Projets");
    expect(
      m.element
        .querySelector(".crm-project[data-project='refonte'] .crm-unfold")
        ?.getAttribute("aria-expanded"),
    ).toBe("true");
  });

  it("montre la fiche d'une personne ou d'une entreprise dans son panneau, avec son champ d'étiquettes, quand la recherche le demande", async () => {
    const m = mount(true, false, listsSample);
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    m.pane.revealCrmCard({ crm: "Clients/prospects.md", kind: "person", name: "jean-dupont" });
    expect(m.element.querySelector(".crm-tab[aria-selected='true']")?.textContent).toBe(
      "Personnes",
    );
    expect(document.querySelector(".crm-fp .crm-fiche-title")?.textContent).toBe("Jean Dupont");
    m.pane.revealCrmCard({ crm: "Clients/prospects.md", kind: "company", name: "acme" });
    expect(document.querySelectorAll(".crm-fp")).toHaveLength(1);
    expect(document.querySelector(".crm-fp .crm-fiche-title")?.textContent).toBe("Acme");
    await vi.waitFor(() => expect(m.tagReads).toContain("Clients/prospects/entreprises/acme.md"));
  });

  it("ne montre rien quand la colonne montre un autre CRM, une note ordinaire ou rien", async () => {
    const m = mount(true, false, listsSample);
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    m.pane.revealCrmCard({ crm: "Autre/clients.md", kind: "action", name: "devis" });
    m.pane.revealCrmCard({ crm: "Autre/clients.md", kind: "person", name: "jean-dupont" });
    expect(document.querySelector(".crm-aw")).toBeNull();
    await m.pane.load("autre.md");
    m.pane.revealCrmCard({ crm: "autre.md", kind: "action", name: "devis" });
    expect(document.querySelector(".crm-aw")).toBeNull();
  });

  it("ouvre la fiche d'une personne dans son panneau, pas dans la colonne, au clic sur son nom", async () => {
    const m = mount(true, false, listsSample);
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(cards(m.element)).toBe(4));
    tab(m.element, "people")?.click();
    (m.element.querySelector(".crm-name") as HTMLElement).click();
    expect(m.opened).toEqual([]);
    expect(document.querySelector(".crm-fp .crm-fiche-title")?.textContent).toBe("Jean Dupont");
  });
});

describe("colonne : une fiche du CRM", () => {
  const FICHE = "Clients/prospects/personnes/jean-dupont.md";
  const fiche = (element: HTMLElement) => element.querySelector(".crm-fiche");

  it("montre la fiche d'une personne à la place de l'éditeur, puis l'éditeur pour une autre note", async () => {
    const m = mount();
    await m.pane.load(FICHE);
    await vi.waitFor(() => expect(fiche(m.element)).not.toBeNull());
    expect(m.element.classList.contains("fiche-shown")).toBe(true);
    expect(shown(m.element)).toBe(false);
    expect(m.reads).toEqual(["Clients/prospects.md"]);
    expect(getComputedStyle(m.element.querySelector(".cm-editor") as HTMLElement).display).toBe(
      "none",
    );
    await m.pane.load("autre.md");
    expect(m.element.classList.contains("fiche-shown")).toBe(false);
    expect(fiche(m.element)).toBeNull();
  });

  it("n'a pas d'étoile (seul le CRM entier en a une), contrairement au CRM et à une note", async () => {
    const m = mount();
    await m.pane.load("Clients/prospects.md");
    await vi.waitFor(() => expect(m.star.hidden).toBe(false));
    await m.pane.load(FICHE);
    await vi.waitFor(() => expect(fiche(m.element)).not.toBeNull());
    await m.pane.showStar();
    expect(m.star.hidden).toBe(true);
    await m.pane.load("autre.md");
    await vi.waitFor(() => expect(m.star.hidden).toBe(false));
  });

  it("suit un changement venu du disque, et se retire avec la colonne", async () => {
    const m = mount();
    await m.pane.load(FICHE);
    await vi.waitFor(() => expect(m.reads).toHaveLength(1));
    await m.pane.followCrm(["Clients/prospects/actions/2026-11-25-devis.md"]);
    expect(m.reads).toHaveLength(2);
    m.pane.destroy();
    expect(fiche(m.element)).toBeNull();
  });

  it("ouvre une autre fiche dans la colonne par un clic sur un nom", async () => {
    const m = mount();
    await m.pane.load(FICHE);
    await vi.waitFor(() => expect(fiche(m.element)).not.toBeNull());
    (m.element.querySelector(".crm-fiche-company .crm-name") as HTMLElement).click();
    expect(m.opened).toEqual(["Clients/prospects/entreprises/acme.md"]);
  });

  it("ouvre la fiche d'une personne depuis la fenêtre d'une action, par la référence de la personne", async () => {
    const m = mount(true, false, listsSample);
    await m.pane.load(FICHE);
    await vi.waitFor(() => expect(fiche(m.element)).not.toBeNull());
    (m.element.querySelector(".crm-line") as HTMLElement).click();
    (document.querySelector(".crm-aw-person-name") as HTMLElement).click();
    expect(m.opened).toEqual(["Clients/prospects/personnes/jean-dupont.md"]);
  });

  it("sans CRM branché, la fiche reste du texte", async () => {
    const m = mount(false);
    await m.pane.load(FICHE);
    expect(m.element.classList.contains("fiche-shown")).toBe(false);
  });
});

describe("dossier des fiches d'un CRM", () => {
  it("porte le nom de fichier du CRM", () => {
    expect(crmFolder("clients.md")).toBe("clients/");
    expect(crmFolder("Clients/prospects.md")).toBe("Clients/prospects/");
    expect(crmFolder("Clients/prospects.MD")).toBe("Clients/prospects/");
  });
});
