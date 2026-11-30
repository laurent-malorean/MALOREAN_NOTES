import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import * as bridge from "./index";

interface Call {
  readonly command: string;
  readonly args: unknown;
}

function recordCalls(answer: unknown = null): Call[] {
  const calls: Call[] = [];
  mockIPC((command, args) => {
    calls.push({ command, args });
    return answer;
  });
  return calls;
}

afterEach(() => clearMocks());

const SETTINGS = {
  folder: "agenda52",
  weekStart: "monday",
  activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
};

describe("pont vers Rust : le reporting de la semaine", () => {
  it("lit et choisit les réglages de l'espace de travail ouvert", async () => {
    const calls = recordCalls(SETTINGS);
    expect(await bridge.reportingSettings()).toEqual(SETTINGS);
    await bridge.setReportingSettings(SETTINGS);
    expect(calls).toEqual([
      { command: "reporting_settings", args: {} },
      { command: "set_reporting_settings", args: { settings: SETTINGS } },
    ]);
  });

  it("ouvre le reporting de la semaine d'aujourd'hui", async () => {
    const week = {
      path: "agenda52/2026/49-30Nov-06Dec.md",
      year: 2026,
      number: 49,
      firstDay: "2026-11-30",
      lastDay: "2026-12-06",
      created: true,
    };
    const calls = recordCalls(week);
    expect(await bridge.openWeeklyReporting()).toEqual(week);
    expect(calls).toEqual([{ command: "open_weekly_reporting", args: {} }]);
  });
});
