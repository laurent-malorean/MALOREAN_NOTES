import { describe, expect, it } from "vitest";
import { fakeColumns } from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { columnsStarted } from "../state/columns";
import { createClaudeParts } from "./claude-parts";

function setup() {
  const log: string[] = [];
  const layout = createLayout(document.createElement("div"));
  const columns = fakeColumns(columnsStarted);
  const parts = createClaudeParts({
    backend: {
      claudeStatus: async () => ({ kind: "ready", email: "moi@example.com", organization: "Moi" }),
      sendToClaude: async () => null,
      stopClaude: async () => null,
      onClaudeEvent: async () => () => undefined,
      errorMessage: (error) => String(error),
      listAllNotes: async () => [],
      logOutOfClaude: async () => null,
      logInToClaude: async () => null,
      onClaudeSignIn: async () => () => undefined,
      copyPlainText: async () => null,
      onClaudeShowsNote: async () => () => undefined,
      onClaudeAsksView: async () => () => undefined,
      answerView: async () => null,
      connectionInfo: async () => ({ keys: [] }) as never,
      createConnectionKey: async () => ({ keys: [] }) as never,
      revokeConnectionKey: async () => null,
      listAiWorkspaces: async () => [],
      listAppTools: async () => [],
      setWorkspaceAllowed: async () => [],
      listMcpServers: async () => (log.push("serveurs MCP"), { servers: [] }) as never,
      allowMcpServer: async () => null,
      disallowMcpServer: async () => null,
      listCodexMcpServers: async () =>
        (log.push("serveurs MCP de Codex"), { servers: [] }) as never,
      allowCodexMcpServer: async () => null,
      disallowCodexMcpServer: async () => null,
      codexStatus: async () => (
        log.push("état de Codex"),
        { kind: "ready", email: null, plan: null }
      ),
      codexModels: async () => [],
      sendToCodex: async () => null,
      stopCodex: async () => null,
      onCodexEvent: async () => () => undefined,
      logOutOfCodex: async () => null,
      logInToCodex: async () => null,
      onCodexSignIn: async () => () => undefined,
    },
    layout,
    columns: columns.open,
    storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    workspace: { path: () => "/Notes" },
    openNote: () => undefined,
    error: () => undefined,
    dialog: layout.confirmation,
    run: (action) => void action,
  });
  return { parts, log, layout };
}

describe("ce qui touche Claude et les IA", () => {
  it("donne la colonne Claude Code, une rubrique des serveurs MCP pour Claude et une pour Codex, et le branchement d'une IA", () => {
    const { parts } = setup();
    expect(typeof parts.claude.toggle).toBe("function");
    expect(parts.mcp.settingsGroups().map((group) => group.dataset["settingsCategory"])).toEqual([
      "Claude",
      "Codex",
    ]);
    expect(parts.ai.settingsGroups().length).toBeGreaterThan(0);
  });
});

describe("la colonne Codex (fiche 0176)", () => {
  it("n'est remplie, et Codex interrogé, qu'à sa première ouverture", async () => {
    const { parts, log, layout } = setup();
    parts.codex.follow();
    expect(layout.codexColumn.childElementCount).toBe(0);
    expect(log).not.toContain("état de Codex");
    layout.codexButton.click();
    expect(layout.codexColumn.hidden).toBe(false);
    expect(layout.codexColumn.querySelector(".claude-input")).not.toBeNull();
    await expect.poll(() => log).toContain("état de Codex");
    parts.codex.toggle();
    expect(layout.codexColumn.hidden).toBe(true);
    expect(layout.claudeColumn.hidden).toBe(true);
  });

  it("une seule colonne d'assistant à la fois : afficher l'une masque l'autre", () => {
    const { parts, layout } = setup();
    parts.codex.hide();
    parts.claude.toggle();
    expect(layout.claudeColumn.hidden).toBe(false);
    layout.codexButton.click();
    expect([layout.claudeColumn.hidden, layout.codexColumn.hidden]).toEqual([true, false]);
    expect(layout.claudeButton.getAttribute("aria-pressed")).toBe("false");
    layout.claudeButton.click();
    expect([layout.claudeColumn.hidden, layout.codexColumn.hidden]).toEqual([false, true]);
    expect(layout.codexButton.getAttribute("aria-pressed")).toBe("false");
    parts.claude.hide();
    parts.claude.hide();
    expect(layout.claudeColumn.hidden).toBe(true);
  });
});
