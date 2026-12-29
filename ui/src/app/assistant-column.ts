// Colonne d'un assistant (Claude Code ou Codex, fiche 0176) : affichée ou masquée par sa commande ;
// à l'ouverture, demande si l'assistant peut répondre. Tient les onglets de conversation de chaque
// espace de travail (« Nouvelle conversation » en ouvre un) ; envoie les messages de l'onglet
// montré, avec les réglages du tour et les notes jointes, dans sa conversation ; suit les
// événements du tour en cours (un seul à la fois, tous onglets confondus) dans l'onglet qui l'a
// lancé, et sa durée ; l'arrête ; autorise les modifications retenues par le garde-fou du web ; une
// note modifiée par l'assistant s'ouvre d'un clic. La carte des agents et la charge (version du
// modèle, limite d'utilisation, contexte) suivent les mêmes événements ; le compte se montre et se
// change en haut de la colonne (fiche 0032).
import type * as Bridge from "../bridge";
import { detailText, errorMessage } from "../bridge/error-message";
import { noteHtml } from "../rendering/note-html";
import {
  type ClaudeColumnView,
  type ColumnAssistant,
  createClaudeColumnView,
} from "../screens/claude-column-view";
import type { AssistantSettings } from "../state/assistant";
import type { AssistantStatus } from "../state/claude-account";
import { type Account, type AccountBackend, createAssistantAccount } from "./claude-account";
import { createInputBar, type InputBar, type InputBarDeps } from "./claude-input-bar";
import { allowChangesMessage } from "../state/claude-column";
import { messageWithNotes } from "../state/claude-input-bar";
import { type ConversationTabsKeeper, createConversationTabsKeeper } from "./claude-tabs";
import {
  activeConversationTab,
  type ConversationTabs,
  tabClosed,
  tabEventReceived,
  tabMessageSent,
  tabOpened,
  tabShown,
  tabStopAsked,
  tabTitle,
  tabTurnEnded,
  tabUpdated,
} from "../state/claude-tabs";

/** L'assistant, vu du moteur : son état, ses tours, ses événements et son compte. */
export interface AssistantBackend
  extends AccountBackend, Pick<typeof Bridge, "listAllNotes" | "openWebAddress"> {
  status(): Promise<AssistantStatus>;
  send(
    message: string,
    conversation: string | null,
    settings: AssistantSettings,
    changesAllowed: boolean,
  ): Promise<null>;
  onEvent(handler: (event: Bridge.ClaudeEventItem) => void): Promise<unknown>;
}

export interface AssistantColumnDeps extends Pick<InputBarDeps, "picker" | "columns" | "storage"> {
  readonly backend: AssistantBackend;
  /** Ses textes, ses modèles, son icône et sa commande. */
  readonly assistant: ColumnAssistant;
  /** La colonne, et le bouton de la barre qui l'affiche ou la masque. */
  readonly column: HTMLElement;
  readonly button: HTMLElement;
  /** Le dossier de l'espace de travail ouvert. */
  readonly workspace: { path(): string };
  /** Le réglage « Après une lecture du web » : les modifications de notes restent permises. */
  changesAllowed(): boolean;
  /** Ouvre une note modifiée par l'assistant dans la colonne active. */
  openNote(path: string): void;
  /** La colonne s'affiche : l'autre colonne d'assistant se masque (une seule à la fois). */
  showing?(): void;
  error(error: unknown): void;
}

export interface AssistantColumn {
  /** Affiche la colonne, ou la masque. */
  toggle(): void;
  /** Masque la colonne si elle est affichée ; son tour en cours continue. */
  hide(): void;
  /**
   * Suit l'espace de travail ouvert (un autre montre ses onglets de conversation) et la note de la
   * colonne active, jointe au message.
   */
  follow(): void;
}

/** Les images d'un message de l'assistant ne sont pas chargées : il n'en montre que le texte. */
const markdown = (text: string) => noteHtml(text, { resolveImage: () => "" });

/**
 * Demande si l'assistant peut répondre, et avec quel compte ; le dit, remontre ses réglages (ses
 * modèles ont pu arriver avec), puis met le curseur dans la zone du message.
 */
async function checkStatus(
  view: ClaudeColumnView,
  { backend, assistant }: AssistantColumnDeps,
  account: Account,
  bar: InputBar,
) {
  view.showUnavailable(assistant.texts.checking());
  account.showStatus(null);
  const status = await backend.status().catch((error: unknown): AssistantStatus => ({
    kind: "unavailable",
    text: detailText(backend.errorMessage(error)),
  }));
  view.showUnavailable(status.kind === "unavailable" ? errorMessage(status.text) : null);
  account.showStatus(status);
  view.showSettings(bar.settings());
  view.focus();
}

/** Affiche la colonne, ou la masque ; `shown` est appelé quand elle s'affiche. */
function toggler({ column, button, showing }: AssistantColumnDeps, shown: () => void) {
  return () => {
    const hidden = !column.hidden;
    if (!hidden) showing?.();
    column.hidden = hidden;
    button.setAttribute("aria-pressed", String(!hidden));
    if (!hidden) shown();
  };
}

