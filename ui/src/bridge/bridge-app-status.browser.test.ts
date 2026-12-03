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

describe("pont vers Rust : ce que l'application dit d'elle-même (fiche 0153)", () => {
  it("lit les avertissements du moment", async () => {
    const warnings = { indexToRebuild: true, preferencesSetAside: false };
    const calls = recordCalls(warnings);
    expect(await bridge.appWarnings()).toEqual(warnings);
    expect(calls).toEqual([{ command: "app_warnings", args: {} }]);
  });

  it("lit la version et le commit dont l'application est construite (fiche 0164)", async () => {
    const build = { version: "1.2.3", commit: "0aa67dc2e1ab", modified: false };
    const calls = recordCalls(build);
    expect(await bridge.appBuildInfo()).toEqual(build);
    expect(calls).toEqual([{ command: "app_build_info", args: {} }]);
  });

  it("lit le dossier du journal technique et l'ouvre", async () => {
    const calls = recordCalls("/Users/moi/Library/Application Support/net.malorean.notes/logs");
    expect(await bridge.technicalLogFolder()).toBe(
      "/Users/moi/Library/Application Support/net.malorean.notes/logs",
    );
    await bridge.openTechnicalLogFolder();
    expect(calls).toEqual([
      { command: "technical_log_folder", args: {} },
      { command: "open_technical_log_folder", args: {} },
    ]);
  });
});
