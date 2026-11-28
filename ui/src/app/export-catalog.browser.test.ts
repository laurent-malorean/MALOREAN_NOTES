import { afterEach, describe, expect, it } from "vitest";
import { fakeColumns } from "../../test-support/app-fixture";
import { setLanguage, useCatalog } from "../i18n";
import { createLayout } from "../screens/layout";
import { columnsStarted, noteOpened } from "../state/columns";
import { createExport } from "./export";
import { copyMarkdown } from "./note-copy";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function picker(): HTMLDialogElement {
  const layout = createLayout(document.createElement("div"));
  document.body.replaceChildren(layout.picker);
  const columns = fakeColumns(noteOpened(columnsStarted, "voyage.md"));
  const exporting = createExport({
    backend: {} as never,
    columns: columns.open,
    workspacePath: () => "/Notes",
    picker: layout.picker,
    sheet: layout.printSheet,
    storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    show: () => undefined,
    run: () => undefined,
  });
  exporting.exportNote();
  const input = layout.picker.querySelector("input") as HTMLInputElement;
  input.value = "rien";
  input.dispatchEvent(new Event("input"));
  return layout.picker;
}

async function copied(): Promise<string[]> {
  const columns = fakeColumns(noteOpened(columnsStarted, "voyage.md"));
  const shown: string[] = [];
  copyMarkdown(
    {
      backend: {
        readNote: async (path: string) => ({ path, content: "# V", title: "V", fingerprint: "f" }),
        copyPlainText: async () => null,
      },
      columns: columns.open,
      show: (message) => shown.push(message),
      run: (action) => void action,
    },
    "voyage.md",
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  return shown;
}

describe("l'export lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", async () => {
    const dialog = picker();
    expect(dialog.getAttribute("aria-label")).toBe("Exporter");
    expect(dialog.querySelector("input")?.placeholder).toBe("Format");
    expect(dialog.textContent).toContain("Aucun format ne correspond");
    expect(await copied()).toEqual(["Markdown copié"]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", async () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/export.ftl": [
        "export-titre = Export",
        "export-aucun-format = No format matches",
        "export-markdown-copie = Markdown copied",
      ].join("\n"),
    });
    setLanguage("en");
    const dialog = picker();
    expect(dialog.getAttribute("aria-label")).toBe("Export");
    expect(dialog.querySelector("input")?.placeholder).toBe("Format");
    expect(dialog.textContent).toContain("No format matches");
    expect(await copied()).toEqual(["Markdown copied"]);
  });
});
