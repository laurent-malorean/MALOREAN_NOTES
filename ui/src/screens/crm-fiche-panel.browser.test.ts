import { describe, expect, it, vi } from "vitest";
import { listsSample } from "../../test-support/crm-lists-fixture";
import {
  callsTo,
  mountCrm,
  press,
  tabNamed,
  type,
  type MountedCrm,
} from "../../test-support/crm-view-fixture";
import { field as windowField } from "../../test-support/crm-window-fixture";
import "../theme.css";
import "../style.css";

const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const panels = () => document.querySelectorAll(".crm-fp");
const field = (key: string) => q(`.crm-fp .crm-fiche-field[data-field="${key}"]`);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const change = (m: MountedCrm) => callsTo(m, "changeCrmPerson");
const button = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(".crm-fp button")].find(
    (b) => b.textContent === text,
  ) as HTMLButtonElement;

async function opened(kind: "person" | "company", name: string, options = {}) {
  const m = await mountCrm({ crm: listsSample(), ...options });
  m.view.reveal({ kind, name });
  return m;
}

describe("CRM : la fiche d'une personne ou d'une entreprise s'ouvre dans un panneau à droite", () => {
  it("une personne trouvée par la recherche s'ouvre dans l'onglet Personnes, avec son panneau", async () => {
    const m = await opened("person", "jean-dupont");
    expect(m.view.tab()).toBe("people");
    expect(tabNamed("Personnes").getAttribute("aria-selected")).toBe("true");
    expect(m.stored).toEqual(["people"]);
    expect(panels()).toHaveLength(1);
    expect(q(".crm-fp .action-window-title").textContent).toBe("Personne");
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Jean Dupont");
    expect(q(".crm-fp").parentElement).toBe(document.body);
    expect(
      document.getElementById(
        q(".crm-fp .action-window-panel").getAttribute("aria-labelledby") ?? "",
      )?.textContent,
    ).toBe("Personne");
    expect(document.querySelector(".crm-table")).not.toBeNull();
  });

  it("une entreprise s'ouvre dans l'onglet Entreprises, avec son panneau", async () => {
    const m = await opened("company", "acme");
    expect(m.view.tab()).toBe("companies");
    expect(tabNamed("Entreprises").getAttribute("aria-selected")).toBe("true");
    expect(q(".crm-fp .action-window-title").textContent).toBe("Entreprise");
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Acme");
    expect(
      document.getElementById(
        q(".crm-fp .action-window-panel").getAttribute("aria-labelledby") ?? "",
      )?.textContent,
    ).toBe("Entreprise");
  });

  it("une fiche demandée remplace le panneau déjà ouvert : un seul à la fois", async () => {
    const m = await opened("person", "jean-dupont");
    m.view.reveal({ kind: "company", name: "acme" });
    expect(panels()).toHaveLength(1);
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Acme");
  });

  it("une fiche demandée ferme la fenêtre d'une action ouverte", async () => {
    const m = await opened("person", "jean-dupont");
    m.view.reveal({ kind: "action", name: "devis" });
    expect(panels()).toHaveLength(0);
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    m.view.reveal({ kind: "person", name: "jean-dupont" });
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    expect(panels()).toHaveLength(1);
  });

  it("une personne que le CRM n'a plus n'ouvre aucun panneau : un message, aucune erreur", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "person", name: "disparue" });
    m.view.reveal({ kind: "company", name: "disparue" });
    expect(panels()).toHaveLength(0);
    expect(m.notices).toEqual(["Cette fiche n'existe plus.", "Cette fiche n'existe plus."]);
    expect(m.errors).toEqual([]);
  });

  it("une entreprise n'est pas cherchée parmi les personnes, ni l'inverse", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "person", name: "acme" });
    m.view.reveal({ kind: "company", name: "jean-dupont" });
    expect(panels()).toHaveLength(0);
    expect(m.notices).toHaveLength(2);
  });

  it("avant la première lecture du CRM, rien ne s'ouvre", async () => {
    const m = await mountCrm({ crm: listsSample(), load: false });
    m.view.reveal({ kind: "person", name: "jean-dupont" });
    expect(panels()).toHaveLength(0);
    expect(m.notices).toEqual([]);
  });
});

