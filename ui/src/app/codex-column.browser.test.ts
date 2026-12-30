import { beforeEach, describe, expect, it } from "vitest";
import type {
  ClaudeEventItem,
  CodexModelItem,
  CodexStatusItem,
  CodexTurnSettingsItem,
} from "../bridge";
import { detailText } from "../bridge/error-message";
import { connectPanelEdges } from "../components/assembled/panel-edges";
import { createLayout, type Layout } from "../screens/layout";
import { columnsStarted } from "../state/columns";
import { type AssistantColumn } from "./assistant-column";
import { createCodexColumn } from "./codex-column";

const READY: CodexStatusItem = { kind: "ready", email: "moi@example.com", plan: "plus" };
const COMMON = ["low", "medium", "high", "extraHigh", "max"] as const;
const MODELS: CodexModelItem[] = [
  { id: "gpt-6-sol", label: "GPT-6-Sol", efforts: [...COMMON, "ultra"] },
  { id: "gpt-6-luna", label: "GPT-6-Luna", efforts: [...COMMON] },
];

let layout: Layout;
let column: AssistantColumn;
let log: string[];
let status: CodexStatusItem;
let models: () => Promise<typeof MODELS>;
let sent: { message: string; settings: CodexTurnSettingsItem; allowed: boolean }[];
let announce: (event: ClaudeEventItem, turn?: number) => void;
/** Le dernier tour envoyé, à qui vont les événements annoncés sans autre précision. */
let lastTurn = 0;
let signIn: (address: string) => void;
let stored: Map<string, string>;
let finishTurn: () => void;

const storage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
};

function createColumn() {
  return createCodexColumn({
    backend: {
      codexStatus: async () => (log.push("état"), status),
      codexModels: () => (log.push("modèles"), models()),
      sendToCodex: (turn, message, _conversation, settings, allowed) =>
        new Promise((resolve) => {
          lastTurn = turn;
          sent.push({ message, settings, allowed });
          finishTurn = () => resolve(null);
        }),
      stopCodex: async () => (log.push("arrêter"), null),
      onCodexEvent: async (handler) => (
        (announce = (event, turn = lastTurn) => handler(turn, event)),
        () => {}
      ),
      logOutOfCodex: async () => (log.push("déconnecter"), null),
      logInToCodex: async () => (log.push("connecter"), null),
      onCodexSignIn: async (handler) => ((signIn = handler), () => {}),
      errorMessage: (error) => String((error as { message: string }).message),
      listAllNotes: async () => [],
      copyPlainText: async () => null,
      openWebAddress: async () => null,
    },
    layout,
    workspace: { path: () => "/Users/moi/Notes" },
    columns: { current: () => columnsStarted },
    storage,
    openNote: (path) => log.push(`ouvrir ${path}`),
    error: (error) => log.push(`erreur ${String(error)}`),
  });
}

const find = <T extends HTMLElement>(selector: string) =>
  layout.codexColumn.querySelector(selector) as T;
const settingsChoices = () =>
  [...layout.codexColumn.querySelectorAll(".claude-settings-menu [role=menuitemradio]")].map(
    (item) => item.textContent,
  );

function send(text: string) {
  find<HTMLTextAreaElement>(".claude-input").value = text;
  find<HTMLButtonElement>("[data-send]").click();
}

beforeEach(() => {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  layout = createLayout(root);
  layout.mainArea.hidden = false;
  log = [];
  status = READY;
  models = async () => MODELS;
  sent = [];
  stored = new Map();
  column = createColumn();
});

