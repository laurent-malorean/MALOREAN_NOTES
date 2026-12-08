import { describe, expect, it } from "vitest";
import {
  fakeColumns,
  fakePane,
  recordedScreen,
  settle,
  workspaceScreen,
} from "../../test-support/app-fixture";
import { columnsStarted, noteOpened } from "../state/columns";
import { createWorkspaceContents } from "./workspace-contents";

function setup() {
  const log: string[] = [];
  const { screen } = recordedScreen(workspaceScreen());
  const columns = fakeColumns(["a.md"].reduce(noteOpened, columnsStarted));
  columns.panes.set(columns.columns().active, fakePane("a.md"));
  const storage = localStorage;
  const contents = createWorkspaceContents({
    backend: {
      listAllNotes: async () => [],
      createNoteFromTemplate: async () => ({ path: "x.md" }) as never,
      createDailyNote: async () => ({ path: "j.md" }) as never,
      templatesFolder: async () => (log.push("dossier des modèles"), null),
      setTemplatesFolder: async () => null,
      importTemplatesFolders: async () => 0,
      errorMessage: (error) => String(error),
      openWeeklyReporting: async () => {
        log.push("reporting de la semaine");
        return {
          path: "agenda52/2026/49.md",
          year: 2026,
          number: 49,
          firstDay: "2026-11-30",
          lastDay: "2026-12-06",
          created: false,
        };
      },
      reportingSettings: async () => (
        log.push("réglages du reporting"),
        {
          folder: "agenda52",
          weekStart: "monday",
          activeDays: ["monday"],
        }
      ),
      setReportingSettings: async () => null,
    },
    storage,
    screen,
    columns: columns.open,
    workspace: {
      path: () => "/Notes",
      refreshFolders: async () => undefined,
      refreshList: async () => undefined,
      refreshTags: async () => undefined,
    },
    picker: document.createElement("dialog"),
    show: () => undefined,
    run: (action) => void action,
  });
  return { contents, log };
}

describe("les contenus que l'espace de travail crée d'un geste", () => {
  it("les modèles, le journal et le reporting ont chacun leur rubrique des réglages", async () => {
    const { contents, log } = setup();
    expect(contents.templates.settingsGroups()).toHaveLength(1);
    expect(contents.journal.settingsGroups().length).toBeGreaterThan(0);
    expect(contents.reporting.settingsGroups().length).toBeGreaterThan(0);
    await settle();
    expect(log).toContain("dossier des modèles");
    expect(log).toContain("réglages du reporting");
  });

  it("le reporting s'ouvre par le pont qu'on lui a donné", async () => {
    const { contents, log } = setup();
    await contents.reporting.open();
    expect(log).toContain("reporting de la semaine");
  });
});
