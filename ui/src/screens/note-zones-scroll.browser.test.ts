// Le défilement du texte dans la colonne à deux zones (`doc/developpement/design-system.md` § 5.6) : un saut d'un coup au
// bas d'une note longue va jusqu'au bout. Une règle `@container` dont le conteneur entoure l'éditeur ramenait WebKit, à la
// mise en page suivante, à une hauteur de défilement périmée (le saut s'arrêtait vers les deux tiers du texte).
import { EditorView } from "@codemirror/view";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createEditor } from "../editor/editor";
import type { Columns } from "../state/columns";
import { type ColumnParts, createColumnsView } from "./columns-view";
import "../theme.css";
import "../style.css";

const noop = () => {};
const LONG = `# Lundi\n${Array.from({ length: 80 }, (_, i) => `ligne ${i}`).join("\n")}\nfin`;

/** Une colonne de `width` sur `height` points, le vrai éditeur (avec `text`) dans sa zone du texte, le panneau montré ou caché. */
function mount(width: number, height: number, panelShown: boolean, text = LONG) {
  const main = document.createElement("main");
  main.className = "editor";
  main.style.width = `${width}px`;
  main.style.height = `${height}px`;
  const container = document.createElement("div");
  container.className = "columns";
  main.append(container);
  document.body.replaceChildren(main);
  let parts: ColumnParts | null = null;
  const view = createColumnsView(container, {
    created: (_, created) => (parts = created),
    ...{ removed: noop, activate: noop, split: noop, resize: noop, activateTab: noop },
    ...{ closeTab: noop, closeOtherTabs: noop, closeColumnTabs: noop, placeTab: noop },
    ...{ printNote: noop, copyNote: noop, copyMarkdown: noop, showHistory: noop },
    ...{ dropTab: noop, command: noop },
  });
  const columns: Columns = {
    list: [{ id: 0, tabs: [], activeTab: null, width: 1 }],
    active: 0,
    nextId: 1,
  };
  view.render(columns);
  const shown = parts as unknown as Required<ColumnParts>;
  shown.annotations.hidden = !panelShown;
  const editor = createEditor(shown.text, () => {});
  editor.show(text);
  const found = EditorView.findFromDOM(shown.text.querySelector(".cm-editor") as HTMLElement);
  if (!found) throw new Error("éditeur introuvable");
  return found;
}

/** Laisse passer deux images : la mise en page et la mesure de l'éditeur qui suivent un défilement. */
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

afterEach(() => document.body.replaceChildren());
afterAll(() => page.viewport(1100, 700));

describe("un saut d'un coup au bas d'une note longue dans la colonne à deux zones", () => {
  // Les trois tailles de fenêtre du référentiel : colonne de 430 (bande), 620 et 1 020 (côte à côte).
  for (const [window, column, height] of [
    [[900, 600], 430, 540],
    [[1100, 700], 620, 640],
    [[1500, 900], 1020, 840],
  ] as const) {
    for (const panelShown of [true, false]) {
      it(`fenêtre ${window.join(" × ")}, panneau ${panelShown ? "montré" : "caché"} : va jusqu'au bout du texte`, async () => {
        await page.viewport(window[0], window[1]);
        const view = mount(column, height, panelShown);
        await frames();
        const scroller = view.scrollDOM;
        scroller.scrollTop = scroller.scrollHeight;
        await frames();
        await frames();
        expect(scroller.scrollTop + scroller.clientHeight).toBeGreaterThanOrEqual(
          scroller.scrollHeight - 1,
        );
        expect(scroller.textContent).toContain("fin");
      });
    }
  }

  // Aller au passage, la recherche dans la note, le plan et le retour par « ← » font défiler l'éditeur jusqu'à une
  // position : le même saut, demandé à CodeMirror.
  it("la fin du texte montrée par l'éditeur (aller au passage, plan, recherche, liens) est à l'écran", async () => {
    await page.viewport(1100, 700);
    const view = mount(620, 640, true);
    await frames();
    const end = view.state.doc.length;
    view.dispatch({
      selection: { anchor: end },
      effects: EditorView.scrollIntoView(end, { y: "center" }),
    });
    await frames();
    await frames();
    const scroller = view.scrollDOM;
    expect(scroller.scrollTop + scroller.clientHeight).toBeGreaterThanOrEqual(
      scroller.scrollHeight - 1,
    );
    const line = [...scroller.querySelectorAll(".cm-line")].find(
      (element) => element.textContent === "fin",
    );
    expect(line).toBeDefined();
    const shown = (line as HTMLElement).getBoundingClientRect();
    expect(shown.bottom).toBeLessThanOrEqual(scroller.getBoundingClientRect().bottom);
  });
});

// Diviser une colonne ou réduire la fenêtre fait passer la colonne de « côte à côte » à « en bande ». Entre les deux,
// le temps d'une mise en page, la zone du texte est presque nulle ; l'éditeur, qui vient d'être mis à jour, ignore le
// changement de taille qui suit et gardait des hauteurs de lignes estimées pour cette largeur nulle : une note longue
// devenait trois fois trop haute et ses lignes n'étaient plus dessinées où elles sont.
describe("la colonne qui passe de côte à côte à en bande", () => {
  it("garde à l'éditeur les hauteurs de ses lignes", async () => {
    await page.viewport(1100, 700);
    const wide = LONG.replaceAll("ligne", "ligne d'une note longue,");
    const view = mount(1020, 640, true, wide);
    view.dispatch({ selection: { anchor: view.state.doc.line(30).from } });
    await frames();
    await new Promise((resolve) => setTimeout(resolve, 20));
    (document.querySelector("main") as HTMLElement).style.width = "300px";
    view.dispatch({ selection: { anchor: view.state.doc.line(31).from } });
    await frames();
    await frames();
    expect(view.contentHeight).toBeLessThan(view.state.doc.lines * view.defaultLineHeight * 1.5);
  });
});
