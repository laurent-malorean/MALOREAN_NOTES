// Colonne Claude Code : l'en-tête (le nom de la colonne ouvre le menu du compte), les onglets de conversation, la conversation de l'onglet montré
// (messages, actions de Claude, notes modifiées, bilans), et la zone où l'on écrit son message
// (Entrée envoie, Maj+Entrée va à la ligne).
import {
  actionStates,
  changesHeldBack,
  type ChatEntry,
  type Conversation,
  shownTarget,
  summaryText,
} from "../state/claude-column";
import { t } from "../i18n";
import { type AssistantTexts, CLAUDE_TEXTS } from "../state/assistant";
import { CLAUDE_MODELS } from "../state/claude-input-bar";
import type { CommandId } from "../state/commands";
import type { AgentMap } from "../state/agent-map";
import { commandShortcut } from "../state/format-bar";
import { createAgentMapView } from "./agent-map-view";
import { CLAUDE_RAY_COUNT, claudeRay } from "../components/base/icon";
import {
  type ConversationTabsHandlers,
  createConversationTabsView,
  type ShownConversationTab,
} from "./claude-tabs-view";
import {
  type AssistantOfBar,
  createInputBarView,
  type InputBarHandlers,
  type InputBarView,
} from "./claude-input-bar-view";
import { buttonSlot, iconButton, placeButtons, textButton } from "../components/base/button";
import { composingKey } from "../components/base/composition";
import type { MultilineInput } from "../components/assembled/multiline-input";
import type { PreferenceStorage } from "../state/focus-preference";
import { createClaudeInput } from "./claude-input-height";
import { followLinks, showReply } from "./claude-reply-links";
import { h } from "../components/base/element";

export interface ClaudeColumnHandlers
  extends Omit<InputBarHandlers, "showAgentMap">, ConversationTabsHandlers {
  send(text: string): void;
  stop(): void;
  newConversation(): void;
  /** Autorise les modifications retenues par le garde-fou du web, pour le tour qu'il commence. */
  allowChanges(): void;
  close(): void;
  openNote(path: string): void;
  /** Ouvre l'adresse web d'un lien d'un message dans le navigateur du Mac. */
  openAddress(address: string): void;
  /** Le HTML du Markdown d'un message de Claude. */
  markdown(text: string): Promise<string>;
}

export interface ClaudeColumnView extends Omit<InputBarView, "showAgents"> {
  /**
   * Montre la conversation ; les cibles dans l'espace de travail `workspacePath` s'écrivent depuis
   * lui. Inchangée, elle n'est pas redessinée : un autre onglet qui répond ne déplace rien ici.
   */
  render(conversation: Conversation, workspacePath: string): void;
  /** Le texte de la zone du message, pas encore envoyé. */
  draft(): string;
  /** Remplace le texte de la zone du message. */
  showDraft(text: string): void;
  /** Montre les onglets de conversation. */
  showTabs(tabs: readonly ShownConversationTab[]): void;
  /** Montre pourquoi Claude Code ne peut pas répondre, ou rien ; l'écriture n'est possible que sans raison. */
  showUnavailable(reason: string | null): void;
  /** Met le curseur dans la zone du message. */
  focus(): void;
  /**
   * Montre la carte des agents, cachée tant qu'aucun sous-agent n'a été lancé (sauf dépliée par la
   * pastille), et le nombre de sous-agents en cours dans la barre de saisie.
   */
  showAgents(map: AgentMap): void;
}

export const stoppedText = () => t("claude-reponse-arretee");
export const emptyText = () => CLAUDE_TEXTS.empty();

/** Ce que dit la colonne quand le garde-fou du web a retenu des modifications (fiche 0032). */
export const webHeldBack = () => CLAUDE_TEXTS.webHeldBack();

/** Un rayon de l'icône de Claude. */
function rayLine(index: number) {
  const {
    from: [x1, y1],
    to: [x2, y2],
  } = claudeRay(index);
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
}