describe("colonne Codex (fiche 0176)", () => {
  it("garde, une fois remplie, le bord posé au lancement qui règle sa largeur", () => {
    connectPanelEdges(layout.mainArea, storage);
    const edge = find(".panel-edge");
    layout.codexButton.click();
    expect(find(".claude-input")).not.toBeNull();
    expect(layout.codexColumn.lastElementChild).toBe(edge);
    expect(layout.codexColumn.querySelectorAll(".panel-edge")).toHaveLength(1);
  });

  it("se remplit à sa première ouverture, par son bouton, et dit Codex partout", async () => {
    expect(layout.codexColumn.childElementCount).toBe(0);
    column.follow();
    layout.codexButton.click();
    expect(layout.codexColumn.hidden).toBe(false);
    expect(layout.codexButton.getAttribute("aria-pressed")).toBe("true");
    expect(find(".claude-account-toggle").textContent).toBe("Codex");
    expect(find(".claude-account-toggle").getAttribute("aria-controls")).toBe("codex-account-menu");
    expect(find("#codex-account-menu")).not.toBeNull();
    expect(find<HTMLTextAreaElement>(".claude-input").placeholder).toBe("Votre message à Codex");
    expect(find("[data-close]").getAttribute("aria-label")).toBe("Masquer la colonne Codex");
    await expect.poll(() => log).toEqual(["état", "modèles"]);
    expect(find(".claude-unavailable").hidden).toBe(true);
    find<HTMLButtonElement>("[data-close]").click();
    expect(layout.codexColumn.hidden).toBe(true);
  });

  it("propose les modèles que Codex a donnés, et envoie le modèle choisi", async () => {
    column.toggle();
    await expect.poll(settingsChoices).toContain("GPT-6-Luna");
    expect(settingsChoices().slice(0, 3)).toEqual(["Par défaut", "GPT-6-Sol", "GPT-6-Luna"]);
    const luna = [...layout.codexColumn.querySelectorAll<HTMLElement>("[role=menuitemradio]")].find(
      (item) => item.textContent === "GPT-6-Luna",
    );
    luna?.click();
    expect(find(".claude-settings-chip").textContent).toBe("GPT-6-Luna");
    expect(stored.get("malorean.codexSettings")).toBe('{"model":"gpt-6-luna","effort":null}');
    send("Bonjour");
    expect(sent).toEqual([
      { message: "Bonjour", settings: { model: "gpt-6-luna", effort: null }, allowed: false },
    ]);
  });

  it("propose « Ultra » seulement avec un modèle qui le déclare, et revient à « Max » avec un autre", async () => {
    column.toggle();
    await expect.poll(settingsChoices).toContain("GPT-6-Luna");
    const choose = (label: string) =>
      [...layout.codexColumn.querySelectorAll<HTMLElement>("[role=menuitemradio]")]
        .find((item) => item.textContent === label)
        ?.click();
    expect(settingsChoices()).not.toContain("Ultra");
    choose("GPT-6-Sol");
    expect(settingsChoices().slice(-2)).toEqual(["Max", "Ultra"]);
    choose("Ultra");
    expect(find(".claude-settings-chip").textContent).toBe("GPT-6-Sol · Ultra");
    send("Réfléchis fort");
    expect(sent.at(-1)?.settings).toEqual({ model: "gpt-6-sol", effort: "ultra" });
    choose("GPT-6-Luna");
    expect(settingsChoices()).not.toContain("Ultra");
    expect(find(".claude-settings-chip").textContent).toBe("GPT-6-Luna · Max");
    expect(stored.get("malorean.codexSettings")).toBe('{"model":"gpt-6-luna","effort":"max"}');
  });

  it("garde des modifications permises après le web selon son propre réglage", async () => {
    stored.set("malorean.settings", JSON.stringify({ codexChangesAfterWeb: "allow" }));
    column.toggle();
    await expect.poll(() => log).toEqual(["état", "modèles"]);
    send("Cherche sur le web");
    expect(sent.map(({ allowed }) => allowed)).toEqual([true]);
  });

  it("dit pourquoi Codex ne peut pas répondre, et ne lit pas ses modèles", async () => {
    status = { kind: "unavailable", text: detailText("Codex n'est pas installé sur ce Mac") };
    column.toggle();
    await expect
      .poll(() => find(".claude-unavailable").textContent)
      .toBe("Codex n'est pas installé sur ce Mac");
    expect(log).toEqual(["état"]);
    expect(find<HTMLTextAreaElement>(".claude-input").disabled).toBe(true);
  });

  it("sans ses modèles, la colonne reste utilisable, avec le modèle par défaut", async () => {
    models = () => Promise.reject(new Error("model/list"));
    column.toggle();
    await expect.poll(() => log).toEqual(["état", "modèles"]);
    expect(find(".claude-unavailable").hidden).toBe(true);
    expect(find(".claude-settings-chip").textContent).toBe("Modèle par défaut");
  });

  it("montre les événements de Codex dans l'onglet qui répond, et arrête le tour", async () => {
    column.toggle();
    await expect.poll(() => log).toEqual(["état", "modèles"]);
    send("Bonjour");
    announce({ kind: "message", agent: null, text: "Salut" });
    expect(find(".claude-conversation").textContent).toContain("Salut");
    find<HTMLButtonElement>("[data-stop]").click();
    await expect.poll(() => log).toContain("arrêter");
    finishTurn();
  });

  it("se déconnecte et se connecte par le menu du compte, avec l'adresse de Codex", async () => {
    column.toggle();
    await expect.poll(() => log).toEqual(["état", "modèles"]);
    expect(find(".claude-account").textContent).toContain("Compte ChatGPT · moi@example.com");
    find<HTMLButtonElement>("[data-log-out]").click();
    await expect.poll(() => log).toContain("déconnecter");
    signIn("https://auth.openai.com/x");
    expect(find(".claude-account").textContent).toContain("ChatGPT");
  });
});
