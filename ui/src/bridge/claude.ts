// Le pont vers Claude Code : son état, les tours, la connexion au compte, les outils et les espaces de travail offerts aux IA ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { ActionKindItem } from "./generated/ActionKindItem";
import type { AgentStateItem } from "./generated/AgentStateItem";
import type { AiWorkspaceItem } from "./generated/AiWorkspaceItem";
import type { AppToolItem } from "./generated/AppToolItem";
import type { ClaudeEventItem } from "./generated/ClaudeEventItem";
import type { ClaudeStatusItem } from "./generated/ClaudeStatusItem";
import type { ClaudeModelItem } from "./generated/ClaudeModelItem";
import type { ConnectionInfo } from "./generated/ConnectionInfo";
import type { ConnectionKeyItem } from "./generated/ConnectionKeyItem";
import type { EffortItem } from "./generated/EffortItem";
import type { LimitPeriodItem } from "./generated/LimitPeriodItem";
import type { TurnEventItem } from "./generated/TurnEventItem";
import type { TurnSettingsItem } from "./generated/TurnSettingsItem";
import type { TurnStartItem } from "./generated/TurnStartItem";
import type { UsageWindowItem } from "./generated/UsageWindowItem";

export type {
  ActionKindItem,
  AgentStateItem,
  AiWorkspaceItem,
  AppToolItem,
  ClaudeEventItem,
  ClaudeStatusItem,
  ClaudeModelItem,
  ConnectionInfo,
  ConnectionKeyItem,
  EffortItem,
  LimitPeriodItem,
  TurnSettingsItem,
  UsageWindowItem,
};

/** Si Claude Code est installé et connecté, sinon pourquoi et quoi faire ; le modèle n'est pas appelé. */
export const claudeStatus = () => invoke<ClaudeStatusItem>("claude_status");
/**
 * Commence le tour `turn` (un numéro neuf ; plusieurs tours peuvent courir en même temps, fiche 0195) :
 * envoie un message à Claude dans l'espace de travail ouvert, en continuant `conversation` (celle
 * de l'onglet de conversation, annoncée par `conversationStarted` ; `null` en commence une neuve),
 * avec le modèle et le niveau d'effort choisis ; se termine avec le tour. Après une lecture du web,
 * ses créations et modifications de notes sont retenues, sauf si `changesAllowed` (l'utilisateur
 * les autorise pour ce tour). Claude a aussi les outils de l'application, dont les modèles de note
 * (le dossier des modèles est celui que garde le moteur, fiche 0077). Les événements du tour
 * arrivent par `onClaudeEvent`.
 */
export const sendToClaude = (
  turn: number,
  message: string,
  conversation: string | null,
  settings: TurnSettingsItem,
  changesAllowed: boolean,
) =>
  invoke<null>("send_to_claude", {
    turn: { id: turn, conversation } satisfies TurnStartItem,
    message,
    settings,
    changesAllowed,
  });
/**
 * Arrête le tour `turn` (ce que Claude a déjà écrit reste écrit), les autres continuent ; `null` annule
 * la connexion en cours.
 */
export const stopClaude = (turn: number | null) => invoke<null>("stop_claude", { turn });
/** Déconnecte Claude Code de son compte Claude, pour tout le Mac (Terminal et VS Code compris). */
export const connectionInfo = () => invoke<ConnectionInfo>("connection_info");
export const createConnectionKey = () => invoke<ConnectionInfo>("create_connection_key");
export const revokeConnectionKey = () => invoke<null>("revoke_connection_key");
/** Les outils offerts aux IA, par partie : nom, partie et clé du résumé du catalogue (fiche 0110). */
export const listAppTools = () => invoke<AppToolItem[]>("list_app_tools");
/** Les espaces de travail et leur case « autorisé pour les IA » (fiche 0074). */
export const listAiWorkspaces = () => invoke<AiWorkspaceItem[]>("list_ai_workspaces");
/** Coche ou décoche un espace de travail pour les IA ; rend la liste à jour. */
export const setWorkspaceAllowed = (name: string, allowed: boolean) =>
  invoke<AiWorkspaceItem[]>("set_workspace_allowed", { name, allowed });
export const logOutOfClaude = () => invoke<null>("log_out_of_claude");
/**
 * Connecte Claude Code à un compte Claude, pour tout le Mac : le navigateur s'ouvre sur la page de
 * connexion, dont l'adresse arrive par `onClaudeSignIn` ; se termine avec la connexion.
 */
export const logInToClaude = () => invoke<null>("log_in_to_claude");
/** Même nom côté Rust (`CLAUDE_SIGN_IN`). */
const CLAUDE_SIGN_IN = "claude-sign-in";
/** Prévient de l'adresse de la page de connexion pendant une connexion de Claude Code. */
export const onClaudeSignIn = (handler: (address: string) => void) =>
  listen<string>(CLAUDE_SIGN_IN, (event) => handler(event.payload));
/** Même nom côté Rust (`CLAUDE_SHOWS_NOTE`). */
const CLAUDE_SHOWS_NOTE = "claude-shows-note";
/** Claude montre une note à l'utilisateur (outil de l'application) : son chemin, à ouvrir. */
export const onClaudeShowsNote = (handler: (path: string) => void) =>
  listen<string>(CLAUDE_SHOWS_NOTE, (event) => handler(event.payload));
/** Même nom côté Rust (`CLAUDE_ASKS_VIEW`). */
const CLAUDE_ASKS_VIEW = "claude-asks-view";
/** Claude demande ce que l'utilisateur regarde : le numéro de la demande, à rendre à `answerView`. */
export const onClaudeAsksView = (handler: (request: number) => void) =>
  listen<number>(CLAUDE_ASKS_VIEW, (event) => handler(event.payload));
/** Ce que l'utilisateur regarde, en réponse à la demande `request` : la note de la colonne active et le texte sélectionné. */
export const answerView = (request: number, note: string | null, selection: string) =>
  invoke<null>("answer_view", { request, note, selection });
/** Même nom côté Rust (`CLAUDE_EVENT`). */
const CLAUDE_EVENT = "claude-event";
/** Prévient de chaque événement de Claude, dès qu'il arrive, avec le tour qui l'annonce. */
export const onClaudeEvent = (handler: (turn: number, event: ClaudeEventItem) => void) =>
  listen<TurnEventItem>(CLAUDE_EVENT, ({ payload }) => handler(payload.turn, payload.event));
