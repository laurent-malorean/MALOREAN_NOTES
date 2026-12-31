// Retrait suspendu des éléments de liste, mesuré sur la vraie page (WebKit) : les lignes qui suivent la première
// d'un élément commencent à l'aplomb du premier caractère du texte, jamais sous la puce ni au bord de la note.
// Aucune espace n'est ajoutée au document : seul l'affichage change.
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { entriesOf, entriesShown } from "../../../test-support/notebook-entries";
import { createEditor } from "../editor";
import { LIST_HANG } from "./list-hang";
import "../../theme.css";
import "../../style.css";

const LONG =
  "un texte d'élément assez long pour passer à la ligne plusieurs fois dans la largeur de la note, " +
  "puis encore un peu de texte pour être sûr de déborder sur une troisième ligne affichée";

function mount(content: string, width = 700, notebook = false) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = `${width}px`;
  // Assez haut pour que toutes les lignes soient affichées : l'éditeur ne dessine que ce qui est à l'écran.
  parent.style.height = "2400px";
  document.body.replaceChildren(parent);
  const editor = createEditor(
    parent,
    () => {},
    notebook
      ? {
          entriesOf,
          copyReference: () => undefined,
          addEntry: async () => true,
          today: () => new Date(2026, 10, 30),
        }
      : {},
  );
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view };
}

/** Laisse l'éditeur faire sa mesure (elle se joue à la prochaine image). */
const measured = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

const lineAt = (parent: HTMLElement, text: string): HTMLElement => {
  const line = [...parent.querySelectorAll<HTMLElement>(".cm-line")].find((l) =>
    l.textContent?.includes(text),
  );
  if (!line) throw new Error(`ligne introuvable : ${text}`);
  return line;
};

/** Le premier nœud de texte à partir de la position `pos` du document, et le décalage de `pos` dans ce nœud. */
function textAt(view: EditorView, pos: number): { text: Text; at: number } {
  const { node, offset } = view.domAtPos(pos, 1);
  if (node.nodeType === Node.TEXT_NODE) return { text: node as Text, at: offset };
  const walker = document.createTreeWalker(node.childNodes[offset] ?? node, NodeFilter.SHOW_TEXT);
  const text = walker.nextNode() as Text | null;
  if (!text) throw new Error(`aucun caractère à la position ${pos}`);
  return { text, at: 0 };
}

/** Le rectangle du caractère qui est à la position `pos` du document. */
function characterRect(view: EditorView, pos: number): DOMRect {
  const { text, at } = textAt(view, pos);
  const range = document.createRange();
  range.setStart(text, at);
  range.setEnd(text, Math.min(at + 1, text.length));
  return range.getBoundingClientRect();
}

/** Les rectangles du texte de la ligne, sans ceux des éléments dessinés (puce, heure d'entrée). */
function textRects(line: HTMLElement): DOMRect[] {
  const rects: DOMRect[] = [];
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const drawn = node.parentElement?.closest(".entry-time, .cm-lp-bullet, .cm-widgetBuffer");
    if (drawn || !(node.textContent ?? "").trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
  }
  return rects;
}

/** Le bord gauche du texte de chaque rangée affichée de la ligne : un nombre par ligne à l'écran. */
function rowLefts(line: HTMLElement): number[] {
  const rects = textRects(line).sort((a, b) => a.top - b.top || a.left - b.left);
  const rows: { top: number; left: number }[] = [];
  for (const r of rects) {
    const row = rows[rows.length - 1];
    if (row && r.top - row.top < ROW_GAP) row.left = Math.min(row.left, r.left);
    else rows.push({ top: r.top, left: r.left });
  }
  return rows.map((row) => row.left);
}

/** L'écart toléré, en pixels : WebKit arrondit d'un pixel la position d'un caractère au milieu d'une rangée ; un défaut d'alignement en vaut dix ou plus. */
const TOLERANCE = 1.5;

/** Deux rectangles de texte qui diffèrent de moins que cela en hauteur sont sur la même rangée. */
const ROW_GAP = 12;

