// Serveurs MCP extérieurs des colonnes Claude Code et Codex (fiches 0105 et 0176) : la rubrique « Serveurs MCP » des
// catégories « Claude » et « Codex » des réglages, une par assistant. La liste est lue à l'ouverture de la catégorie (la
// lecture peut durer, le reste des réglages reste utilisable) et par « Actualiser » ; cocher ou décocher vaut dès le
// message suivant, sans relire la liste. Les règles (liste, tri, serveur introuvable, ce que l'assistant reçoit) sont
// celles du moteur.
import type * as Bridge from "../bridge";
import { errorMessage } from "../bridge/error-message";
import { mcpServersGroup } from "../screens/mcp-servers-setting";
import {
  CLAUDE_SERVERS,
  CODEX_SERVERS,
  type McpServersState,
  type ServersAssistant,
  withAllowed,
} from "../state/mcp-servers";
import { CATEGORY_SHOWN, CLAUDE_CATEGORY, CODEX_CATEGORY } from "../state/settings-categories";

export interface McpServersDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "listMcpServers"
    | "allowMcpServer"
    | "disallowMcpServer"
    | "listCodexMcpServers"
    | "allowCodexMcpServer"
    | "disallowCodexMcpServer"
  >;
  /** Montre l'erreur du moteur, telle qu'il la dit. */
  readonly error: (error: unknown) => void;
}

export interface McpServers {
  /** Les rubriques « Serveurs MCP » de Claude Code puis de Codex, à chaque ouverture des réglages. */
  settingsGroups(): HTMLElement[];
}

/** Les commandes du moteur pour les serveurs d'un assistant. */
interface ServersBackend {
  list(): Promise<Bridge.McpServersItem>;
  allow(name: string): Promise<null>;
  disallow(name: string): Promise<null>;
}

/** La catégorie des réglages où va la rubrique de chaque assistant (son titre est le même pour les deux). */
const CATEGORY: Readonly<Record<ServersAssistant["id"], string>> = {
  claude: CLAUDE_CATEGORY.id,
  codex: CODEX_CATEGORY.id,
};

/** Une rubrique ouverte : son état, et ses gestes. « Actualiser » est grisé pendant une lecture : il n'y en a jamais deux. */
class McpServersGroup {
  private state: McpServersState = { kind: "loading" };
  private started = false;
  private readonly setting;

  constructor(
    private readonly backend: ServersBackend,
    private readonly error: (error: unknown) => void,
    assistant: ServersAssistant,
  ) {
    this.setting = mcpServersGroup(
      {
        toggle: (name, allowed) => void this.toggle(name, allowed),
        refresh: () => void this.read(),
      },
      assistant,
    );
    this.setting.element.dataset["settingsCategory"] = CATEGORY[assistant.id];
    // La liste est lue la première fois que la catégorie qui porte la rubrique est montrée, pas à l'ouverture des réglages.
    this.setting.element.addEventListener(CATEGORY_SHOWN, () => {
      if (this.started) return;
      this.started = true;
      void this.read();
    });
  }

  get element(): HTMLElement {
    return this.setting.element;
  }

  private show(state: McpServersState): void {
    this.state = state;
    this.setting.show(state);
  }

  private async read(): Promise<void> {
    this.show({ kind: "loading" });
    let next: McpServersState;
    try {
      const listing = await this.backend.list();
      next =
        listing.kind === "listed"
          ? listing
          : { kind: "unavailable", message: errorMessage(listing.text) };
    } catch (error) {
      next = { kind: "unavailable", message: this.messageOf(error) };
    }
    this.show(next);
  }

  private messageOf(error: unknown): string {
    const message = (error as { message?: unknown } | null)?.message;
    return typeof message === "string" ? message : String(error);
  }

  /** Coche ou décoche : la ligne change aussitôt ; si le moteur refuse, elle revient comme elle était et l'erreur est montrée. */
  private async toggle(name: string, allowed: boolean): Promise<void> {
    const before = this.state;
    if (before.kind !== "listed") return;
    this.show({ kind: "listed", servers: withAllowed(before.servers, name, allowed) });
    try {
      await (allowed ? this.backend.allow(name) : this.backend.disallow(name));
    } catch (error) {
      this.show(before);
      this.error(error);
    }
  }
}

/** Branche les rubriques « Serveurs MCP » de Claude Code et de Codex. */
export function createMcpServers({ backend, error }: McpServersDeps): McpServers {
  const claude: ServersBackend = {
    list: () => backend.listMcpServers(),
    allow: (name) => backend.allowMcpServer(name),
    disallow: (name) => backend.disallowMcpServer(name),
  };
  const codex: ServersBackend = {
    list: () => backend.listCodexMcpServers(),
    allow: (name) => backend.allowCodexMcpServer(name),
    disallow: (name) => backend.disallowCodexMcpServer(name),
  };
  return {
    settingsGroups: () => [
      new McpServersGroup(claude, error, CLAUDE_SERVERS).element,
      new McpServersGroup(codex, error, CODEX_SERVERS).element,
    ],
  };
}
