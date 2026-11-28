import { EditorView } from "@codemirror/view";
import { describe, expect, it, vi } from "vitest";
import { fakeBackend } from "../../test-support/pane-fixture";
import { LINK_CHECK_DELAY_MS } from "../editor/links/link-status";
import { createPane, type PaneLinks } from "./note-pane";
import { createSharedNotes } from "./shared-notes";

const NOTE =
  "---\ntype: cahier-de-recherche\n---\n# Cahier de recherche\n\nvoir [[Cahier de recherche#0003]]\n";

/** Une colonne qui garde ce qu'elle annonce pour les liens : le lien ouvert et les liens demandés à Rust. */
function mount() {
  const element = document.createElement("section");
  const backlinks = document.createElement("nav");
  const related = document.createElement("nav");
  element.append(backlinks, related);
  document.body.replaceChildren(element);
  const fake = fakeBackend({ "Labo/cahier-2.md": NOTE });
  const ignore = () => {};
  const opened: [string, boolean, string | null][] = [];
  const resolve = vi.fn<PaneLinks["resolve"]>(async () => []);
  const shared = createSharedNotes({
    backend: fake.backend,
    events: { saved: ignore, titled: ignore, deleted: ignore, error: ignore },
  });
  const pane = createPane(
    { element, backlinks, related },
    {
      backend: fake.backend,
      shared,
      events: {
        openNote: ignore,
        openLink: (title, inNewTab, from) => opened.push([title, inNewTab, from]),
        error: ignore,
      },
      links: { contents: async () => [], row: () => ({ label: "" }), resolve },
      resolveImage: (src) => src,
    },
  );
  const view = () => EditorView.findFromDOM(element.querySelector(".cm-editor") as HTMLElement);
  return { pane, opened, resolve, view };
}

describe("colonne : les liens écrits dans la note montrée", () => {
  it("annonce la note où le lien est écrit quand on l'ouvre, pour qu'un nom partagé la vise elle-même", async () => {
    const m = mount();
    await m.pane.load("Labo/cahier-2.md");
    m.view()?.dispatch({ selection: { anchor: NOTE.indexOf("#0003") } });
    m.pane.editor.openLinkAtCursor();
    expect(m.opened).toEqual([["Cahier de recherche#0003", false, "Labo/cahier-2.md"]]);
  });

  it("demande à Rust ce que désignent les liens de la note montrée, en disant laquelle", async () => {
    const m = mount();
    await m.pane.load("Labo/cahier-2.md");
    await vi.waitFor(
      () =>
        expect(m.resolve).toHaveBeenCalledWith(["Cahier de recherche#0003"], "Labo/cahier-2.md"),
      { timeout: LINK_CHECK_DELAY_MS * 10 },
    );
  });
});
