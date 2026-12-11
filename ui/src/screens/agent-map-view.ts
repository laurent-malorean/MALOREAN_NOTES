// Carte des agents, en haut de la colonne Claude Code : repliée, elle dit combien de sous-agents
// ont été lancés et combien travaillent ; dépliée, l'arbre des sous-agents (fiche 0032).
import { t } from "../i18n";
import {
  type AgentBranch,
  type AgentMap,
  agentDetails,
  agentMapHeadline,
  agentTree,
} from "../state/agent-map";
import { h } from "../components/base/element";

export const agentMapTitle = () => t("claude-carte-agents-titre");
export const noSubAgent = () => t("claude-carte-agents-vide");

function tree(branches: readonly AgentBranch[]): HTMLElement {
  const list = h("ul", "claude-agent-tree");
  for (const { agent, children } of branches) {
    const node = h("li", `claude-agent claude-agent-${agent.state}`);
    node.append(
      h("span", "claude-agent-description", agent.description),
      h("span", "claude-agent-details", agentDetails(agent)),
    );
    if (children.length > 0) node.append(tree(children));
    list.append(node);
  }
  return list;
}

/**
 * Rend la fonction qui montre la carte dans `details`, au fil des événements. Sans sous-agent, elle
 * est cachée, sauf dépliée (d'un clic sur la pastille des sous-agents) : elle le dit, et se cache
 * de nouveau une fois repliée. Vidée (nouvelle conversation), elle se replie et se cache.
 */
export function createAgentMapView(details: HTMLDetailsElement): (map: AgentMap) => void {
  const summary = h("summary", "claude-agents-summary");
  const headline = h("span", "claude-agents-headline");
  summary.append(h("span", "claude-agents-title", agentMapTitle()), headline);
  let empty = true;
  details.addEventListener("toggle", () => {
    if (!details.open && empty) details.hidden = true;
  });
  return (map) => {
    const emptied = !empty && map.agents.length === 0;
    empty = map.agents.length === 0;
    if (emptied) details.open = false;
    details.hidden = empty && !details.open;
    headline.textContent = agentMapHeadline(map);
    const content = empty ? h("p", "claude-agents-empty", noSubAgent()) : tree(agentTree(map));
    details.replaceChildren(summary, content);
  };
}
