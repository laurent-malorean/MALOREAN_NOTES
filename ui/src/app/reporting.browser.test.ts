import { describe, expect, it } from "vitest";
import {
  fakeColumns,
  fakePane,
  recordedScreen,
  workspaceScreen,
} from "../../test-support/app-fixture";
import type { ReportingSettingsItem, WeeklyReportingItem } from "../bridge";
import { columnsStarted, noteOpened } from "../state/columns";
import { welcome } from "../state/screen";
import { createReporting } from "./reporting";

const WEEK = "agenda52/2026/49-30Nov-06Dec.md";

function setup(created = true) {
  const log: string[] = [];
  const settings: ReportingSettingsItem = {
    folder: "agenda52",
    weekStart: "monday",
    activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  };
  const { screen } = recordedScreen(workspaceScreen());
  const columns = fakeColumns(["a.md"].reduce(noteOpened, columnsStarted));
  const pane = fakePane("a.md");
  columns.panes.set(columns.columns().active, pane);
  const reporting = createReporting({
    backend: {
      openWeeklyReporting: async () => {
        log.push("reporting de la semaine");
        return {
          path: WEEK,
          year: 2026,
          number: 49,
          firstDay: "2026-11-30",
          lastDay: "2026-12-06",
          created,
        } satisfies WeeklyReportingItem;
      },
      reportingSettings: async () => settings,
      setReportingSettings: async (next) => (log.push(`réglages ${JSON.stringify(next)}`), null),
    },
    screen,
    columns: columns.open,
    workspace: {
      refreshFolders: async () => void log.push("dossiers"),
      refreshList: async () => void log.push("liste"),
    },
    run: (action) => void action,
  });
  const tabs = () => columns.columns().list[0]?.tabs.map((tab) => tab.note);
  return { reporting, log, screen, pane, tabs };
}

describe("reporting de la semaine : la commande", () => {
  it("ouvre le reporting de la semaine dans un nouvel onglet de la colonne active, et rafraîchit la liste s'il vient d'être créé", async () => {
    const r = setup(true);
    await r.reporting.open();
    expect(r.log).toEqual(["reporting de la semaine", "dossiers", "liste"]);
    expect(r.tabs()).toEqual(["a.md", WEEK]);
    expect(r.pane.editor.focus).toHaveBeenCalled();
  });

  it("n'a rien à rafraîchir quand le reporting existait déjà", async () => {
    const r = setup(false);
    await r.reporting.open();
    expect(r.log).toEqual(["reporting de la semaine"]);
    expect(r.tabs()).toEqual(["a.md", WEEK]);
  });

  it("n'ouvre rien sans espace de travail", async () => {
    const r = setup();
    r.screen.show(welcome);
    await r.reporting.open();
    expect(r.log).toEqual([]);
    expect(r.tabs()).toEqual(["a.md"]);
  });

  it("ouvre l'onglet déjà ouvert au lieu d'en ajouter un", async () => {
    const r = setup(false);
    await r.reporting.open();
    await r.reporting.open();
    expect(r.tabs()).toEqual(["a.md", WEEK]);
  });
});

describe("reporting de la semaine : les réglages", () => {
  it("n'ont aucune partie sans espace de travail", () => {
    const r = setup();
    r.screen.show(welcome);
    expect(r.reporting.settingsGroups()).toEqual([]);
  });

  it("ont leur partie, remplie des réglages gardés par Rust, et chaque changement leur est renvoyé", async () => {
    const r = setup();
    const [group] = r.reporting.settingsGroups();
    await new Promise((resolve) => setTimeout(resolve));
    const week = group?.querySelector<HTMLSelectElement>("select[name=reportingWeekStart]");
    expect(week?.value).toBe("monday");
    if (week === null || week === undefined) throw new Error("champ introuvable");
    week.value = "sunday";
    week.dispatchEvent(new Event("change"));
    expect(r.log).toEqual([
      'réglages {"folder":"agenda52","weekStart":"sunday","activeDays":["monday","tuesday","wednesday","thursday","friday"]}',
    ]);
  });
});
