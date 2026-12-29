import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaudeEventItem } from "../bridge";
import { emptyText, stoppedText } from "../screens/claude-column-view";
import { CLAUDE_TEXTS } from "../state/assistant";
import { createLayout, type Layout } from "../screens/layout";
import { allowChangesMessage } from "../state/claude-column";
import { type ClaudeColumn, createClaudeColumn } from "./claude-column";

const settle = () => vi.advanceTimersByTimeAsync(0);

let layout: Layout;
let column: ClaudeColumn;
let log: string[];
let turns: { id: number; resolve: () => void; reject: (error: unknown) => void }[];
let announce: (event: ClaudeEventItem, turn?: number) => void;
/** Le dernier tour envoyé, à qui vont les événements annoncés sans autre précision. */
let lastTurn = 0;
let workspacePath: string;
let showNote: (path: string) => void;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout"] });
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  layout = createLayout(root);
  log = [];
  turns = [];
  workspacePath = "/Users/moi/Notes";
  column = createClaudeColumn({
    backend: {
      claudeStatus: async () => ({ kind: "ready", email: null, organization: null }),
      sendToClaude: (turn, message, conversation, _settings, allowed) =>
        new Promise((resolve, reject) => {
          lastTurn = turn;
          log.push(
            `envoyer ${message} dans ${conversation ?? "une neuve"}${allowed ? " (autorisé)" : ""}`,
          );
          turns.push({ id: turn, resolve: () => resolve(null), reject });
        }),
      stopClaude: async (turn) => (
        log.push(`arrêter ${turns.findIndex(({ id }) => id === turn) + 1}`),
        null
      ),
      onClaudeEvent: async (handler) => (
        (announce = (event, turn = lastTurn) => handler(turn, event)),
        () => {}
      ),
      errorMessage: (error) => String((error as { message: string }).message),
      listAllNotes: async () => [],
      logOutOfClaude: async () => null,
      logInToClaude: async () => null,
      onClaudeSignIn: async () => () => {},
      copyPlainText: async () => null,
      openWebAddress: async () => null,
      onClaudeShowsNote: async (handler) => ((showNote = handler), () => {}),
      onClaudeAsksView: async () => () => {},
      answerView: async () => null,
    },
    layout,
    workspace: { path: () => workspacePath },
    columns: {
      current: () => ({
        list: [{ id: 0, tabs: [], activeTab: null, width: 1 }],
        active: 0,
        nextId: 1,
      }),
    },
    storage: {
      getItem: (key) =>
        key === "malorean.settings" ? JSON.stringify({ claudeChangesAfterWeb: "ask" }) : null,
      setItem: () => {},
      removeItem: () => {},
    },
    openNote: (path) => log.push(`ouvrir ${path}`),
    error: (error) => log.push(`erreur ${String(error)}`),
  });
});

afterEach(() => vi.useRealTimers());

const find = <T extends HTMLElement>(selector: string) =>
  layout.claudeColumn.querySelector(selector) as T;
const shown = () => [...find(".claude-conversation").children].map((e) => e.textContent);
const titles = () =>
  [...layout.claudeColumn.querySelectorAll(".claude-tab")].map(
    (tab) =>
      `${tab.querySelector(".claude-tab-running") ? "● " : ""}${tab.textContent?.slice(0, -1)}`,
  );
const tab = (id: number) => find(`[data-tab="${id}"]`);
const newConversation = () => find("[data-new-conversation]").click();

function send(text: string) {
  find<HTMLTextAreaElement>(".claude-input").value = text;
  find("[data-send]").click();
}

/** Un tour complet dans l'onglet montré, qui annonce la conversation `id`. */
async function answeredIn(id: string, text: string) {
  send(text);
  announce({ kind: "conversationStarted", conversation: id });
  turns.at(-1)?.resolve();
  await settle();
}

