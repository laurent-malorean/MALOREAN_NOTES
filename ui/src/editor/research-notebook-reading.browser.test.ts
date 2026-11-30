import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { entriesOf, entriesShown } from "../../test-support/notebook-entries";
import { setLanguage } from "../i18n";
import { createEditor } from "./editor";
import "../theme.css";
import "../style.css";

const NOTEBOOK =
  "---\ntype: cahier-de-recherche\ntags:\n  - labo\n---\n# Levures\n\n## 2026\n\n### Novembre\n\n" +
  "#### Vendredi 20\n\n- 10:12 - Premier essai à 25 °C.\n  suite de l'essai\n- 11:30 - Deuxième essai.\n\n" +
  "#### Mardi 24\n\n- 16:40 - Fermentation plus rapide.\n";

afterEach(() => setLanguage("fr"));

function mount(content: string, today = new Date(2026, 10, 30)) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, {
    entriesOf,
    copyReference: () => undefined,
    addEntry: async () => true,
    today: () => today,
  });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view };
}

const days = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".notebook-day")].map((day) => day.textContent);
const times = (parent: HTMLElement) =>
  [...parent.querySelectorAll(".entry-time")].map((time) => time.textContent);

describe("présentation du cahier : le badge à la place de l'en-tête", () => {
  it("cache l'en-tête, montre la pastille du type, puis le nombre d'entrées et « lecture seule »", async () => {
    const { parent, editor } = mount(NOTEBOOK);
    expect(parent.querySelector(".notebook-badge-type")?.textContent).toBe("Cahier de recherche");
    expect(parent.querySelector(".notebook-badge-state")).toBeNull();
    await entriesShown();
    expect(parent.querySelector(".notebook-badge-state")?.textContent).toBe(
      "3 entrées · lecture seule",
    );
    expect(parent.textContent).not.toContain("type: cahier-de-recherche");
    expect(parent.textContent).not.toContain("tags:");
    expect(parent.querySelector(".properties-line")).toBeNull();
    expect(editor.content()).toBe(NOTEBOOK);
  });

  it("dit « 1 entrée » et « 0 entrée » au singulier, et suit une entrée ajoutée", async () => {
    const one = mount("---\ntype: cahier-de-recherche\n---\n# C\n");
    await entriesShown();
    expect(one.parent.querySelector(".notebook-badge-state")?.textContent).toBe(
      "0 entrée · lecture seule",
    );
    one.editor.reload(`${NOTEBOOK.slice(0, NOTEBOOK.indexOf("#### Mardi"))}`);
    await entriesShown();
    expect(one.parent.querySelector(".notebook-badge-state")?.textContent).toBe(
      "2 entrées · lecture seule",
    );
  });

  it("ne touche pas une note ordinaire", async () => {
    const { parent } = mount("---\ntags:\n  - a\n---\n# Note\n\n- 10:12 - une puce\n");
    await entriesShown();
    expect(parent.querySelector(".notebook-badge")).toBeNull();
    expect(parent.querySelector(".notebook-day")).toBeNull();
    expect(parent.querySelector(".entry-time")).toBeNull();
  });
});

describe("présentation du cahier : un intertitre par jour, l'heure en marge", () => {
  it("remplace les titres d'année, de mois et de jour par un intertitre par jour, en toutes lettres", async () => {
    const { parent } = mount(NOTEBOOK);
    await entriesShown();
    expect(days(parent)).toEqual(["Vendredi 20 novembre", "Mardi 24 novembre"]);
    const text = parent.querySelector(".cm-content")?.textContent ?? "";
    for (const raw of ["####", "###", "## 2026", "Novembre", "2026-11-20"]) {
      expect(text).not.toContain(raw);
    }
    const style = getComputedStyle(parent.querySelector(".notebook-day") as Element);
    expect(style.textTransform).toBe("uppercase");
    expect(parseFloat(style.letterSpacing)).toBeGreaterThan(0);
  });

  it("ajoute l'année seulement quand ce n'est pas l'année en cours", async () => {
    const { parent } = mount(NOTEBOOK, new Date(2027, 0, 5));
    await entriesShown();
    expect(days(parent)).toEqual(["Vendredi 20 novembre 2026", "Mardi 24 novembre 2026"]);
  });

  it("écrit le jour dans la langue de l'interface", async () => {
    setLanguage("en");
    const { parent } = mount(NOTEBOOK);
    await entriesShown();
    expect(days(parent)).toEqual(["Friday, November 20th", "Tuesday, November 24th"]);
  });

  it("montre l'heure à la place du début « - 10:12 - », jamais une date au format ISO", async () => {
    const { parent } = mount(NOTEBOOK);
    await entriesShown();
    expect(times(parent)).toEqual(["10:12", "11:30", "16:40"]);
    const first = parent.querySelector(".entry-bar-first") as HTMLElement;
    expect(first.textContent).toContain("10:12Premier essai à 25 °C.");
    expect(parent.querySelector(".cm-content")?.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(parent.querySelector(".cm-content")?.textContent).not.toContain(" - ");
  });

  it("met un seul intertitre pour deux entrées du même jour, et aligne les lignes suivantes sur le texte", async () => {
    const { parent } = mount(NOTEBOOK);
    await entriesShown();
    expect(parent.querySelectorAll(".notebook-day").length).toBe(2);
    const lines = [...parent.querySelectorAll<HTMLElement>(".cm-line")];
    const start = (line: HTMLElement | undefined, text: string) => {
      const walker = document.createTreeWalker(line as HTMLElement, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.textContent?.indexOf(text) ?? -1;
        if (at >= 0) {
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, at + 1);
          return range.getBoundingClientRect().left;
        }
      }
      throw new Error(`texte introuvable : ${text}`);
    };
    const first = lines.find((l) => l.textContent?.includes("Premier essai"));
    const next = lines.find((l) => l.textContent?.includes("suite de l'essai"));
    expect(Math.abs(start(first, "Premier") - start(next, "suite"))).toBeLessThan(1.5);
    const time = first?.querySelector(".entry-time")?.getBoundingClientRect();
    expect(start(first, "Premier")).toBeGreaterThan((time?.right ?? 0) - 1);
  });

  it("un cahier sans titre de jour garde ses heures, sans intertitre", async () => {
    const { parent } = mount("---\ntype: cahier-de-recherche\n---\n# C\n\n- 18:30 - un\n");
    await entriesShown();
    expect(days(parent)).toEqual([]);
    expect(times(parent)).toEqual(["18:30"]);
  });

  it("garde le texte du cahier tel quel, et le montre en entier quand les entrées ne sont pas connues", () => {
    const { parent, editor } = mount(NOTEBOOK);
    expect(editor.content()).toBe(NOTEBOOK);
    expect(parent.querySelector(".notebook-day")).toBeNull();
    expect(parent.querySelector(".cm-content")?.textContent).toContain("Premier essai");
  });
});
