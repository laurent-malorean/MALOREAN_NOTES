import { describe, expect, it } from "vitest";
import { annotationsOf } from "../../test-support/annotations-read";
import { fakeColumns, settle } from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { columnsStarted, noteOpened } from "../state/columns";
import { createNoteActions } from "./note-actions";

function setup(content = "# Voyage") {
  const log: string[] = [];
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const layout = createLayout(root);
  const columns = fakeColumns(noteOpened(columnsStarted, "Travail/voyage.md"));
  const actions = createNoteActions({
    backend: {
      readNote: async (path) => ({ path, content, title: "Voyage", fingerprint: "f" }),
      readAnnotations: async (text) => annotationsOf(text),
      chooseExportFile: async () => null,
      exportMarkdown: async () => null,
      exportPdf: async () => null,
      printPage: async () => null,
      copyRichText: async () => null,
      copyPlainText: async (text) => (log.push(`copié ${text}`), null),
      fileAddress: (path) => path,
      listVersions: async (path) => (log.push(`versions ${path}`), []),
      compareVersion: async () => [],
      restoreVersion: async () => ({ path: "", content: "", title: "", fingerprint: "" }),
      renameNote: async () => ({}) as never,
      errorMessage: (error) => String(error),
    },
    columns: columns.open,
    recent: { moved: () => undefined },
    workspace: {
      path: () => "/Notes",
      refreshList: async () => undefined,
      refreshFolders: async () => undefined,
    },
    layout,
    storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    show: (message) => void log.push(`message ${message}`),
    error: () => undefined,
    run: (action) => void action,
  });
  return { actions, log };
}

describe("les actions du menu d'une note", () => {
  it("l'export copie le Markdown de la note lue par le pont donné", async () => {
    const { actions, log } = setup("# Voyage");
    actions.exporting.copyMarkdown("Travail/voyage.md");
    await settle();
    expect(log).toContain("copié # Voyage");
  });

  it("l'historique liste les versions de la note par le pont donné", async () => {
    const { actions, log } = setup();
    actions.history.show("Travail/voyage.md");
    await settle();
    expect(log).toContain("versions Travail/voyage.md");
  });

  it("le renommage est offert pour une note simple, lue par le pont donné", async () => {
    const { actions } = setup("# Voyage");
    expect(await actions.renaming.available("Travail/voyage.md")).toBe(true);
  });
});
