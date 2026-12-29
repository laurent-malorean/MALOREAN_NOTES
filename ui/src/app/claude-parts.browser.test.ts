import { describe, expect, it } from "vitest";
import { fakeColumns, settle } from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { columnsStarted } from "../state/columns";
import type { ClaudeEventItem } from "../bridge";
import { createClaudeParts } from "./claude-parts";

function setup() {
  const log: string[] = [];
  let lastTurn = 0;
  const announce: Record<string, (event: ClaudeEventItem) => void> = {};
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const layout = createLayout(root);
  layout.mainArea.hidden = false;
  const columns = fakeColumns(columnsStarted);
  const parts = createClaudeParts({
    backend: {
      claudeStatus: async () => ({ kind: "ready", email: "moi@example.com", organization: "Moi" }),
      sendToClaude: (turn) => ((lastTurn = turn), new Promise(() => undefined)),
      stopClaude: async () => null,
      onClaudeEvent: async (handler) => (
        (announce["claude"] = (event) => handler(lastTurn, event)),
        () => undefined
      ),
      errorMessage: (error) => String(error),
      listAllNotes: async () => [],
      logOutOfClaude: async () => null,
      logInToClaude: async () => null,
      onClaudeSignIn: async () => () => undefined,
      copyPlainText: async () => null,
      openWebAddress: async (address) => {
        log.push(`navigateur ${address}`);
        throw new Error("aucun navigateur");
      },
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
      sendToCodex: (turn) => ((lastTurn = turn), new Promise(() => undefined)),
      stopCodex: async () => null,
      onCodexEvent: async (handler) => (
        (announce["codex"] = (event) => handler(lastTurn, event)),
        () => undefined
      ),
      logOutOfCodex: async () => null,
      logInToCodex: async () => null,
      onCodexSignIn: async () => () => undefined,
    },
    layout,
    columns: columns.open,
    storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    workspace: { path: () => "/Notes" },
    openNote: () => undefined,
    error: (error) => log.push(String(error)),
    dialog: layout.confirmation,
    run: (action) => void action,
  });
  return { parts, log, layout, announce };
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

describe("un lien d'une réponse", () => {
  it.each(["claude", "codex"] as const)(
    "s'ouvre dans le navigateur, et un échec est dit (colonne %s)",
    async (name) => {
      const { parts, log, layout, announce } = setup();
      const column = name === "claude" ? layout.claudeColumn : layout.codexColumn;
      parts[name].toggle();
      // L'assistant est prêt : le message part.
      await settle();
      (column.querySelector(".claude-input") as HTMLTextAreaElement).value = "Bonjour";
      (column.querySelector("[data-send]") as HTMLElement).click();
      const address = "https://claude.ai/artifact/x";
      announce[name]?.({ kind: "message", agent: null, text: `Publié : ${address}` });
      await expect.poll(() => column.querySelector(".claude-reply a")).not.toBeNull();
      (column.querySelector(".claude-reply a") as HTMLElement).click();
      await expect.poll(() => log).toContain("Error: aucun navigateur");
      expect(log).toContain(`navigateur ${address}`);
    },
  );
});
