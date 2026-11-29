import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import * as bridge from "./index";

afterEach(() => clearMocks());

describe("pont vers Rust : la langue de travail (fiche 0119)", () => {
  it("dit à Rust la langue de l'interface et rend celle qu'il a prise", async () => {
    const calls: { command: string; args: unknown }[] = [];
    mockIPC((command, args) => {
      calls.push({ command, args });
      return "fr";
    });
    expect(await bridge.setWorkingLanguage("de")).toBe("fr");
    expect(calls).toEqual([{ command: "set_working_language", args: { language: "de" } }]);
  });

  it("demande à Rust les noms du journal", async () => {
    const calls: { command: string; args: unknown }[] = [];
    mockIPC((command, args) => {
      calls.push({ command, args });
      return ["Journal"];
    });
    expect(await bridge.journalNames()).toEqual(["Journal"]);
    expect(calls).toEqual([{ command: "journal_names", args: {} }]);
  });
});
