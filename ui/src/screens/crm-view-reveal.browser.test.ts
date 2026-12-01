import { describe, expect, it } from "vitest";
import { listsSample } from "../../test-support/crm-lists-fixture";
import { mountCrm, tabNamed } from "../../test-support/crm-view-fixture";
import { field } from "../../test-support/crm-window-fixture";
import "../theme.css";
import "../style.css";

const project = (name: string) =>
  document.querySelector(`.crm-project[data-project="${name}"]`) as HTMLElement;
const unfolded = (name: string) =>
  project(name).querySelector(".crm-unfold")?.getAttribute("aria-expanded");

describe("CRM : montrer une action ou un projet trouvé par la recherche", () => {
  it("une action s'ouvre dans le Kanban, avec sa fenêtre, même si un autre onglet était montré", async () => {
    const m = await mountCrm({ crm: listsSample(), tab: "projects" });
    expect(document.querySelector(".crm-aw")).toBeNull();
    m.view.reveal({ kind: "action", name: "devis" });
    expect(m.view.tab()).toBe("kanban");
    expect(tabNamed("Kanban").getAttribute("aria-selected")).toBe("true");
    expect(m.stored).toEqual(["kanban"]);
    expect(document.querySelector(".crm-board")).not.toBeNull();
    expect(field<HTMLInputElement>("title").value).toBe("Demande de devis");
  });

  it("une action demandée remplace la fenêtre de l'action déjà ouverte", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "action", name: "devis" });
    m.view.reveal({ kind: "action", name: "appel" });
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    expect(field<HTMLInputElement>("title").value).toBe("Appeler Jean");
  });

  it("une action que le CRM n'a plus n'ouvre aucune fenêtre et ne dit aucune erreur", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "action", name: "disparue" });
    expect(document.querySelector(".crm-aw")).toBeNull();
    expect(m.errors).toEqual([]);
  });

  it("un projet s'ouvre dans l'onglet Projets, déplié et gardé déplié, les autres restant repliés", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "project", name: "refonte" });
    expect(m.view.tab()).toBe("projects");
    expect(tabNamed("Projets").getAttribute("aria-selected")).toBe("true");
    expect(m.stored).toEqual(["projects"]);
    expect(unfolded("refonte")).toBe("true");
    expect(unfolded("salon")).toBe("false");
    expect(m.kept).toEqual(['["projects:refonte"]']);
  });

  it("un projet déjà déplié le reste : demander de le montrer ne le replie pas", async () => {
    const m = await mountCrm({ crm: listsSample(), unfolded: '["projects:refonte"]' });
    m.view.reveal({ kind: "project", name: "refonte" });
    expect(unfolded("refonte")).toBe("true");
  });

  it("avant la première lecture du CRM, il n'y a rien à montrer : rien ne change", async () => {
    const m = await mountCrm({ crm: listsSample(), load: false });
    m.view.reveal({ kind: "action", name: "devis" });
    m.view.reveal({ kind: "project", name: "refonte" });
    expect(m.stored).toEqual([]);
    expect(m.view.tab()).toBe("kanban");
  });
});
