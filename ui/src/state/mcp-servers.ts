// Serveurs MCP extérieurs des colonnes Claude Code et Codex (fiches 0105 et 0176, spécification « serveurs-mcp » § 3) :
// les textes de la rubrique et l'état qu'elle montre. Une seule rubrique, créée pour chaque assistant avec les textes qui
// le nomment. Les règles (liste, tri, serveur introuvable, nom montré) sont celles du moteur.
import type { McpServerItem, ServerStateItem } from "../bridge";
import { t } from "../i18n";

/** Ce que la rubrique montre : la lecture en cours, la phrase d'un moteur qui ne répond pas, ou la liste. */
export type McpServersState =
  | { readonly kind: "loading" }
  | { readonly kind: "unavailable"; readonly message: string }
  | { readonly kind: "listed"; readonly servers: readonly McpServerItem[] };

export const titleText = () => t("commun-serveurs-mcp");
export const refreshText = () => t("claude-serveurs-actualiser");

/** L'état d'un serveur, en toutes lettres. */
export const stateLabels = (): Readonly<Record<ServerStateItem, string>> => ({
  connected: t("claude-serveurs-etat-connecte"),
  toConnect: t("claude-serveurs-etat-a-connecter"),
  failed: t("claude-serveurs-etat-en-echec"),
  notFound: t("claude-serveurs-etat-introuvable"),
});

/** Les commandes à taper dans le Terminal pour Claude Code, écrites en police de code dans la phrase. */
const TERMINAL_COMMANDS = ["claude", "/mcp"] as const;

/** La commande à taper dans le Terminal pour Codex, suivie du nom du serveur. */
const CODEX_LOGIN = "codex mcp login";

/** La phrase, coupée aux commandes : le texte et les commandes, qui ne se traduisent pas. */
function withCodeParts(sentence: string, commands: readonly string[]) {
  const parts: { text: string; code?: true }[] = [];
  let rest = sentence;
  for (const command of commands) {
    const at = rest.indexOf(command);
    parts.push({ text: rest.slice(0, at) }, { text: command, code: true });
    rest = rest.slice(at + command.length);
  }
  return [...parts, { text: rest }];
}

type HintParts = readonly { readonly text: string; readonly code?: true }[];

/** L'assistant dont la rubrique règle les serveurs : son identifiant, et les textes qui le nomment. */
export interface ServersAssistant {
  /** Distingue les identifiants des éléments des deux rubriques, montrées dans la même fenêtre. */
  readonly id: "claude" | "codex";
  intro(): string;
  loading(): string;
  empty(): string;
  /** L'aide de la case : cocher donne tout, y compris ce qui écrit dans le service. */
  checkboxHelp(): string;
  /** La phrase, dite une seule fois pour tous les connecteurs « À connecter ». */
  connectorHint(): string;
  /** La phrase, dite une seule fois pour tous les serveurs « À connecter » ajoutés dans le Terminal, en morceaux : le texte et les commandes à taper. */
  terminalHint(): HintParts;
}

export const CLAUDE_SERVERS: ServersAssistant = {
  id: "claude",
  intro: () => t("claude-serveurs-intro"),
  loading: () => t("claude-serveurs-lecture"),
  empty: () => t("claude-serveurs-vide"),
  checkboxHelp: () => t("claude-serveurs-case-aide"),
  connectorHint: () => t("claude-serveurs-aide-connecteurs"),
  terminalHint: () =>
    withCodeParts(
      t("claude-serveurs-aide-terminal", {
        claude: TERMINAL_COMMANDS[0],
        mcp: TERMINAL_COMMANDS[1],
      }),
      TERMINAL_COMMANDS,
    ),
};

export const CODEX_SERVERS: ServersAssistant = {
  id: "codex",
  intro: () => t("codex-serveurs-intro"),
  loading: () => t("codex-serveurs-lecture"),
  empty: () => t("codex-serveurs-vide"),
  checkboxHelp: () => t("codex-serveurs-case-aide"),
  connectorHint: () => t("codex-serveurs-aide-connecteurs"),
  terminalHint: () =>
    withCodeParts(t("codex-serveurs-aide-terminal", { commande: CODEX_LOGIN }), [CODEX_LOGIN]),
};