/** Position du premier caractère du texte de l'élément (après la marque et ses espaces) de la ligne du document `n`. */
function textStart(view: EditorView, n: number, prefix: RegExp): number {
  const line = view.state.doc.line(n);
  const match = prefix.exec(line.text);
  if (!match) throw new Error(`pas de marque : ${line.text}`);
  return line.from + match[0].length;
}

/**
 * Les rangées qui suivent la première commencent toutes à l'aplomb du premier caractère du texte.
 * `rows` : le nombre minimal de rangées (le texte doit vraiment passer à la ligne).
 */
function expectHanging(view: EditorView, line: HTMLElement, start: number, rows = 3) {
  const lefts = rowLefts(line);
  expect(
    lefts.length,
    `« ${line.textContent?.slice(0, 20)} » doit passer à la ligne`,
  ).toBeGreaterThanOrEqual(rows);
  const target = characterRect(view, start).left;
  for (const left of lefts.slice(1)) expect(Math.abs(left - target)).toBeLessThan(TOLERANCE);
}

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.appearance;
});

const BULLET = /^[ ]*[-*+][ ]+/;
const NUMBER = /^[ ]*\d+[.)][ ]+/;
const TASK = /^[ ]*[-*+][ ]+\[[ xX]\][ ]+/;

describe("retrait suspendu : marque de l'élément", () => {
  it("puce : la suite s'aligne sur le texte, pas sous la puce", async () => {
    const { parent, view } = mount(`- ${LONG}\n`);
    await measured();
    expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, BULLET));
  });

  it("numérotée à un chiffre et à deux chiffres, chacune à sa largeur", async () => {
    const { parent, view } = mount(`1. ${LONG}\n2. ${LONG}\n\n10. ${LONG}\n`);
    await measured();
    const lines = [...parent.querySelectorAll<HTMLElement>(".cm-line")].filter((l) =>
      l.textContent?.includes("un texte"),
    );
    expect(lines).toHaveLength(3);
    expectHanging(view, lines[0] as HTMLElement, textStart(view, 1, NUMBER));
    expectHanging(view, lines[1] as HTMLElement, textStart(view, 2, NUMBER));
    expectHanging(view, lines[2] as HTMLElement, textStart(view, 4, NUMBER));
    const [one, ten] = [lines[0], lines[2]].map((l) => rowLefts(l as HTMLElement)[1] as number);
    expect(ten as number).toBeGreaterThan(one as number);
  });

  it("case à cocher, cochée ou non : la suite s'aligne sur le texte après la case", async () => {
    const { parent, view } = mount(`- [ ] ${LONG}\n- [x] ${LONG}\n`);
    await measured();
    const lines = [...parent.querySelectorAll<HTMLElement>(".cm-line")];
    expectHanging(view, lines[0] as HTMLElement, textStart(view, 1, TASK));
    expectHanging(view, lines[1] as HTMLElement, textStart(view, 2, TASK));
  });

  it("marque suivie de plusieurs espaces : le texte commence après toutes les espaces", async () => {
    const { parent, view } = mount(`-    ${LONG}\n`);
    await measured();
    expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, BULLET));
  });

  it("texte très long sans espace : chaque rangée repart à l'aplomb du texte d'un élément court", async () => {
    const word = "abcdefghij".repeat(30);
    const { parent, view } = mount(`- court\n- ${word}\n`, 500);
    await measured();
    const short = characterRect(view, textStart(view, 1, BULLET)).left;
    const lefts = rowLefts(lineAt(parent, "abcdefghij"));
    expect(lefts.length).toBeGreaterThanOrEqual(3);
    for (const left of lefts) expect(Math.abs(left - short)).toBeLessThan(TOLERANCE);
  });

  it("ne change jamais le texte de la note", async () => {
    const note = `- ${LONG}\n  - ${LONG}\n    1. ${LONG}\n\n- [ ] ${LONG}\n> - ${LONG}\n`;
    const { editor, view } = mount(note);
    await measured();
    expect(editor.content()).toBe(note);
    expect(view.state.doc.toString()).toBe(note);
  });
});

