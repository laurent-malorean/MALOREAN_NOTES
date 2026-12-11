// Le pont vers l'Inbox (spécification `doc/specs/inbox.md`) : chaque fonction appelle la commande de Rust au nom et aux
// arguments de `crates/api/src/commands/inbox.rs` (concordance vérifiée côté Rust par `crates/api/tests/ipc_commands/inbox.rs`).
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

describe("pont vers Rust : l'Inbox", () => {
  it("relit le texte brut du presse-papiers, où l'élément coupé est posé", async () => {
    const calls = recordCalls("a");
    expect(await bridge.clipboardPlainText()).toBe("a");
    expect(calls).toEqual([{ command: "clipboard_plain_text", args: {} }]);
  });

  it("lit et choisit les réglages, lit l'Inbox, son nombre et un élément", async () => {
    const calls = recordCalls(null);
    await bridge.inboxSettings();
    await bridge.setInboxSettings({ active: true });
    await bridge.readInbox();
    await bridge.countInbox();
    await bridge.readInboxItem("inbox/2026-12-10-1830.md");
    expect(calls).toEqual([
      { command: "inbox_settings", args: {} },
      { command: "set_inbox_settings", args: { settings: { active: true } } },
      { command: "read_inbox", args: {} },
      { command: "count_inbox", args: {} },
      { command: "read_inbox_item", args: { path: "inbox/2026-12-10-1830.md" } },
    ]);
  });

  it("ajoute un texte écrit ou collé, modifie un texte, supprime et colle un élément", async () => {
    const calls = recordCalls(null);
    await bridge.addTextToInbox("Rappeler Paul", false);
    await bridge.addTextToInbox("https://exemple.org", true);
    await bridge.changeInboxText("inbox/a.md", "Rappeler Paul demain");
    await bridge.deleteInboxItem("inbox/a.md");
    await bridge.pasteInboxItem("inbox/a.md", "Projets/Plan.md");
    expect(calls).toEqual([
      { command: "add_text_to_inbox", args: { text: "Rappeler Paul", pasted: false } },
      { command: "add_text_to_inbox", args: { text: "https://exemple.org", pasted: true } },
      { command: "change_inbox_text", args: { path: "inbox/a.md", text: "Rappeler Paul demain" } },
      { command: "delete_inbox_item", args: { path: "inbox/a.md" } },
      { command: "paste_inbox_item", args: { path: "inbox/a.md", into: "Projets/Plan.md" } },
    ]);
  });

  it("ajoute un fichier en base64 : glissé par son nom, collé par son type", async () => {
    const calls = recordCalls({ path: "inbox/a.md" });
    const bytes = new Blob([new Uint8Array([1, 2, 3])]);
    await bridge.addFileToInbox(bytes, { kind: "dropped", fileName: "plan.pdf" });
    await bridge.addFileToInbox(bytes, { kind: "pasted", mediaType: "image/png" });
    expect(calls).toEqual([
      { command: "add_file_to_inbox", args: { fileName: "plan.pdf", content: "AQID" } },
      { command: "add_file_to_inbox", args: { mediaType: "image/png", content: "AQID" } },
    ]);
  });
});
