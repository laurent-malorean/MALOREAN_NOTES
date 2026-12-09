// Ce qui touche Claude et les IA : les colonnes Claude Code et Codex, les serveurs MCP et « Brancher une IA »
// (les deux derniers sont des rubriques des réglages), créés ensemble avec ce que l'application leur partage.
import { type ClaudeColumn, type ClaudeColumnDeps, createClaudeColumn } from "./claude-column";
import { type CodexColumnDeps, createCodexColumn } from "./codex-column";
import { type ConnectAi, type ConnectAiDeps, createConnectAi } from "./connect-ai";
import { createMcpServers, type McpServers, type McpServersDeps } from "./mcp-servers";

export interface ClaudeParts {
  readonly claude: ClaudeColumn;
  readonly codex: ClaudeColumn;
  readonly mcp: McpServers;
  readonly ai: ConnectAi;
}

export interface ClaudePartsDeps
  extends
    Pick<ClaudeColumnDeps, "columns" | "storage" | "workspace" | "openNote" | "error">,
    Pick<ConnectAiDeps, "run"> {
  readonly layout: ClaudeColumnDeps["layout"] & CodexColumnDeps["layout"];
  readonly backend: ClaudeColumnDeps["backend"] &
    CodexColumnDeps["backend"] &
    ConnectAiDeps["backend"] &
    McpServersDeps["backend"];
  /** La fenêtre de confirmation, où « Brancher une IA » demande si l'on révoque la clé. */
  readonly dialog: ConnectAiDeps["dialog"];
}

/** Les colonnes Claude Code et Codex, et les rubriques des réglages des serveurs MCP et du branchement d'une IA. */
export function createClaudeParts(deps: ClaudePartsDeps): ClaudeParts {
  const { backend, error, run, dialog } = deps;
  let claude: ClaudeColumn, codex: ClaudeColumn;
  return {
    // Une seule colonne d'assistant à la fois : la fenêtre n'a pas la place pour deux (fiche 0176).
    claude: (claude = createClaudeColumn({ ...deps, showing: () => codex.hide() })),
    codex: (codex = createCodexColumn({ ...deps, showing: () => claude.hide() })),
    mcp: createMcpServers({ backend, error }),
    ai: createConnectAi({ backend, dialog, run }),
  };
}
