import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { afterEach, describe, expect, it, vi } from "vitest";
import readerUrl from "../../../test-support/essai/lecteur.pdf?url";
import "../../theme.css";
import { createEditor } from "../editor";
import { pdfLines } from "./pdf-block";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

/** Donne le focus à l'éditeur ; CodeMirror prévient ses extensions du changement de focus un instant plus tard. */
async function focusOn(view: EditorView) {
  view.focus();
  await vi.waitFor(() => expect(view.hasFocus).toBe(true));
  await new Promise((resolve) => setTimeout(resolve, 50));
}

const PDF = "[Billet.pdf](n.assets/Billet.pdf)";

function linesOf(text: string) {
  const state = EditorState.create({
    doc: text,
    extensions: [markdown({ base: markdownLanguage })],
  });
  return pdfLines(state);
}

describe("les lignes qui ne portent qu'un lien vers un PDF", () => {
  it("reconnaît un lien, une image, une cible entre chevrons ou encodée", () => {
    const text = `${PDF}\n![Plan](n.assets/plan.PDF)\n[x](<n.assets/a b.pdf>)\n[y](n.assets/a%20b.pdf)`;
    expect(linesOf(text).map(({ target, name }) => [target, name])).toEqual([
      ["n.assets/Billet.pdf", "Billet.pdf"],
      ["n.assets/plan.PDF", "Plan"],
      ["n.assets/a b.pdf", "x"],
      ["n.assets/a%20b.pdf", "y"],
    ]);
  });

  it("donne les positions de la ligne entière, et le nom du fichier quand le texte est vide", () => {
    const text = `Avant\n  ![](n.assets/Rapport%20final.pdf)  \nAprès`;
    expect(linesOf(text)).toEqual([
      { from: 6, to: 43, target: "n.assets/Rapport%20final.pdf", name: "Rapport final.pdf" },
    ]);
  });

  it("garde un nom de fichier mal encodé tel quel", () => {
    expect(linesOf("[](n.assets/100%.pdf)")[0]?.name).toBe("100%.pdf");
  });

  it("ignore un lien dans une phrase, une liste, une citation, ou suivi d'un autre lien", () => {
    expect(linesOf(`Voir ${PDF}`)).toEqual([]);
    expect(linesOf(`${PDF} et la suite`)).toEqual([]);
    expect(linesOf(`- ${PDF}`)).toEqual([]);
    expect(linesOf(`> ${PDF}`)).toEqual([]);
    expect(linesOf(`${PDF}[b](n.assets/b.pdf)`)).toEqual([]);
  });

  it("ignore une adresse web, un autre type de fichier, une référence et un bloc de code", () => {
    expect(linesOf("[a](https://exemple.fr/a.pdf)")).toEqual([]);
    expect(linesOf("[a](mailto:a.pdf)")).toEqual([]);
    expect(linesOf("[a](n.assets/a.png)")).toEqual([]);
    expect(linesOf("[a][ref]\n\n[ref]: n.assets/a.pdf")).toEqual([]);
    expect(linesOf("```\n[a](n.assets/a.pdf)\n```")).toEqual([]);
    expect(linesOf("[a](n.assets/a.pdfx)")).toEqual([]);
  });
});

/** Un éditeur avec la note ; `resolve` donne l'adresse chargeable d'une cible. */
function mount(
  content: string,
  resolve: (target: string) => string = () => readerUrl,
  withActions = true,
) {
  const parent = document.createElement("div");
  parent.style.cssText = "width:700px";
  document.body.replaceChildren(parent);
  const opened: string[] = [];
  const editor = createEditor(parent, () => {}, {
    resolveImage: resolve,
    ...(withActions
      ? {
          attachmentActions: {
            attach: () => Promise.resolve(null),
            open: (t: string) => opened.push(t),
          },
        }
      : {}),
  });
  editor.show(content);
  const view = EditorView.findFromDOM(
    parent.querySelector(".cm-editor") as HTMLElement,
  ) as EditorView;
  const readers = () => [...parent.querySelectorAll<HTMLElement>(".pdf-reader")];
  return { editor, view, opened, readers, parent };
}