describe("onglets de conversation de la colonne Claude Code", () => {
  it("un seul onglet au départ ; le premier message lui donne son titre", async () => {
    expect(titles()).toEqual(["Nouvelle conversation"]);
    await answeredIn("c1", "Range mes notes de la semaine dernière");
    expect(titles()).toEqual(["Range mes notes de la semaine…"]);
  });

  it("chaque onglet continue sa propre conversation", async () => {
    await answeredIn("c1", "Un");
    newConversation();
    expect(titles()).toEqual(["Un", "Nouvelle conversation"]);
    expect(shown()).toEqual([emptyText()]);
    await answeredIn("c2", "Deux");
    tab(1).click();
    expect(shown()).toEqual(["Un"]);
    send("Encore un");
    turns.at(-1)?.resolve();
    await settle();
    tab(2).click();
    send("Encore deux");
    expect(log).toEqual([
      "envoyer Un dans une neuve",
      "envoyer Deux dans une neuve",
      "envoyer Encore un dans c1",
      "envoyer Encore deux dans c2",
    ]);
  });

  it("le tour suit l'onglet qui l'a lancé, même quand un autre est montré", async () => {
    send("Un");
    newConversation();
    announce({ kind: "message", agent: null, text: "Réponse" });
    expect(shown()).toEqual([emptyText()]);
    expect(titles()).toEqual(["● Un", "Nouvelle conversation"]);
    tab(1).click();
    expect(shown()).toEqual(["Un", "Réponse", CLAUDE_TEXTS.working()]);
  });

  it("deux conversations répondent en même temps, chacune dans son onglet", async () => {
    send("Un");
    newConversation();
    expect(find<HTMLButtonElement>("[data-send]").disabled).toBe(false);
    expect(find("[data-stop]").hidden).toBe(true);
    send("Deux");
    expect(log).toEqual(["envoyer Un dans une neuve", "envoyer Deux dans une neuve"]);
    expect(turns[0]?.id).not.toBe(turns[1]?.id);
    expect(titles()).toEqual(["● Un", "● Deux"]);
    announce({ kind: "message", agent: null, text: "Réponse à un" }, turns[0]?.id);
    announce({ kind: "message", agent: null, text: "Réponse à deux" }, turns[1]?.id);
    expect(shown()).toEqual(["Deux", "Réponse à deux", CLAUDE_TEXTS.working()]);
    turns[1]?.resolve();
    await settle();
    expect(titles()).toEqual(["● Un", "Deux"]);
    tab(1).click();
    expect(shown()).toEqual(["Un", "Réponse à un", CLAUDE_TEXTS.working()]);
  });

  it("Arrêter vise la réponse de l'onglet montré ; les autres continuent", async () => {
    send("Un");
    newConversation();
    send("Deux");
    tab(1).click();
    find("[data-stop]").click();
    expect(log.at(-1)).toBe("arrêter 1");
    turns[0]?.reject({ message: "arrêtée" });
    await settle();
    expect(titles()).toEqual(["Un", "● Deux"]);
    expect(shown()).toEqual(["Un", stoppedText()]);
  });

  it("le compte ne change pas tant qu'une conversation répond", async () => {
    const changing = () => find<HTMLButtonElement>(".claude-account button");
    layout.claudeButton.click();
    await settle();
    send("Un");
    newConversation();
    send("Deux");
    turns[1]?.resolve();
    await settle();
    expect(changing().disabled).toBe(true);
    turns[0]?.resolve();
    await settle();
    expect(changing().disabled).toBe(false);
  });

  it("la réponse d'un autre onglet ne redessine pas la conversation montrée", async () => {
    await answeredIn("c1", "Un");
    newConversation();
    send("Deux");
    tab(1).click();
    const message = find(".claude-user");
    announce({ kind: "message", agent: null, text: "Réponse" });
    expect(find(".claude-user")).toBe(message);
  });

  it("la durée de la réponse ne se montre que sur l'onglet qui répond", async () => {
    send("Un");
    await vi.advanceTimersByTimeAsync(2000);
    const elapsed = () => find(".claude-elapsed");
    expect(elapsed().hidden).toBe(false);
    newConversation();
    expect(elapsed().hidden).toBe(true);
    tab(1).click();
    expect(elapsed().hidden).toBe(false);
    expect(elapsed().textContent).toBe("2 s");
  });

  it("fermer l'onglet qui répond arrête son tour ; ce qui en arrive encore est ignoré", async () => {
    send("Un");
    newConversation();
    tab(1).click();
    find(`[data-tab="1"] .claude-tab-close`).click();
    expect(log).toEqual(["envoyer Un dans une neuve", "arrêter 1"]);
    expect(titles()).toEqual(["Nouvelle conversation"]);
    announce({ kind: "message", agent: null, text: "Trop tard" });
    expect(shown()).toEqual([emptyText()]);
    turns[0]?.reject({ message: "arrêtée" });
    await settle();
    expect(shown()).toEqual([emptyText()]);
  });

  it("fermer un autre onglet n'arrête rien ; fermer le dernier laisse un onglet vide", async () => {
    await answeredIn("c1", "Un");
    newConversation();
    find(`[data-tab="1"] .claude-tab-close`).click();
    expect(titles()).toEqual(["Nouvelle conversation"]);
    await answeredIn("c2", "Deux");
    find(`[data-tab="2"] .claude-tab-close`).click();
    expect(titles()).toEqual(["Nouvelle conversation"]);
    expect(shown()).toEqual([emptyText()]);
    send("Trois");
    expect(log).toEqual([
      "envoyer Un dans une neuve",
      "envoyer Deux dans une neuve",
      "envoyer Trois dans une neuve",
    ]);
  });

  it("un événement hors d'un tour ne change rien", async () => {
    await answeredIn("c1", "Un");
    announce({ kind: "message", agent: null, text: "Égaré" });
    expect(shown()).toEqual(["Un"]);
  });

  it("chaque espace de travail a ses onglets", async () => {
    await answeredIn("c1", "Un");
    newConversation();
    workspacePath = "/Users/moi/Travail";
    column.follow();
    expect(titles()).toEqual(["Nouvelle conversation"]);
    workspacePath = "/Users/moi/Notes";
    column.follow();
    expect(titles()).toEqual(["Un", "Nouvelle conversation"]);
    expect(find('[data-tab="1"]').getAttribute("aria-selected")).toBe("false");
    expect(find('[data-tab="2"]').getAttribute("aria-selected")).toBe("true");
  });

  describe("le brouillon", () => {
    const input = () => find<HTMLTextAreaElement>(".claude-input");

    it("chaque onglet garde le sien, même pendant une réponse", () => {
      send("Un");
      newConversation();
      input().value = "Pas encore envoyé";
      tab(1).click();
      expect(input().value).toBe("");
      input().value = "La suite";
      tab(2).click();
      expect(input().value).toBe("Pas encore envoyé");
      announce({ kind: "message", agent: null, text: "Réponse" });
      expect(input().value).toBe("Pas encore envoyé");
      tab(1).click();
      expect(input().value).toBe("La suite");
    });

    it("un message envoyé ne revient pas ; une nouvelle conversation commence vide", async () => {
      input().value = "Avant";
      newConversation();
      expect(input().value).toBe("");
      tab(1).click();
      await answeredIn("c1", "Avant");
      tab(2).click();
      tab(1).click();
      expect(input().value).toBe("");
    });

    it("fermer un onglet jette son brouillon et montre celui de son voisin", () => {
      input().value = "Gardé";
      newConversation();
      input().value = "Jeté";
      find(`[data-tab="2"] .claude-tab-close`).click();
      expect(input().value).toBe("Gardé");
    });

    it("chaque espace de travail a les siens", () => {
      input().value = "Des notes";
      workspacePath = "/Users/moi/Travail";
      column.follow();
      expect(input().value).toBe("");
      input().value = "Du travail";
      workspacePath = "/Users/moi/Notes";
      column.follow();
      expect(input().value).toBe("Des notes");
    });

    it("changer de compte oublie les conversations, pas le message en cours d'écriture", async () => {
      layout.claudeButton.click();
      await settle();
      newConversation();
      input().value = "À envoyer";
      [...layout.claudeColumn.querySelectorAll<HTMLButtonElement>(".claude-account button")]
        .find((button) => button.textContent === "Se déconnecter")
        ?.click();
      await settle();
      expect(titles()).toEqual(["Nouvelle conversation"]);
      expect(input().value).toBe("À envoyer");
    });
  });

  it("une note montrée par Claude, par un outil de l'application, s'ouvre", () => {
    showNote("Travail/a.md");
    expect(log).toEqual(["ouvrir Travail/a.md"]);
  });

  it("les modifications retenues s'autorisent dans la conversation de leur onglet", async () => {
    send("Cherche et note");
    announce({ kind: "conversationStarted", conversation: "c1" });
    announce({
      kind: "actionStarted",
      agent: null,
      id: "w",
      action: "edit",
      tool: null,
      target: "a.md",
    });
    announce({ kind: "changeHeldBack", id: "w" });
    turns[0]?.resolve();
    await settle();
    newConversation();
    tab(1).click();
    find(".claude-allow-changes").click();
    expect(log.at(-1)).toBe(`envoyer ${allowChangesMessage()} dans c1 (autorisé)`);
    expect(titles()).toEqual(["● Cherche et note", "Nouvelle conversation"]);
  });
});
