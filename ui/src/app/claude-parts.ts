// Ce qui touche Claude et les IA : la colonne Claude Code, les serveurs MCP et « Brancher une IA »
// (les deux derniers sont des rubriques des réglages), créés ensemble avec ce que l'application leur partage.
import { type ClaudeColumn, type ClaudeColumnDeps, createClaudeColumn } from "./claude-column";
import { type ConnectAi, type ConnectAiDeps, createConnectAi } from "./connect-ai";
import { createMcpServers, type McpServers, type McpServersDeps } from "./mcp-servers";

export interface ClaudeParts {
  readonly claude: ClaudeColumn;
  readonly mcp: McpServers;
  readonly ai: ConnectAi;
}

export interface ClaudePartsDeps
  extends
    Pick<ClaudeColumnDeps, "layout" | "columns" | "storage" | "workspace" | "openNote" | "error">,
    Pick<ConnectAiDeps, "run"> {
  readonly backend: ClaudeColumnDeps["backend"] &
    ConnectAiDeps["backend"] &
    McpServersDeps["backend"];
  /** La fenêtre de confirmation, où « Brancher une IA » demande si l'on révoque la clé. */
  readonly dialog: ConnectAiDeps["dialog"];
}

/** La colonne Claude Code, et les rubriques des réglages des serveurs MCP et du branchement d'une IA. */
export function createClaudeParts(deps: ClaudePartsDeps): ClaudeParts {
  const { backend, error, run, dialog } = deps;
  return {
    claude: createClaudeColumn(deps),
    mcp: createMcpServers({ backend, error }),
    ai: createConnectAi({ backend, dialog, run }),
  };
}