describe("CRM : fermer le panneau d'une fiche", () => {
  it("Échap le ferme, un clic à côté aussi, et le bouton « Fermer »", async () => {
    await opened("person", "jean-dupont");
    press(q(".crm-fp .action-window-panel"), "Escape");
    expect(panels()).toHaveLength(0);
    const m = await opened("person", "jean-dupont");
    q(".crm-fp .action-window-backdrop").click();
    expect(panels()).toHaveLength(0);
    m.view.reveal({ kind: "person", name: "jean-dupont" });
    q(".crm-fp .action-window-close").click();
    expect(panels()).toHaveLength(0);
  });

  it("le panneau prend le curseur, et Échap dans un champ en cours de saisie abandonne la saisie sans le fermer", async () => {
    await opened("person", "jean-dupont");
    expect(document.activeElement).toBe(q(".crm-fp .action-window-panel"));
    (field("role").querySelector("button") as HTMLElement).click();
    const input = field("role").querySelector("input") as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    type(input, "Directeur");
    press(input, "Escape");
    expect(panels()).toHaveLength(1);
    expect(field("role").querySelector("input")).toBeNull();
    expect(field("role").textContent).toContain("Responsable maintenance");
  });

  it("fermer le CRM ferme le panneau", async () => {
    const m = await opened("person", "jean-dupont");
    m.view.destroy();
    expect(panels()).toHaveLength(0);
  });

  it("ce qui est tapé dans les notes est enregistré à la fermeture", async () => {
    const m = await opened("person", "jean-dupont");
    q(".crm-fp .crm-fiche-notes").focus();
    type(q(".crm-fp .crm-fiche-notes") as HTMLInputElement, "Rappeler");
    press(q(".crm-fp .crm-fiche-notes"), "Escape");
    await settle();
    expect(panels()).toHaveLength(0);
    expect(change(m)[0]?.slice(1)).toEqual([
      "clients.md",
      "jean-dupont",
      { kind: "notes", notes: "Rappeler" },
    ]);
  });
});

