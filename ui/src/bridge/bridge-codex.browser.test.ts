import { emit } from "@tauri-apps/api/event";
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

describe("pont vers Rust : Codex (fiche 0176)", () => {
  it("lit l'état et les modèles de Codex", async () => {
    const calls = recordCalls([{ id: "gpt-5.5", label: "GPT-5.5" }]);
    await bridge.codexStatus();
    expect(await bridge.codexModels()).toEqual([{ id: "gpt-5.5", label: "GPT-5.5" }]);
    expect(calls).toEqual([
      { command: "codex_status", args: {} },
      { command: "codex_models", args: {} },
    ]);
  });

  it("envoie un message avec ses réglages, et arrête le tour", async () => {
    const calls = recordCalls(null);
    await bridge.sendToCodex("Bonjour", "fil-1", { model: "gpt-5.5", effort: "low" }, true);
    await bridge.stopCodex();
    expect(calls).toEqual([
      {
        command: "send_to_codex",
        args: {
          message: "Bonjour",
          conversation: "fil-1",
          settings: { model: "gpt-5.5", effort: "low" },
          changesAllowed: true,
        },
      },
      { command: "stop_codex", args: {} },
    ]);
  });

  it("transmet chaque événement de Codex annoncé par Rust", async () => {
    mockIPC(() => null, { shouldMockEvents: true });
    const received: string[] = [];
    await bridge.onCodexEvent((event) => received.push(event.kind));
    await emit("codex-event", { kind: "changedNote", path: "plan.md" });
    await emit("claude-event", { kind: "changedNote", path: "autre.md" });
    expect(received).toEqual(["changedNote"]);
  });

  it("déconnecte et connecte Codex, et transmet l'adresse de connexion", async () => {
    const calls = recordCalls(null);
    await bridge.logOutOfCodex();
    await bridge.logInToCodex();
    expect(calls).toEqual([
      { command: "log_out_of_codex", args: {} },
      { command: "log_in_to_codex", args: {} },
    ]);
    mockIPC(() => null, { shouldMockEvents: true });
    const addresses: string[] = [];
    await bridge.onCodexSignIn((address) => addresses.push(address));
    await emit("codex-sign-in", "https://auth.openai.com/x");
    expect(addresses).toEqual(["https://auth.openai.com/x"]);
  });
});
