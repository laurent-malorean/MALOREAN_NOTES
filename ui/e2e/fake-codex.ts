// Codex simulé pour les parcours (fiche 0176) : connecté par défaut au compte `CODEX_ACCOUNT` ;
// `codex=missing` ou `codex=loggedOut` dans l'adresse donne la vérification correspondante, avec le
// message de Rust. Il offre les modèles `CODEX_MODELS`. Chaque message rejoue un tour sur le modèle
// du flux enregistré de `codex app-server` (`turn.jsonl`) : Codex cherche avec l'index, écrit
// `CODEX_NOTE` par son outil de modification de fichiers, répond, puis annonce la charge (session à
// 16 %, contexte à 42 %) et le bilan. `codexTurn=hanging` : le tour attend d'être arrêté.
// Se déconnecter le laisse déconnecté ; se connecter donne l'adresse `CODEX_SIGN_IN_ADDRESS`.
import { emit } from "@tauri-apps/api/event";
import type { ClaudeEventItem, CodexStatusItem, CodexTurnSettingsItem } from "../src/bridge";
import type { TurnStartItem } from "../src/bridge/generated/TurnStartItem";
import { detailText } from "./detail-text";
import { FIRST } from "./fake-workspaces";

type Handler = (args: Record<string, unknown>) => unknown;

/** La partie de la doublure qui tient Codex. */
export interface FakeCodex {
  /** Ce que la vérification de la connexion répond. */
  codex: CodexStatusItem;
  /** Comment se passe chaque tour : rejoué jusqu'au bout, ou arrêté à la demande. */
  codexTurn: "replayed" | "hanging";
  /** Les messages reçus, dans l'ordre. */
  codexMessages: string[];
  /** La conversation à continuer reçue avec chaque message, dans l'ordre (`null` : une neuve). */
  codexConversations: (string | null)[];
  /** Les réglages reçus avec chaque message, dans l'ordre. */
  codexSettings: CodexTurnSettingsItem[];
  /** Pour chaque message : vrai si les modifications après le web étaient autorisées. */
  codexChangesAllowed: boolean[];
  /** Les connexions et déconnexions demandées, dans l'ordre. */
  codexAccountCalls: string[];
}

/** Le compte (inventé) auquel le faux Codex est connecté. */
export const CODEX_ACCOUNT = { email: "moi@example.com", plan: "plus" };
export const CODEX_SIGN_IN_ADDRESS = "https://auth.openai.com/oauth/authorize?faux=1";
/** Les modèles que le faux Codex offre au compte (noms de ceux du vrai, mesurés le 09/12). */
export const CODEX_MODELS = [
  {
    id: "gpt-6.1-sol",
    label: "GPT-6.1-Sol",
    efforts: ["low", "medium", "high", "extraHigh", "max", "ultra"],
  },
  { id: "gpt-6-luna", label: "GPT-6-Luna", efforts: ["low", "medium", "high", "extraHigh", "max"] },
];

/** Les messages de Rust, par vérification de la connexion qui empêche Codex de répondre. */
export const CODEX_UNAVAILABLE: Record<string, string> = {
  missing:
    "Codex n'est pas installé sur ce Mac : installez l'application ChatGPT ou Codex, tapez « codex login » dans le Terminal, puis rouvrez la colonne Codex",
  loggedOut:
    "Codex n'est pas connecté à votre compte ChatGPT : cliquez sur « Se connecter », ou tapez « codex login » dans le Terminal puis rouvrez la colonne Codex",
};
export const CODEX_STOPPED = "la réponse de Codex a été arrêtée";

/** La note que Codex écrit pendant le tour rejoué, et son texte. */
export const CODEX_NOTE = { path: "liste.md", content: "# Liste\n\nÉcrit par Codex.\n" };