describe("retrait suspendu : mesure répétée", () => {
  it("mesurer de nouveau une ligne ne change jamais son retrait", async () => {
    const marks = ["-", "1.", "2.", "7.", "10.", "123.", "- [ ]", "  -", "  1."];
    const { parent, view } = mount(marks.map((mark) => `${mark} ${LONG}\n\ntexte\n\n`).join(""));
    const hangs = () =>
      [...parent.querySelectorAll<HTMLElement>(".cm-line")]
        .filter((line) => line.textContent?.includes("un texte"))
        .map((line) => line.style.getPropertyValue(LIST_HANG));
    await measured();
    const first = hangs();
    expect(first).toHaveLength(marks.length);
    for (let pass = 1; pass <= 4; pass += 1) {
      view.dispatch({});
      await measured();
      expect(hangs(), `mesure ${pass + 1}`).toEqual(first);
    }
  });
});

describe("retrait suspendu : imbrication et contextes", () => {
  it("sous-éléments aux niveaux 2 et 3 : la suite reste sous leur texte", async () => {
    const note = `- niveau un ${LONG}\n  - niveau deux ${LONG}\n    - niveau trois ${LONG}\n`;
    const { parent, view } = mount(note);
    await measured();
    for (const [n, label] of [
      [1, "niveau un"],
      [2, "niveau deux"],
      [3, "niveau trois"],
    ] as const)
      expectHanging(view, lineAt(parent, label), textStart(view, n, BULLET));
    const lefts = [1, 2, 3].map((n) => characterRect(view, textStart(view, n, BULLET)).left);
    expect(lefts[1] as number).toBeGreaterThan(lefts[0] as number);
    expect(lefts[2] as number).toBeGreaterThan(lefts[1] as number);
  });

  it("numérotée imbriquée dans une puce, et case à cocher imbriquée", async () => {
    const note = `- puce ${LONG}\n  1. numérotée ${LONG}\n     - [ ] case ${LONG}\n`;
    const { parent, view } = mount(note);
    await measured();
    expectHanging(view, lineAt(parent, "puce"), textStart(view, 1, BULLET));
    expectHanging(view, lineAt(parent, "numérotée"), textStart(view, 2, NUMBER));
    expectHanging(view, lineAt(parent, "case"), textStart(view, 3, TASK));
  });

  it("liste dans une citation : la suite s'aligne sur le texte, à l'intérieur de la citation", async () => {
    const { parent, view } = mount(`> - ${LONG}\n`);
    await measured();
    const line = lineAt(parent, "un texte");
    expect(line.classList.contains("cm-lp-quote")).toBe(true);
    expectHanging(view, line, textStart(view, 1, /^>[ ]*[-*+][ ]+/));
  });

  it("à la largeur d'une fenêtre de 900 px et dans une colonne étroite", async () => {
    for (const width of [900, 380]) {
      const { parent, view } = mount(`- ${LONG}\n  - ${LONG}\n`, width);
      await measured();
      expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, BULLET));
    }
  });

  for (const appearance of ["light", "dark"]) {
    it(`thème ${appearance}`, async () => {
      document.documentElement.dataset.appearance = appearance;
      const { parent, view } = mount(`- ${LONG}\n  1. ${LONG}\n`);
      await measured();
      expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, BULLET));
    });
  }
});