/** L'icône de Claude : douze rayons autour d'un centre vide, en `currentColor`. */
const CLAUDE_ICON = `<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">${Array.from({ length: CLAUDE_RAY_COUNT }, (_, ray) => rayLine(ray)).join("")}</svg>`;

/** La colonne Claude Code. */
export const CLAUDE_COLUMN: ColumnAssistant = {
  id: "claude",
  icon: CLAUDE_ICON,
  command: "toggle-claude-column",
  catalog: CLAUDE_MODELS,
  texts: CLAUDE_TEXTS,
};

/** Un petit chevron « v » vers le bas, en `currentColor`, après le nom de la colonne. */
const CHEVRON = `<svg class="claude-title-chevron" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true"><path d="M3 6 L8 11 L13 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** L'assistant de la colonne : ses textes, ses modèles, son icône et sa commande (fiche 0176). */
export interface ColumnAssistant extends AssistantOfBar {
  /** Son nom court, qui distingue ses éléments (`claude`, `codex`). */
  readonly id: "claude" | "codex";
  /** Son icône, en SVG, sur le bouton « Nouvelle conversation ». */
  readonly icon: string;
  /** La commande qui affiche ou masque sa colonne. */
  readonly command: CommandId;
}

const template = ({ id }: ColumnAssistant) => `
  <header class="claude-header">
    ${buttonSlot("account")}
    <div class="claude-account" id="${id}-account-menu" hidden></div>
    ${buttonSlot("fresh")}
    ${buttonSlot("close")}
  </header>
  <div class="claude-tabs-bar"></div>
  <p class="claude-unavailable" role="alert" hidden></p>
  <details class="claude-agents" hidden></details>
  <div class="claude-conversation" role="log" aria-live="polite"></div>
  <form class="claude-form">
    <div class="claude-composer">
      <div class="claude-input-bar">
        <div class="claude-chips"></div>
        ${buttonSlot("stop")}
        ${buttonSlot("send")}
      </div>
    </div>
  </form>
  `;

/** Un dessin SVG écrit en texte, devenu élément. */
function drawing(svg: string): Element {
  const holder = document.createElement("template");
  holder.innerHTML = svg;
  return holder.content.firstElementChild as Element;
}

/** Un bouton marqué d'une donnée `data-<key>`, que la colonne retrouve. */
function marked(button: HTMLButtonElement, key: string): HTMLButtonElement {
  button.dataset[key] = "";
  return button;
}

/** Les boutons du gabarit, faits par le composant bouton, chacun posé à son emplacement (fiche 0164). */
function columnButtons({ id, texts, icon, command }: ColumnAssistant) {
  const account = textButton([texts.name(), drawing(CHEVRON)], {
    className: "claude-title claude-account-toggle",
    help: texts.accountMenuHelp(),
  });
  account.setAttribute("aria-expanded", "false");
  account.setAttribute("aria-controls", `${id}-account-menu`);
  const square = document.createElement("span");
  square.className = "claude-stop-square";
  const stop = iconButton(square, t("claude-arreter"), {
    className: "claude-stop",
    help: t("claude-arreter-aide"),
  });
  stop.hidden = true;
  return {
    account,
    fresh: marked(
      iconButton(drawing(icon), t("claude-nouvelle-conversation"), {
        look: "icon",
        className: "claude-new-conversation",
        help: t("claude-nouvelle-conversation-aide"),
      }),
      "newConversation",
    ),
    close: marked(
      iconButton("×", texts.hide(), {
        look: "icon",
        shortcut: commandShortcut(command),
      }),
      "close",
    ),
    stop: marked(stop, "stop"),
    send: marked(
      iconButton("↑", t("claude-envoyer"), {
        className: "claude-send",
        help: t("claude-envoyer-aide"),
        submit: true,
      }),
      "send",
    ),
  };
}

/** Une capitale au début d'un message d'erreur venu de Rust. */
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Le HTML de chaque message de Claude déjà mis en forme : la colonne est redessinée à chaque événement. */
type RenderedMessages = Map<string, string>;

interface Context {
  readonly texts: AssistantTexts;
  readonly workspacePath: string;
  readonly handlers: ClaudeColumnHandlers;
  readonly rendered: RenderedMessages;
}

function reply(entry: { text: string; subAgent: boolean }, { handlers, rendered }: Context) {
  const sub = entry.subAgent ? " claude-sub-agent" : "";
  const shown = h("div", `claude-entry claude-reply${sub}`, entry.text);
  const html = rendered.get(entry.text);
  if (html === undefined) {
    void handlers.markdown(entry.text).then((made) => {
      rendered.set(entry.text, made);
      showReply(shown, made);
    });
  } else showReply(shown, html);
  followLinks(shown, handlers.openAddress);
  return shown;
}

function action(entry: Extract<ChatEntry, { kind: "action" }>, workspacePath: string) {
  const sub = entry.subAgent ? " claude-sub-agent" : "";
  const shown = h("div", `claude-action claude-action-${entry.state}${sub}`);
  shown.append(h("span", "claude-action-kind", entry.label));
  if (entry.target !== null) {
    shown.append(h("span", "claude-action-target", shownTarget(entry.target, workspacePath)));
  }
  const state = actionStates()[entry.state];
  if (state !== null) shown.append(h("span", "claude-action-state", state));
  return shown;
}

function changedNote(path: string, handlers: ClaudeColumnHandlers) {
  const shown = h("div", "claude-changed-note", t("claude-note-modifiee"));
  const open = textButton(path, { className: "claude-note-link", help: t("claude-note-ouvrir") });
  open.addEventListener("click", () => handlers.openNote(path));
  shown.append(open);
  return shown;
}

function userMessage({ text, notes }: { text: string; notes: readonly string[] }) {
  const shown = h("div", "claude-entry claude-user", text);
  if (notes.length > 0) {
    shown.append(
      h("div", "claude-user-notes", t("claude-notes-jointes-message", { notes: notes.join(", ") })),
    );
  }
  return shown;
}

function entryView(entry: ChatEntry, context: Context) {
  switch (entry.kind) {
    case "user":
      return userMessage(entry);
    case "claude":
      return reply(entry, context);
    case "action":
      return action(entry, context.workspacePath);
    case "changedNote":
      return changedNote(entry.path, context.handlers);
    case "summary":
      return entry.failure === null
        ? h("div", "claude-summary", summaryText(entry.durationMs, entry.tokens))
        : h("div", "claude-error", context.texts.failed(entry.failure));
    case "error":
      return h("div", "claude-error", capitalized(entry.message));
    case "stopped":
      return h("div", "claude-summary", stoppedText());
  }
}

/** L'explication des modifications retenues, et le bouton qui les autorise. */
function heldBack(handlers: ClaudeColumnHandlers, texts: AssistantTexts) {
  const shown = h("div", "claude-held-back");
  shown.setAttribute("role", "alert");
  const allow = textButton(t("claude-garde-fou-autoriser"), {
    look: "tool",
    className: "claude-allow-changes",
    help: texts.allowHelp(),
  });
  allow.addEventListener("click", () => handlers.allowChanges());
  shown.append(h("p", "claude-held-back-text", texts.webHeldBack()), allow);
  return shown;
}

/** Entrée (sans Maj ni composition) ou Envoyer fait partir le message, sauf `blocked`. */
function connectForm(
  form: HTMLFormElement,
  { field, fit }: MultilineInput,
  send: (text: string) => void,
  blocked: () => boolean,
) {
  const submit = () => {
    const text = field.value.trim();
    if (text === "" || blocked()) return;
    field.value = "";
    fit();
    send(text);
  };
  form.addEventListener("submit", (event) => (event.preventDefault(), submit()));
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || composingKey(event)) return;
    event.preventDefault();
    submit();
  });
}

/** La carte des agents et la barre de saisie, dont la pastille des sous-agents déplie la carte. */
function agentsAndBar(
  find: (selector: string) => HTMLElement,
  handlers: ClaudeColumnHandlers,
  assistant: ColumnAssistant,
) {
  const agentMap = find(".claude-agents") as HTMLDetailsElement;
  const showMap = createAgentMapView(agentMap);
  const bar = createInputBarView(
    find(".claude-chips"),
    {
      ...handlers,
      showAgentMap: () => {
        agentMap.hidden = false;
        agentMap.open = true;
      },
    },
    assistant,
  );
  return { ...bar, showAgents: (map: AgentMap) => (showMap(map), bar.showAgents(map)) };
}

/**
 * Dessine la conversation dans `log`, et en montre la fin ; inchangée, elle n'est pas redessinée (un
 * autre onglet répond : ce qu'on lit ici ne bouge pas).
 */
function conversationDrawer(
  log: HTMLElement,
  handlers: ClaudeColumnHandlers,
  texts: AssistantTexts,
) {
  const rendered: RenderedMessages = new Map();
  let drawn: Conversation | null = null;
  let drawnIn = "";
  return (conversation: Conversation, workspacePath: string) => {
    if (drawn === conversation && drawnIn === workspacePath) return;
    drawn = conversation;
    drawnIn = workspacePath;
    const context = { texts, workspacePath, handlers, rendered };
    const entries = conversation.entries.map((entry) => entryView(entry, context));
    if (entries.length === 0) entries.push(h("p", "claude-empty", texts.empty()));
    if (conversation.turn !== "idle") entries.push(h("div", "claude-working", texts.working()));
    if (changesHeldBack(conversation)) entries.push(heldBack(handlers, texts));
    log.replaceChildren(...entries);
    log.scrollTop = log.scrollHeight;
  };
}

/** Remplit la colonne `container` et branche ses boutons et sa zone de message. */
export function createClaudeColumnView(
  container: HTMLElement,
  handlers: ClaudeColumnHandlers,
  assistant: ColumnAssistant,
  storage: PreferenceStorage,
): ClaudeColumnView {
  const { texts } = assistant;
  // Le bord qui règle la largeur est posé au lancement, parfois avant ce remplissage : il reste.
  const edges = container.querySelectorAll(":scope > .panel-edge");
  container.innerHTML = template(assistant);
  container.append(...edges);
  placeButtons(container, columnButtons(assistant));
  const find = <T extends HTMLElement>(selector: string) => container.querySelector(selector) as T;
  const unavailable = find<HTMLElement>(".claude-unavailable");
  const log = find<HTMLElement>(".claude-conversation");
  const form = find<HTMLFormElement>(".claude-form");
  const input = createClaudeInput(assistant, container, storage);
  const send = find<HTMLButtonElement>("[data-send]");
  const stop = find<HTMLButtonElement>("[data-stop]");
  let running = false;
  let unavailableShown = false;
  const draw = conversationDrawer(log, handlers, texts);
  const showSend = () => {
    send.disabled = unavailableShown;
  };
  connectForm(
    form,
    input,
    (text) => handlers.send(text),
    () => running,
  );
  stop.addEventListener("click", () => handlers.stop());
  find("[data-new-conversation]").addEventListener("click", () => handlers.newConversation());
  find("[data-close]").addEventListener("click", () => handlers.close());
  return {
    ...agentsAndBar(find, handlers, assistant),
    showTabs: createConversationTabsView(find(".claude-tabs-bar"), handlers, texts),
    render: (conversation, workspacePath) => {
      running = conversation.turn !== "idle";
      draw(conversation, workspacePath);
      stop.hidden = !running;
      stop.disabled = conversation.turn === "stopping";
      send.hidden = running;
      showSend();
    },
    showUnavailable: (reason) => {
      unavailable.hidden = reason === null;
      unavailable.textContent = reason ?? "";
      input.field.disabled = reason !== null;
      unavailableShown = reason !== null;
      showSend();
    },
    draft: () => input.field.value,
    showDraft: (text) => {
      input.field.value = text;
      input.fit();
    },
    focus: () => input.field.focus(),
  };
}
