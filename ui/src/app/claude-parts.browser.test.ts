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
  return { parts, log };
}

describe("ce qui touche Claude et les IA", () => {
  it("donne la colonne Claude Code et une rubrique des réglages pour les serveurs MCP et pour le branchement d'une IA", () => {
    const { parts } = setup();
    expect(typeof parts.claude.toggle).toBe("function");
    expect(parts.mcp.settingsGroups()).toHaveLength(1);
    expect(parts.ai.settingsGroups().length).toBeGreaterThan(0);
  });
});