describe("retrait suspendu : cas limites", () => {
  it("une ligne vide dans la liste n'a aucun retrait et la suite garde le sien", async () => {
    const { parent, view } = mount(`- premier ${LONG}\n\n- second ${LONG}\n`);
    await measured();
    const blank = parent.querySelectorAll<HTMLElement>(".cm-line")[1] as HTMLElement;
    expect(getComputedStyle(blank).paddingLeft).toBe("0px");
    expectHanging(view, lineAt(parent, "premier"), textStart(view, 1, BULLET));
    expectHanging(view, lineAt(parent, "second"), textStart(view, 3, BULLET));
  });

  it("une ligne qui n'est pas un élément de liste garde un retrait nul", async () => {
    const { parent } = mount(`un paragraphe ${LONG}\n\n\`\`\`\n- pas une liste ${LONG}\n\`\`\`\n`);
    await measured();
    for (const line of parent.querySelectorAll<HTMLElement>(".cm-line"))
      expect(getComputedStyle(line).textIndent, line.textContent ?? "").toBe("0px");
  });

  it("9. devient 10. en écrivant : la suite se décale d'un chiffre", async () => {
    const { parent, view } = mount(`9. ${LONG}\n`);
    await measured();
    const before = rowLefts(lineAt(parent, "un texte"))[1] as number;
    expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, NUMBER));
    view.dispatch({ changes: { from: 0, insert: "1" } });
    await measured();
    const after = rowLefts(lineAt(parent, "un texte"))[1] as number;
    expect(after).toBeGreaterThan(before);
    expectHanging(view, lineAt(parent, "un texte"), textStart(view, 1, NUMBER));
  });

  it("retirer la marque rend à la ligne son retrait nul", async () => {
    const { parent, view } = mount(`- ${LONG}\n`);
    await measured();
    view.dispatch({ changes: { from: 0, to: 2 } });
    await measured();
    const line = lineAt(parent, "un texte");
    expect(getComputedStyle(line).paddingLeft).toBe("0px");
    expect(getComputedStyle(line).textIndent).toBe("0px");
    for (const left of rowLefts(line)) expect(left).toBeCloseTo(rowLefts(line)[0] as number, 0);
  });

  it("curseur dans la marque : la syntaxe est visible et la suite reste alignée sur le texte", async () => {
    const { parent, view } = mount(`- ${LONG}\n  - [ ] ${LONG}\n  1. ${LONG}\n`);
    view.focus();
    for (const n of [1, 2, 3]) {
      view.dispatch({ selection: { anchor: view.state.doc.line(n).from + 1 } });
      await measured();
      const line = [...parent.querySelectorAll<HTMLElement>(".cm-line")][n - 1] as HTMLElement;
      expect(line.textContent?.startsWith(view.state.doc.line(n).text.slice(0, 4))).toBe(true);
      expectHanging(view, line, textStart(view, n, n === 3 ? NUMBER : n === 2 ? TASK : BULLET));
    }
  });
});

describe("retrait suspendu : cahier de recherche", () => {
  const NOTEBOOK =
    "---\ntype: cahier-de-recherche\n---\n# Levures\n\n## 2026\n\n### Novembre\n\n#### Vendredi 20\n\n" +
    `- 10:12 - Premier essai ${LONG}\n` +
    `  - sous-puce ${LONG}\n` +
    `    - sous-sous-puce ${LONG}\n` +
    `  - [ ] case ${LONG}\n` +
    `  1. numérotée ${LONG}\n` +
    "- 11:30 - Deuxième essai.\n";

  it("les sous-puces d'une entrée : la suite reste sous leur texte, dans le retrait de l'entrée", async () => {
    const { parent, view } = mount(NOTEBOOK, 700, true);
    await entriesShown();
    await measured();
    const starts = new Map<string, number>();
    for (let n = 1; n <= view.state.doc.lines; n++) {
      const text = view.state.doc.line(n).text;
      const mark = /^ {2}( *)(?:[-*+]|\d+\.)[ ]+(?:\[[ xX]\][ ]+)?/.exec(text);
      const label = /(sous-sous-puce|sous-puce|case|numérotée)/.exec(text)?.[1];
      if (mark && label) starts.set(label, view.state.doc.line(n).from + mark[0].length);
    }
    expect(starts.size).toBeGreaterThanOrEqual(4);
    for (const [label, start] of starts) expectHanging(view, lineAt(parent, label), start);
  });

  it("la première ligne d'une entrée garde son retrait suspendu : l'heure sort du retrait du texte", async () => {
    const { parent, view } = mount(NOTEBOOK, 700, true);
    await entriesShown();
    await measured();
    const first = lineAt(parent, "Premier essai");
    const time = first.querySelector(".entry-time") as HTMLElement;
    const lefts = rowLefts(first);
    expect(lefts.length).toBeGreaterThanOrEqual(3);
    // Les rangées suivantes commencent à l'aplomb du texte qui suit l'heure.
    const textLeft = time.getBoundingClientRect().right;
    for (const left of lefts.slice(1)) expect(Math.abs(left - textLeft)).toBeLessThan(TOLERANCE);
    expect(view.state.doc.toString()).toBe(NOTEBOOK);
  });
});
