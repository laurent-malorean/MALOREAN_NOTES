// Onglets de conversation de la colonne Claude Code : ceux de chaque espace de travail, par son
// dossier, et les tours qui courent (un par onglet au plus, fiche 0195), chacun avec l'onglet qui l'a
// lancé, à qui vont ses événements même quand un autre est montré (fiche 0032).
import {
  type ConversationTab,
  type ConversationTabs,
  NO_CONVERSATION_TABS,
  tabUpdated,
} from "../state/claude-tabs";

/** Un onglet de conversation : son espace de travail et son identifiant. */
export interface TabPlace {
  readonly workspace: string;
  readonly tab: number;
}

/** Un tour qui court : son numéro, et depuis quand. */
export interface RunningTurn {
  readonly turn: number;
  readonly since: number;
}

export interface ConversationTabsKeeper {
  /** Les onglets de l'espace de travail ouvert. */
  shown(): ConversationTabs;
  /** Vrai si un onglet répond, dans n'importe quel espace de travail. */
  replying(): boolean;
  /** Le tour de l'onglet `id` de l'espace de travail ouvert ; rien s'il ne répond pas. */
  turnOf(id: number): RunningTurn | null;
  /** L'onglet qui a lancé le tour `turn` ; rien si ce tour est fini ou inconnu. */
  placeOf(turn: number): TabPlace | null;
  /** Les onglets de l'espace de travail ouvert changent par `change`. */
  changeShown(change: (tabs: ConversationTabs) => ConversationTabs): void;
  /** L'onglet `at` change par `change`, même s'il n'est pas montré ; fermé, rien ne change. */
  changeTab(at: TabPlace, change: (tab: ConversationTab) => ConversationTab): void;
  /** Garde le brouillon de l'onglet `at`, sans rien remontrer ; fermé, rien n'est gardé. */
  keepDraft(at: TabPlace, draft: string): void;
  /** Un tour commence dans l'onglet `at` ; rend son numéro. */
  started(at: TabPlace): number;
  /** Le tour `turn` est fini. */
  ended(turn: number): void;
  /** Oublie toutes les conversations : chaque espace de travail repart d'un onglet vide. */
  forget(): void;
}

/** `here` : le dossier de l'espace de travail ouvert ; `changed` : à chaque changement. */
export function createConversationTabsKeeper(
  here: () => string,
  changed: () => void,
): ConversationTabsKeeper {
  const byWorkspace = new Map<string, ConversationTabs>();
  const turns = new Map<number, TabPlace & RunningTurn>();
  let lastTurn = 0;
  const tabsOf = (workspace: string) => byWorkspace.get(workspace) ?? NO_CONVERSATION_TABS;
  type Change = (tabs: ConversationTabs) => ConversationTabs;
  const set = (workspace: string, next: Change) => {
    byWorkspace.set(workspace, next(tabsOf(workspace)));
  };
  const change = (workspace: string, next: Change) => {
    set(workspace, next);
    changed();
  };
  return {
    shown: () => tabsOf(here()),
    replying: () => turns.size > 0,
    turnOf: (id) =>
      [...turns.values()].find(({ workspace, tab }) => workspace === here() && tab === id) ?? null,
    placeOf: (turn) => turns.get(turn) ?? null,
    changeShown: (next) => change(here(), next),
    changeTab: (at, next) => change(at.workspace, (tabs) => tabUpdated(tabs, at.tab, next)),
    keepDraft: (at, draft) =>
      set(at.workspace, (tabs) => tabUpdated(tabs, at.tab, (tab) => ({ ...tab, draft }))),
    started: ({ workspace, tab }) => {
      // Tiré de l'heure : la page rechargée ne reprend pas le numéro d'un tour encore en cours.
      const since = Date.now();
      lastTurn = Math.max(since, lastTurn + 1);
      turns.set(lastTurn, { workspace, tab, turn: lastTurn, since });
      return lastTurn;
    },
    ended: (turn) => turns.delete(turn),
    forget: () => {
      byWorkspace.clear();
      changed();
    },
  };
}
