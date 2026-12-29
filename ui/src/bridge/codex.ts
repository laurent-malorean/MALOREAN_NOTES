// Le pont vers Codex (fiche 0176) : son état, ses modèles, les tours, la connexion au compte ;
// arguments au nom de ceux de Rust. Les événements d'un tour sont ceux de la colonne Claude Code.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { ClaudeEventItem } from "./generated/ClaudeEventItem";
import type { CodexEffortItem } from "./generated/CodexEffortItem";
import type { CodexModelItem } from "./generated/CodexModelItem";
import type { CodexStatusItem } from "./generated/CodexStatusItem";
import type { CodexTurnSettingsItem } from "./generated/CodexTurnSettingsItem";
import type { TurnEventItem } from "./generated/TurnEventItem";
import type { TurnStartItem } from "./generated/TurnStartItem";

export type { CodexEffortItem, CodexModelItem, CodexStatusItem, CodexTurnSettingsItem };

/** Si Codex est installé et connecté, sinon pourquoi et quoi faire ; le modèle n'est pas appelé. */
export const codexStatus = () => invoke<CodexStatusItem>("codex_status");
/** Les modèles que Codex offre au compte. */
export const codexModels = () => invoke<CodexModelItem[]>("codex_models");
/**
 * Commence le tour `turn` (un numéro neuf ; plusieurs tours peuvent courir en même temps, fiche 0195) :
 * envoie un message à Codex dans l'espace de travail ouvert, en continuant `conversation` (`null`
 * en commence une neuve), avec le modèle et le niveau d'effort choisis ; se termine avec le tour.
 * Après une lecture du web, ses modifications de notes sont retenues, sauf si `changesAllowed`.
 * Les événements du tour arrivent par `onCodexEvent`.
 */
export const sendToCodex = (
  turn: number,
  message: string,
  conversation: string | null,
  settings: CodexTurnSettingsItem,
  changesAllowed: boolean,
) =>
  invoke<null>("send_to_codex", {
    turn: { id: turn, conversation } satisfies TurnStartItem,
    message,
    settings,
    changesAllowed,
  });
/**
 * Arrête le tour `turn` (ce que Codex a déjà écrit reste écrit), les autres continuent ; `null` annule
 * la connexion en cours.
 */
export const stopCodex = (turn: number | null) => invoke<null>("stop_codex", { turn });
/** Déconnecte Codex de son compte ChatGPT, pour tout le Mac. */
export const logOutOfCodex = () => invoke<null>("log_out_of_codex");
/** Connecte Codex à un compte ChatGPT : l'adresse de la page de connexion arrive par `onCodexSignIn`. */
export const logInToCodex = () => invoke<null>("log_in_to_codex");
/** Même nom côté Rust (`CODEX_SIGN_IN`). */
const CODEX_SIGN_IN = "codex-sign-in";
/** Prévient de l'adresse de la page de connexion pendant une connexion de Codex. */
export const onCodexSignIn = (handler: (address: string) => void) =>
  listen<string>(CODEX_SIGN_IN, (event) => handler(event.payload));
/** Même nom côté Rust (`CODEX_EVENT`). */
const CODEX_EVENT = "codex-event";
/** Prévient de chaque événement de Codex, dès qu'il arrive, avec le tour qui l'annonce. */
export const onCodexEvent = (handler: (turn: number, event: ClaudeEventItem) => void) =>
  listen<TurnEventItem>(CODEX_EVENT, ({ payload }) => handler(payload.turn, payload.event));