describe("le lecteur dans la note", () => {
  it("remplace la ligne du lien par le lecteur, qui montre la première page", async () => {
    const { view, readers, parent } = mount(`# Note\n\n${PDF}\n\nFin`);
    expect(readers()).toHaveLength(1);
    expect(readers()[0]?.getAttribute("aria-label")).toBe("Lecteur de PDF : Billet.pdf");
    await vi.waitFor(() => expect(parent.querySelector(".pdf-reader canvas")).not.toBeNull(), {
      timeout: 20_000,
    });
    expect(view.state.doc.toString()).toBe(`# Note\n\n${PDF}\n\nFin`);
    expect(parent.textContent).not.toContain("n.assets");
  });

  it("laisse le lien tel quel dans une phrase", () => {
    const { readers, parent } = mount(`Voir ${PDF} demain`);
    expect(readers()).toHaveLength(0);
    expect(parent.textContent).toContain("Billet.pdf");
  });

  it("ne montre rien pour une cible sans adresse chargeable", () => {
    const { readers } = mount(PDF, () => "");
    expect(readers()).toHaveLength(0);
  });

  it("n'existe pas sans de quoi ouvrir un fichier", () => {
    const { readers } = mount(PDF, undefined, false);
    expect(readers()).toHaveLength(0);
  });

  it("montre le Markdown de la ligne où l'on écrit, et le lecteur dès qu'on la quitte", async () => {
    const { view, readers } = mount(`${PDF}\n\nfin`);
    await focusOn(view);
    view.dispatch({ selection: { anchor: 3 } });
    expect(readers()).toHaveLength(0);
    expect(view.contentDOM.textContent).toContain("Billet.pdf](n.assets/Billet.pdf)");
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    expect(readers()).toHaveLength(1);
  });

  it("montre le lecteur quand l'éditeur n'a pas le focus, même curseur sur la ligne", async () => {
    const { view, readers } = mount(`${PDF}\n\nfin`);
    await focusOn(view);
    view.dispatch({ selection: { anchor: 3 } });
    expect(readers()).toHaveLength(0);
    view.contentDOM.blur();
    await vi.waitFor(() => expect(readers()).toHaveLength(1));
  });

  it("une sélection qui touche la ligne montre aussi son Markdown", async () => {
    const { view, readers } = mount(`${PDF}\n\nfin`);
    await focusOn(view);
    view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
    expect(readers()).toHaveLength(0);
  });

  it("garde le même lecteur (page, zoom) quand on écrit ailleurs dans la note", async () => {
    const { view, readers, parent } = mount(`début\n\n${PDF}\n\nfin`);
    const before = readers()[0] as HTMLElement;
    await vi.waitFor(() => expect(parent.querySelector(".pdf-reader canvas")).not.toBeNull(), {
      timeout: 20_000,
    });
    view.dispatch({ changes: { from: 0, insert: "un mot de plus " } });
    expect(readers()[0]).toBe(before);
    expect(before.querySelector("canvas")).not.toBeNull();
  });

  it("retire le lecteur quand on efface la ligne", () => {
    const { view, readers } = mount(`${PDF}\n\nfin`);
    view.dispatch({ changes: { from: 0, to: PDF.length + 2 } });
    expect(readers()).toHaveLength(0);
    expect(view.state.doc.toString()).toBe("fin");
  });

  it("« Ouvrir dans l'application par défaut » ouvre la cible telle qu'elle est écrite", () => {
    const { readers, opened } = mount(`[Billet](<n.assets/a b.pdf>)`);
    (
      readers()[0]?.querySelector(
        'button[aria-label="Ouvrir dans l\'application par défaut"]',
      ) as HTMLElement
    ).click();
    expect(opened).toEqual(["n.assets/a b.pdf"]);
  });

  it("un fichier introuvable : le lecteur le dit, la note reste lisible", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));
    const { readers } = mount(PDF);
    await vi.waitFor(() => expect(readers()[0]?.textContent).toContain("introuvable"), {
      timeout: 20_000,
    });
  });

  it("le lecteur reçoit ses clics : le curseur de l'éditeur ne bouge pas", async () => {
    const { view, readers, parent } = mount(`${PDF}\n\nfin`);
    await vi.waitFor(() => expect(parent.querySelector(".pdf-reader canvas")).not.toBeNull(), {
      timeout: 20_000,
    });
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    (
      readers()[0]?.querySelector('button[aria-label="Page suivante"]') as HTMLElement
    ).dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    expect(view.state.selection.main.head).toBe(view.state.doc.length);
    expect(readers()).toHaveLength(1);
  });
});