/** Le menu du compte, ouvert par le nom de la colonne ; `changed` oublie les conversations. */
function accountOf(
  deps: AssistantColumnDeps,
  view: ClaudeColumnView,
  bar: InputBar,
  changed: () => void,
): Account {
  const find = (selector: string) => deps.column.querySelector(selector);
  const account: Account = createAssistantAccount(
    find(".claude-account") as HTMLElement,
    find(".claude-account-toggle") as HTMLButtonElement,
    {
      ...{ backend: deps.backend, texts: deps.assistant.texts, error: deps.error, changed },
      refresh: () => void checkStatus(view, deps, account, bar),
      busy: (reason) => view.showUnavailable(reason),
    },
  );
  return account;
}

/**
 * Suit l'espace de travail ouvert (un autre montre ses onglets de conversation, par `show`) et la
 * note de la colonne active, jointe au message.
 */
function workspaceFollower(
  workspace: AssistantColumnDeps["workspace"],
  bar: InputBar,
  show: () => void,
) {
  let current = workspace.path();
  return () => {
    const changed = workspace.path() !== current;
    bar.follow(changed);
    if (!changed) return;
    current = workspace.path();
    show();
  };
}

/** Ce que la barre des onglets montre de chaque onglet de conversation. */
const shownTabs = ({ tabs, active }: ConversationTabs) =>
  tabs.map((tab) => ({
    id: tab.id,
    title: tabTitle(tab),
    running: tab.conversation.turn !== "idle",
    active: tab.id === active,
  }));

/**
 * Commence un tour dans l'onglet montré : `text` dans sa conversation, `message` envoyé à
 * l'assistant dans la conversation de l'onglet ; ses événements et sa fin vont à cet onglet.
 */
function player(
  { backend }: Pick<AssistantColumnDeps, "backend">,
  tabs: ConversationTabsKeeper,
  bar: InputBar,
  here: () => string,
) {
  return (text: string, notes: readonly string[], message: string, allowed: boolean) => {
    const tab = activeConversationTab(tabs.shown());
    const at = { workspace: here(), tab: tab.id };
    const ended = (error: string | null) => {
      tabs.started(null);
      tabs.changeTab(at, (shown) => tabTurnEnded(shown, error));
    };
    tabs.started({ ...at, since: Date.now() });
    tabs.changeTab(at, (shown) => tabMessageSent(shown, text, notes));
    backend.send(message, tab.conversationId, bar.settings(), allowed).then(
      () => ended(null),
      (error: unknown) => ended(backend.errorMessage(error)),
    );
  };
}

export function createAssistantColumn(deps: AssistantColumnDeps): AssistantColumn {
  const { backend, assistant } = deps;
  const here = () => deps.workspace.path();
  const tabs = createConversationTabsKeeper(here, () => show());
  /** L'onglet montré est celui dont le tour court. */
  const replyingSince = () => tabs.runningSince(tabs.shown().active);
  const replying = () => replyingSince() !== null;
  const bar = createInputBar({ ...deps, catalog: assistant.catalog, replyingSince }, () => view);
  const show = () => {
    const tab = activeConversationTab(tabs.shown());
    view.showTabs(shownTabs(tabs.shown()));
    view.render(tab.conversation, here(), tabs.turn() !== null && !replying());
    view.showAgents(tab.agents);
    bar.showConversation(tab.load);
    account.turnRunning(tabs.turn() !== null);
  };
  const play = player(deps, tabs, bar, here);
  const send = (text: string) => {
    const notes = bar.sent();
    play(
      text,
      notes.map((note) => note.title),
      messageWithNotes(text, notes),
      deps.changesAllowed(),
    );
  };
  const view: ClaudeColumnView = createClaudeColumnView(
    deps.column,
    {
      ...{ send, openNote: deps.openNote, markdown, close: () => toggle() },
      ...{ chooseSettings: bar.chooseSettings, attach: bar.attach, detach: bar.detach },
      openAddress: (address) => void backend.openWebAddress(address).catch(deps.error),
      // Les modifications retenues par le garde-fou du web, autorisées pour ce seul tour.
      allowChanges: () => play(allowChangesMessage(), [], allowChangesMessage(), true),
      stop: () => {
        tabs.changeShown((shown) => tabUpdated(shown, shown.active, tabStopAsked));
        backend.stop().catch(deps.error);
      },
      newConversation: () => (tabs.changeShown(tabOpened), view.focus()),
      showTab: (id) => tabs.changeShown((shown) => tabShown(shown, id)),
      // Fermer l'onglet dont le tour court arrête d'abord ce tour.
      closeTab: (id) => {
        if (tabs.runningSince(id) !== null) backend.stop().catch(deps.error);
        tabs.changeShown((shown) => tabClosed(shown, id));
      },
    },
    assistant,
    deps.storage,
  );
  // Un autre compte ne peut pas continuer ces conversations (le compte ne change que hors d'un tour).
  const account = accountOf(deps, view, bar, () => tabs.forget());
  const toggle = toggler(deps, () => void checkStatus(view, deps, account, bar));
  void backend.onEvent((event) => {
    bar.heard(event);
    const turn = tabs.turn();
    if (turn !== null) tabs.changeTab(turn, (tab) => tabEventReceived(tab, event));
  });
  show();
  view.showSettings(bar.settings());
  const follow = workspaceFollower(deps.workspace, bar, show);
  follow();
  return { toggle, follow, hide: () => void (deps.column.hidden || toggle()) };
}