/** La phrase de Claude Code pour ses connecteurs claude.ai « À connecter ». */
export const connectorHint = () => CLAUDE_SERVERS.connectorHint();
/** La phrase de Claude Code pour ses serveurs du Terminal « À connecter ». */
export const terminalHint = () => CLAUDE_SERVERS.terminalHint();

/** Le titre de chaque groupe d'états. */
export const groupTitles = (): Readonly<Record<ServerStateItem, string>> => ({
  connected: t("claude-serveurs-groupe-connectes"),
  toConnect: t("claude-serveurs-groupe-a-connecter"),
  failed: t("claude-serveurs-groupe-en-echec"),
  notFound: t("claude-serveurs-groupe-introuvables"),
});

/** L'ordre des groupes : ce qu'on peut cocher d'abord. */
const GROUP_ORDER: readonly ServerStateItem[] = ["connected", "toConnect", "failed", "notFound"];

/** Au-delà de ce nombre, les serveurs « À connecter » non cochés sont repliés au départ. */
export const FOLD_ABOVE = 5;

export type ConnectHint = string | HintParts;

/** Des serveurs de même état et de même origine, avec la phrase qui les concerne (seulement s'ils sont « À connecter »). */
export interface ServerBlock {
  readonly hint: ConnectHint | null;
  readonly servers: readonly McpServerItem[];
}

/** Un groupe d'états : son titre, son nombre de serveurs, ses blocs ; seul « À connecter » se replie. */
export interface ServerGroup {
  readonly state: ServerStateItem;
  readonly title: string;
  readonly count: number;
  readonly foldable: boolean;
  readonly blocks: readonly ServerBlock[];
}

function blocksOf(
  state: ServerStateItem,
  servers: readonly McpServerItem[],
  assistant: ServersAssistant,
): ServerBlock[] {
  if (state !== "toConnect") return [{ hint: null, servers }];
  const connectors = servers.filter((server) => server.connector);
  const others = servers.filter((server) => !server.connector);
  const blocks: ServerBlock[] = [
    { hint: assistant.connectorHint(), servers: connectors },
    { hint: assistant.terminalHint(), servers: others },
  ];
  return blocks.filter((block) => block.servers.length > 0);
}

/** Les groupes non vides, dans l'ordre : le tri par nom du moteur est gardé à l'intérieur de chacun. */
export function groupServers(
  servers: readonly McpServerItem[],
  assistant: ServersAssistant = CLAUDE_SERVERS,
): ServerGroup[] {
  return GROUP_ORDER.map((state) => ({ state, servers: servers.filter((s) => s.state === state) }))
    .filter(({ servers: listed }) => listed.length > 0)
    .map(({ state, servers: listed }) => ({
      state,
      title: groupTitles()[state],
      count: listed.length,
      foldable: state === "toConnect" && listed.length > FOLD_ABOVE,
      blocks: blocksOf(state, listed, assistant),
    }));
}

/** Les serveurs d'un bloc qu'on montre : tous, ou seulement les cochés quand le groupe est replié. */
export function shown(block: ServerBlock, folded: boolean): readonly McpServerItem[] {
  return folded ? block.servers.filter((server) => server.allowed) : block.servers;
}

/** Le nombre de serveurs dans l'en-tête de la liste. */
export function countText(servers: readonly McpServerItem[]): string {
  return t("claude-serveurs-nombre", { nombre: servers.length });
}

/** Le bouton qui déplie ou replie les serveurs « À connecter » non cochés (leur nombre est dit en dépliant). */
export const unfoldText = (hidden: number): string =>
  t("claude-serveurs-deplier", { nombre: hidden });
export const foldText = () => t("claude-serveurs-replier");

/** La liste après un cochage : la ligne `name` est cochée ou décochée ; un serveur introuvable décoché disparaît. */
export function withAllowed(
  servers: readonly McpServerItem[],
  name: string,
  allowed: boolean,
): McpServerItem[] {
  return servers
    .filter((server) => allowed || server.name !== name || server.state !== "notFound")
    .map((server) => (server.name === name ? { ...server, allowed } : server));
}
