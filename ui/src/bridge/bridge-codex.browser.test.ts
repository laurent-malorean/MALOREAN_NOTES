import { emit } from "@tauri-apps/api/event";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import * as bridge from "./index";
import { recordCalls } from "../../test-support/ipc-calls";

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
    await bridge.sendToCodex(7, "Bonjour", "fil-1", { model: "gpt-5.5", effort: "low" }, true);
    await bridge.stopCodex(7);
    expect(calls).toEqual([
      {
        command: "send_to_codex",
        args: {
          turn: { id: 7, conversation: "fil-1" },
          message: "Bonjour",
          settings: { model: "gpt-5.5", effort: "low" },
          changesAllowed: true,
        },
      },
      { command: "stop_codex", args: { turn: 7 } },
    ]);
  });

  it("transmet chaque événement de Codex annoncé par Rust", async () => {
    mockIPC(() => null, { shouldMockEvents: true });
    const received: string[] = [];
    await bridge.onCodexEvent((turn, event) => received.push(`${turn} ${event.kind}`));
    await emit("codex-event", { turn: 7, event: { kind: "changedNote", path: "plan.md" } });
    await emit("claude-event", { turn: 7, event: { kind: "changedNote", path: "autre.md" } });
    expect(received).toEqual(["7 changedNote"]);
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
