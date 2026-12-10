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

describe("pont vers Rust : l'IN/OUT", () => {
  it("lit et choisit les réglages, lit une période ou l'année en cours", async () => {
    const calls = recordCalls(null);
    const settings = { active: true, weights: { small: 1, medium: 3, large: 10 } };
    await bridge.inOutSettings();
    await bridge.setInOutSettings(settings);
    await bridge.readInOut({ kind: "rolling", months: 3 });
    await bridge.readInOut(null);
    expect(calls).toEqual([
      { command: "in_out_settings", args: {} },
      { command: "set_in_out_settings", args: { settings } },
      { command: "read_in_out", args: { period: { kind: "rolling", months: 3 } } },
      { command: "read_in_out", args: { period: null } },
    ]);
  });

  it("ajoute, modifie et supprime un IN ou un OUT", async () => {
    const calls = recordCalls(null);
    const draft = {
      title: "Lire",
      kind: "in" as const,
      size: "small" as const,
      month: 11,
      year: 2026,
      link: null,
      text: "",
    };
    await bridge.addInOrOut(draft);
    await bridge.changeInOrOut("in-out/lire.md", draft);
    await bridge.deleteInOrOut("in-out/lire.md");
    expect(calls).toEqual([
      { command: "add_in_or_out", args: { draft } },
      { command: "change_in_or_out", args: { path: "in-out/lire.md", draft } },
      { command: "delete_in_or_out", args: { path: "in-out/lire.md" } },
    ]);
  });
});
