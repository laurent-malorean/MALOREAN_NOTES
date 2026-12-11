import { afterEach, describe, expect, it } from "vitest";
import "../theme.css";
import "../style.css";
import type { AppToolItem } from "../bridge";
import { aiToolsGroup, renderAiTools } from "./ai-tools-settings";

afterEach(() => document.body.replaceChildren());

const TOOLS: AppToolItem[] = [
  { name: "read_note", part: "notes", summaryKey: "outils-mcp-read-note" },
  { name: "create_note", part: "notes", summaryKey: "outils-mcp-create-note" },
  {
    name: "list_workspaces",
    part: "workspaces-and-screen",
    summaryKey: "outils-mcp-list-workspaces",
  },
  { name: "trash_note", part: "notes", summaryKey: "outils-mcp-trash-note" },
];

function setup(tools: AppToolItem[] | null, open = true) {
  const frame = aiToolsGroup();
  // Comme dans la fenêtre des réglages, dont le style règle la mise en page.
  const host = document.createElement("div");
  host.className = "settings";
  host.append(frame);
  document.body.append(host);
  renderAiTools(frame, tools);
  // La liste entière est repliée au départ : les tests des parties la déplient d'abord.
  const all = frame.querySelector<HTMLDetailsElement>("details.ai-tools");
  if (all && open) all.open = true;
  const parts = () => [...frame.querySelectorAll<HTMLDetailsElement>("details.ai-tools-part")];
  return { frame, parts, all };
}

describe("partie « Ce que les IA peuvent faire » de l'onglet « Brancher une IA »", () => {
  it("dit à quoi elle sert et que la liste est lue, sans aucun bouton ni aucune partie", () => {
    const t = setup(null);
    expect(t.frame.querySelector("legend")?.textContent).toBe("Ce que les IA peuvent faire");
    expect([...t.frame.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "Les outils de MALOREAN Notes que les IA branchées peuvent utiliser, par partie. Elles ne s'en servent que dans les espaces de travail cochés ci-dessus.",
      "Lecture des outils…",
    ]);
    expect(t.parts()).toEqual([]);
    expect(t.frame.querySelectorAll("button")).toHaveLength(0);
  });

  it("replie toute la liste au départ, sous un titre qui dit combien d'outils elle contient", () => {
    const t = setup(TOOLS, false);
    expect(t.all?.open).toBe(false);
    expect(t.all?.querySelector("summary")?.textContent).toBe("Voir les outils (4)");
    expect(t.frame.querySelectorAll("details.ai-tools")).toHaveLength(1);
    const title = t.all?.querySelector("summary") as HTMLElement;
    title.click();
    expect(t.all?.open).toBe(true);
    title.click();
    expect(t.all?.open).toBe(false);
  });

  it("titre la partie du reporting « Reporting » et montre le résumé de son outil", () => {
    const t = setup([
      {
        name: "find_or_create_reporting",
        part: "reporting",
        summaryKey: "outils-mcp-find-or-create-reporting",
      },
    ]);
    expect(t.parts().map((part) => part.querySelector("summary")?.textContent)).toEqual([
      "Reporting1 outil",
    ]);
    expect(t.frame.textContent).toContain("find_or_create_reporting");
    expect(t.frame.textContent).toContain(
      "Retrouve le reporting d'une semaine, ou le crée s'il n'existe pas.",
    );
  });

  it("titre la partie de l'IN/OUT « IN/OUT » et montre le résumé de son outil", () => {
    const t = setup([
      { name: "read_in_out", part: "in-out", summaryKey: "outils-mcp-read-in-out" },
    ]);
    expect(t.parts().map((part) => part.querySelector("summary")?.textContent)).toEqual([
      "IN/OUT1 outil",
    ]);
    expect(t.frame.textContent).toContain(
      "Lit les chiffres de l'IN/OUT d'une période, ses IN et ses OUT.",
    );
  });

  it("titre la partie de l'Inbox « Inbox » et montre le résumé de son outil", () => {
    const t = setup([
      { name: "add_to_inbox", part: "inbox", summaryKey: "outils-mcp-add-to-inbox" },
    ]);
    expect(t.parts().map((part) => part.querySelector("summary")?.textContent)).toEqual([
      "Inbox1 outil",
    ]);
    expect(t.frame.textContent).toContain("add_to_inbox");
  });

  it("regroupe les outils par partie, dans l'ordre reçu, chaque partie avec son nombre d'outils", () => {
    const t = setup(TOOLS);
    expect(
      t
        .parts()
        .map((part) => [
          part.querySelector(".ai-tools-part-name")?.textContent,
          part.querySelector(".ai-tools-part-count")?.textContent,
        ]),
    ).toEqual([
      ["Notes", "3 outils"],
      ["Espaces de travail et écran", "1 outil"],
    ]);
  });

  it("montre pour chaque outil son nom et son résumé, tel que le catalogue le donne", () => {
    const t = setup(TOOLS);
    const rows = (t.parts()[0] as HTMLDetailsElement).querySelectorAll(".ai-tool");
    expect(
      [...rows].map((row) => [
        row.querySelector("code.ai-tool-name")?.textContent,
        row.querySelector(".ai-tool-summary")?.textContent,
      ]),
    ).toEqual([
      ["read_note", "Lit le texte d'une note."],
      ["create_note", "Crée une note, avec son titre et son texte."],
      ["trash_note", "Jette une note à la corbeille, où vous pouvez la reprendre."],
    ]);
  });

  it("garde chaque partie repliée au départ et la déplie ou la replie au clic sur son titre", () => {
    const t = setup(TOOLS);
    expect(t.parts().map((part) => part.open)).toEqual([false, false]);
    const title = (t.parts()[0] as HTMLDetailsElement).querySelector("summary") as HTMLElement;
    title.click();
    expect(t.parts().map((part) => part.open)).toEqual([true, false]);
    title.click();
    expect(t.parts().map((part) => part.open)).toEqual([false, false]);
  });

  it("donne à chaque titre de partie un contrôle visible et au clavier : un résumé natif", () => {
    const t = setup(TOOLS);
    for (const part of t.parts()) {
      const title = part.querySelector("summary") as HTMLElement;
      expect(title.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(getComputedStyle(title).cursor).toBe("pointer");
    }
  });

  it("montre l'identifiant d'une partie que l'interface ne connaît pas, plutôt qu'un blanc", () => {
    const t = setup([{ name: "x", part: "inconnue", summaryKey: "outils-mcp-read-note" }]);
    expect(t.parts()[0]?.querySelector(".ai-tools-part-name")?.textContent).toBe("inconnue");
  });

  it("redessine sans garder l'ancienne liste quand les outils sont lus", () => {
    const frame = aiToolsGroup();
    document.body.append(frame);
    renderAiTools(frame, null);
    renderAiTools(frame, TOOLS);
    expect(frame.querySelectorAll("legend")).toHaveLength(1);
    expect(frame.textContent).not.toContain("Lecture des outils…");
    expect(frame.querySelectorAll(".ai-tool")).toHaveLength(4);
  });
});