const BEFORE_WRITING: ClaudeEventItem[] = [
  { kind: "modelUsed", model: "gpt-6.1-sol" },
  {
    kind: "actionStarted",
    agent: null,
    id: "s",
    action: "appTool",
    tool: "search_notes",
    target: "liste",
  },
  { kind: "actionFinished", id: "s", succeeded: true },
  {
    kind: "actionStarted",
    agent: null,
    id: "w",
    action: "write",
    tool: null,
    target: `${FIRST.path}/${CODEX_NOTE.path}`,
  },
];

function afterWriting(): ClaudeEventItem[] {
  const now = Math.floor(Date.now() / 1000);
  return [
    { kind: "actionFinished", id: "w", succeeded: true },
    { kind: "changedNote", path: CODEX_NOTE.path },
    { kind: "message", agent: null, text: "J'ai écrit **la liste**." },
    {
      kind: "usageLimits",
      reached: false,
      windows: [
        { period: "session", percent: 16, resetsAt: now + 59 * 60 - 30 },
        { period: "week", percent: 12, resetsAt: now + 3 * 24 * 3600 },
      ],
    },
    { kind: "contextFilled", used: 109_200, size: 260_000 },
    { kind: "summary", failure: null, durationMs: 3100, tokens: 2345 },
  ];
}

/** Le temps entre deux événements : la réponse arrive au fil de l'eau. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 20));

async function announce(turn: number, events: readonly ClaudeEventItem[]) {
  for (const event of events) {
    await emit("codex-event", { turn, event });
    await pause();
  }
}

export function fakeCodexState(params: URLSearchParams): FakeCodex {
  const reason = CODEX_UNAVAILABLE[params.get("codex") ?? ""];
  return {
    codex:
      reason === undefined
        ? { kind: "ready", ...CODEX_ACCOUNT }
        : { kind: "unavailable", text: detailText(reason) },
    codexTurn: params.get("codexTurn") === "hanging" ? "hanging" : "replayed",
    codexMessages: [],
    codexConversations: [],
    codexSettings: [],
    codexChangesAllowed: [],
    codexAccountCalls: [],
  };
}

/**
 * Les commandes de Codex ; `write` écrit une note comme Codex, hors de l'application (le vrai Rust
 * l'apprend par la surveillance de l'espace de travail).
 */
export function fakeCodex(
  state: FakeCodex,
  write: (path: string, content: string) => Promise<void>,
): Record<string, Handler> {
  let started = 0;
  const stops = new Map<number, () => void>();
  const play = async (turn: number, conversation: string | null) => {
    started += conversation === null ? 1 : 0;
    await announce(turn, [
      { kind: "conversationStarted", conversation: conversation ?? `fil-${started}` },
      ...BEFORE_WRITING,
    ]);
    if (state.codexTurn === "hanging")
      await new Promise((_, reject) => stops.set(turn, () => reject({ message: CODEX_STOPPED })));
    await write(CODEX_NOTE.path, CODEX_NOTE.content);
    await announce(turn, afterWriting());
    return null;
  };
  return {
    codex_status: () => state.codex,
    codex_models: () => (state.codex.kind === "ready" ? CODEX_MODELS : []),
    send_to_codex: ({ turn, message, settings, changesAllowed }) => {
      const { id, conversation } = turn as TurnStartItem;
      state.codexMessages.push(String(message));
      state.codexConversations.push(conversation);
      state.codexSettings.push(settings as CodexTurnSettingsItem);
      state.codexChangesAllowed.push(changesAllowed === true);
      return play(id, conversation);
    },
    stop_codex: ({ turn }) => (stops.get(Number(turn))?.(), null),
    log_out_of_codex: () => {
      state.codexAccountCalls.push("logout");
      state.codex = { kind: "unavailable", text: detailText(CODEX_UNAVAILABLE.loggedOut ?? "") };
      return null;
    },
    log_in_to_codex: async () => {
      state.codexAccountCalls.push("login");
      await emit("codex-sign-in", CODEX_SIGN_IN_ADDRESS);
      state.codex = { kind: "ready", ...CODEX_ACCOUNT };
      return null;
    },
  };
}