describe("CRM : tout ce que faisait l'onglet de la fiche se fait dans le panneau", () => {
  it("modifie un champ comme les autres champs du CRM : Rust écrit, le CRM est relu, la fiche reste ouverte", async () => {
    const m = await opened("person", "jean-dupont");
    const reads = callsTo(m, "readCrm").length;
    (field("role").querySelector("button") as HTMLElement).click();
    const input = field("role").querySelector("input") as HTMLInputElement;
    type(input, "Directeur");
    press(input, "Enter");
    await settle();
    expect(change(m).map((call) => call.slice(1))).toEqual([
      ["clients.md", "jean-dupont", { kind: "field", field: "role", value: "Directeur" }],
    ]);
    expect(callsTo(m, "readCrm").length).toBe(reads + 1);
    expect(panels()).toHaveLength(1);
  });

  it("la liste derrière se met à jour avec la fiche", async () => {
    const m = await opened("person", "jean-dupont");
    const jean = m.disk.crm.people[0] as (typeof m.disk.crm.people)[0];
    m.disk.crm.people[0] = { ...jean, role: "Directeur" };
    (field("role").querySelector("button") as HTMLElement).click();
    const input = field("role").querySelector("input") as HTMLInputElement;
    type(input, "Directeur");
    press(input, "Enter");
    await settle();
    expect(q(".crm-fp .crm-fiche-field[data-field='role']").textContent).toContain("Directeur");
    expect(q('.crm-row[data-person="jean-dupont"]').textContent).toContain("Directeur");
  });

  it("une modification venue d'ailleurs met la fiche à jour", async () => {
    const m = await opened("person", "jean-dupont");
    const jean = m.disk.crm.people[0] as (typeof m.disk.crm.people)[0];
    m.disk.crm.people[0] = { ...jean, title: "Jean-Paul Dupont" };
    await m.view.reload();
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Jean-Paul Dupont");
  });

  it("supprime la personne après confirmation, et le panneau se ferme quand elle n'est plus dans le CRM", async () => {
    const m = await opened("person", "paul-martin");
    m.disk.crm.people = m.disk.crm.people.filter((p) => p.name !== "paul-martin");
    button("Supprimer la personne").click();
    await settle();
    expect(m.questions).toHaveLength(1);
    expect(callsTo(m, "deleteCrmPerson")).toHaveLength(1);
    expect(panels()).toHaveLength(0);
  });

  it("garde le panneau ouvert quand la suppression est refusée", async () => {
    const m = await opened("person", "paul-martin");
    m.answer.value = false;
    button("Supprimer la personne").click();
    await settle();
    expect(callsTo(m, "deleteCrmPerson")).toHaveLength(0);
    expect(panels()).toHaveLength(1);
  });

  it("garde le curseur dans le panneau après un geste, de sorte qu'Échap le ferme encore", async () => {
    const m = await opened("person", "jean-dupont");
    button("Changer d'entreprise").focus();
    button("Changer d'entreprise").click();
    await settle();
    expect(q(".crm-fp .action-window-panel").contains(document.activeElement)).toBe(true);
    button("Annuler").click();
    await settle();
    expect(m.errors).toEqual([]);
    press(document.activeElement as HTMLElement, "Escape");
    expect(panels()).toHaveLength(0);
  });

  it("ouvre une action depuis la fiche : sa fenêtre remplace le panneau", async () => {
    await opened("person", "jean-dupont");
    (q(".crm-fp .crm-line") as HTMLElement).click();
    expect(panels()).toHaveLength(0);
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    expect(windowField<HTMLInputElement>("title").value).toBe("Appeler Jean");
  });

  it("« Nouvelle action » ouvre la fenêtre d'une nouvelle action, la personne déjà donnée", async () => {
    await opened("person", "jean-dupont");
    button("Nouvelle action").click();
    expect(panels()).toHaveLength(0);
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    expect(q(".crm-aw .crm-aw-person-name").textContent).toBe("Jean Dupont");
  });

  it("ouvre une autre fiche depuis une fiche : l'entreprise d'une personne, une personne d'une entreprise", async () => {
    await opened("person", "jean-dupont");
    q(".crm-fp .crm-fiche-company .crm-name").click();
    expect(panels()).toHaveLength(1);
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Acme");
    q(".crm-fp .crm-fiche-person .crm-name").click();
    expect(panels()).toHaveLength(1);
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Jean Dupont");
  });

  it("la fenêtre d'une action ouvre la fiche d'une personne dans le panneau", async () => {
    const m = await mountCrm({ crm: listsSample() });
    m.view.reveal({ kind: "action", name: "devis" });
    (document.querySelector('.crm-aw [aria-label="Fiche de Jean Dupont"]') as HTMLElement).click();
    expect(document.querySelectorAll(".crm-aw")).toHaveLength(1);
    expect(q(".crm-fp .crm-fiche-title").textContent).toBe("Jean Dupont");
  });
});

describe("CRM : les étiquettes d'une fiche dans son panneau", () => {
  it("montre les étiquettes de la fiche, lues par son chemin, et les change comme celles d'une note", async () => {
    const m = await mountCrm({ crm: listsSample(), withTags: true });
    m.tagged.set("clients/personnes/jean-dupont.md", ["vip"]);
    m.view.reveal({ kind: "person", name: "jean-dupont" });
    await vi.waitFor(() => expect(q(".crm-fp .tag-bar .tag-chip")).not.toBeNull());
    expect(q(".crm-fp .tag-bar").hidden).toBe(false);
    expect(q(".crm-fp .tag-bar .tag-chip").textContent).toContain("vip");
    (q(".crm-fp .tag-bar .tag-remove") as HTMLElement).click();
    await vi.waitFor(() => expect(m.tagChanges.count).toBe(1));
    expect(m.tagged.get("clients/personnes/jean-dupont.md")).toEqual([]);
  });

  it("l'entreprise a son champ d'étiquettes sous son chemin", async () => {
    const m = await mountCrm({ crm: listsSample(), withTags: true });
    m.tagged.set("clients/entreprises/acme.md", ["salon"]);
    m.view.reveal({ kind: "company", name: "acme" });
    await vi.waitFor(() => expect(q(".crm-fp .tag-bar .tag-chip")).not.toBeNull());
    expect(q(".crm-fp .tag-bar .tag-chip").textContent).toContain("salon");
  });

  it("sans les étiquettes de l'application, le panneau n'a pas de champ d'étiquettes", async () => {
    await opened("person", "jean-dupont");
    await settle();
    expect(q(".crm-fp .tag-bar").hidden).toBe(true);
    expect(q(".crm-fp .tag-bar").children).toHaveLength(0);
  });
});
