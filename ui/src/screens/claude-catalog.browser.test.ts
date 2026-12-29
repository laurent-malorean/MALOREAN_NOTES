import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { agentMapHeadline } from "../state/agent-map";
import { durationText, summaryText } from "../state/claude-column";
import { countText } from "../state/mcp-servers";
import { createAccountView } from "./claude-account-view";
import { CLAUDE_COLUMN, createClaudeColumnView } from "./claude-column-view";
import { createInputBarView } from "./claude-input-bar-view";
import { createConversationTabsView } from "./claude-tabs-view";
import { memoryStorage } from "../../test-support/storage";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit à quelques textes de la colonne Claude Code. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": ["commun-claude-code = Claude Code"].join("\n"),
    "/locales/en/claude.ftl": [
      "claude-message-placeholder = Your message to Claude",
      "claude-envoyer-aide = Send (Enter)",
      "claude-compte-changer = Switch account",
      "claude-onglet-fermer-nomme = Close the conversation tab « { $titre } »",
      "claude-duree-secondes = { $secondes } sec",
      "claude-jetons =\n    { $nombre ->\n        [one] { $nombre } token\n       *[other] { $nombre } tokens\n    }",
      "claude-bilan = { $duree } - { $jetons }",
      "claude-agents-pastille =\n    { $nombre ->\n        [one] ● { $nombre } agent\n       *[other] ● { $nombre } agents\n    }",
      "claude-serveurs-nombre =\n    { $nombre ->\n        [1] { $nombre } server\n       *[other] { $nombre } servers\n    }",
    ].join("\n"),
  };
}

const container = () => document.createElement("div");

describe("la colonne Claude Code lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    const column = container();
    createClaudeColumnView(column, columnHandlers(), CLAUDE_COLUMN, memoryStorage());
    expect(column.querySelector("textarea")?.placeholder).toBe("Votre message à Claude");
    expect(column.querySelector("[data-send]")?.getAttribute("title")).toBe("Envoyer (Entrée)");
    expect(column.querySelector("[data-close]")?.getAttribute("aria-label")).toBe(
      "Masquer la colonne Claude Code",
    );
    expect(durationText(2500)).toBe("2,5 s");
    expect(summaryText(12_300, 1234)).toBe("12,3 s · 1 234 jetons");
    expect(agentMapHeadline({ agents: [] })).toBe("0 sous-agent");
    expect(countText([])).toBe("0 serveurs");
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const column = container();
    createClaudeColumnView(column, columnHandlers(), CLAUDE_COLUMN, memoryStorage());
    expect(column.querySelector("textarea")?.placeholder).toBe("Your message to Claude");
    expect(column.querySelector("[data-send]")?.getAttribute("title")).toBe("Send (Enter)");
    // Pas encore traduit : le français prend le relais.
    expect(column.querySelector("[data-close]")?.getAttribute("aria-label")).toBe(
      "Masquer la colonne Claude Code",
    );
    expect(durationText(2500)).toBe("2.5 sec");
    expect(summaryText(12_300, 1234)).toBe("12.3 sec - 1,234 tokens");
    expect(countText([])).toBe("0 servers");
  });

  it("écrit les textes du catalogue dans le HTML sans les lire comme du balisage", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/claude.ftl": 'claude-compte-changer = Switch <b>"account"</b> & more',
    });
    setLanguage("en");
    const account = document.createElement("div");
    createAccountView(account, document.createElement("button"), accountHandlers());
    expect(account.querySelector("[data-change-account]")?.textContent).toBe(
      'Switch <b>"account"</b> & more',
    );
    expect(account.querySelector("[data-change-account] b")).toBeNull();
  });

  it("traduit les onglets de conversation et la barre de saisie", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    const bar = container();
    createConversationTabsView(bar, { showTab: () => undefined, closeTab: () => undefined })([
      { id: 1, title: "Notes", running: false, active: true },
    ]);
    expect(bar.querySelector(".claude-tab-close")?.getAttribute("aria-label")).toBe(
      "Close the conversation tab « Notes »",
    );
    const chips = container();
    const input = createInputBarView(chips, {
      chooseSettings: () => undefined,
      showAgentMap: () => undefined,
      attach: () => undefined,
      detach: () => undefined,
    });
    const running = (id: string) =>
      ({
        id,
        parent: null,
        description: id,
        state: "running",
        durationMs: null,
        tokens: null,
        actions: 0,
      }) as const;
    input.showAgents({ agents: [running("A"), running("B")] });
    expect(chips.querySelector(".claude-agents-chip")?.textContent).toBe("● 2 agents");
    input.showElapsed(7000);
    expect(chips.querySelector(".claude-elapsed")?.textContent).toBe("7 sec");
  });
});

function columnHandlers() {
  const nothing = () => undefined;
  return {
    send: nothing,
    stop: nothing,
    newConversation: nothing,
    allowChanges: nothing,
    openAddress: nothing,
    close: nothing,
    openNote: nothing,
    markdown: (text: string) => Promise.resolve(text),
    chooseSettings: nothing,
    attach: nothing,
    detach: nothing,
    showTab: nothing,
    closeTab: nothing,
  };
}

function accountHandlers() {
  const nothing = () => undefined;
  return {
    changeAccount: nothing,
    logOut: nothing,
    logIn: nothing,
    cancelLogin: nothing,
    copyAddress: nothing,
  };
}
