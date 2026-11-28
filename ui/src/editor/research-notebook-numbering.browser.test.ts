// Le numéro d'entrée montré à l'écran est celui de Rust (fiche 0095) : l'éditeur ne recompte rien,
// il montre les entrées que le moteur lui rend pour le texte du cahier. Le cahier est celui que
// joue aussi le test de Rust (`ui/test-support/notebook-numbering.json`) : une puce ordinaire, une
// entrée mal formée et une entrée sous un jour incomplet n'ont ni barre ni numéro d'entrée.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import shared from "../../test-support/notebook-numbering.json";
import { createEditor } from "./editor";
import type { EntriesOf } from "./research-notebook";
import "../theme.css";
import "../style.css";

const TEXT = shared.lines.join("\n");

/** Ce que rend le moteur pour ce cahier : les entrées de la source commune, sans ancre ni moment. */
const engine: EntriesOf = async (text) => (text === TEXT ? shared.entries : []);

function mount(entriesOf: EntriesOf | null = engine) {
  const parent = document.createElement("div");
  parent.className = "editor";
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => {}, {
    copyReference: () => {},
    entriesOf: entriesOf ?? undefined,
  });
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  editor.show(TEXT);
  return { parent, editor, view };
}

const lineWith = (parent: HTMLElement, text: string) => {
  const found = [...parent.querySelectorAll<HTMLElement>(".cm-line")].find((l) =>
    l.textContent?.includes(text),
  );
  if (!found) throw new Error(`ligne introuvable : ${text}`);
  return found;
};

describe("numéros d'entrée rendus par le moteur", () => {
  it("numérote les entrées reconnues, pas la puce ordinaire, l'entrée mal formée ni celle d'un jour incomplet", async () => {
    const { parent } = mount();
    await expect.poll(() => parent.querySelectorAll(".entry-number").length).toBe(3);
    const numbered = (text: string) => lineWith(parent, text).querySelector(".entry-number");
    expect(numbered("09:00 - première")?.textContent).toBe("0001");
    expect(numbered("09:03 - deuxième")?.textContent).toBe("0002");
    expect(numbered("09:04 - troisième")?.textContent).toBe("0003");
    for (const other of ["une puce ordinaire", "08:00 - sous un", "9:02 - mal", "une autre puce"]) {
      expect(lineWith(parent, other).querySelector(".entry-number")).toBeNull();
      expect(lineWith(parent, other).classList.contains("entry-bar")).toBe(false);
    }
  });

  it("pose la barre sur toutes les lignes de l'entrée, d'après le texte que rend le moteur", async () => {
    const { parent } = mount();
    await expect.poll(() => parent.querySelectorAll(".entry-bar-first").length).toBe(3);
    expect(lineWith(parent, "09:00 - première").classList.contains("entry-bar-first")).toBe(true);
    expect(lineWith(parent, "suite de la première").classList.contains("entry-bar")).toBe(true);
    expect(lineWith(parent, "suite de la première").classList.contains("entry-bar-first")).toBe(
      false,
    );
  });

  it("montre l'entrée dont le moteur donne le numéro, au début de sa ligne", async () => {
    const { editor, view } = mount();
    expect(await editor.revealEntry(2)).toBe(true);
    expect(view.state.selection.main.head).toBe(TEXT.indexOf("- 09:03"));
    expect(await editor.revealEntry(4)).toBe(false);
    expect(await editor.revealEntry(0)).toBe(false);
  });

  it("ne montre ni barre ni numéro tant que le moteur n'a pas répondu, ni sans moteur", async () => {
    let answer: (() => void) | undefined;
    const slow: EntriesOf = (text) =>
      new Promise((resolve) => (answer = () => resolve(engine(text))));
    const { parent } = mount(slow);
    expect(parent.querySelector(".entry-bar")).toBeNull();
    answer?.();
    await expect.poll(() => parent.querySelectorAll(".entry-bar-first").length).toBe(3);
    const bare = mount(null);
    await Promise.resolve();
    expect(bare.parent.querySelector(".entry-bar")).toBeNull();
  });

  it("une réponse du moteur pour un texte qui a changé depuis est ignorée", async () => {
    let answer: (() => void) | undefined;
    const slow: EntriesOf = (text) =>
      new Promise((resolve) => (answer = () => resolve(engine(text))));
    const { parent, editor } = mount(slow);
    const first = answer;
    editor.reload(`${TEXT}\n`);
    first?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(parent.querySelector(".entry-bar")).toBeNull();
  });
  it("ignore une entrée qui dépasse le texte et borne celle qui le déborde, sans rien lever", async () => {
    const beyond: EntriesOf = async () => [
      { number: 1, line: 99, text: "hors du texte" },
      { number: 2, line: 20, text: "a\n".repeat(30) },
    ];
    const { parent, editor } = mount(beyond);
    await expect.poll(() => parent.querySelectorAll(".entry-number").length).toBe(1);
    expect(parent.querySelector(".entry-number")?.textContent).toBe("0002");
    expect(await editor.revealEntry(1)).toBe(false);
    expect(await editor.revealEntry(2)).toBe(true);
  });
});
