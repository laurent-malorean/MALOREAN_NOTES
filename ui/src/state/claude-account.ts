// Compte Claude de la colonne Claude Code : avec quel compte Claude Code est connecté, et où en est
// une connexion ou une déconnexion lancée depuis la colonne (fiche 0032). Le compte n'est gardé
// qu'à l'écran : jamais écrit dans le stockage de l'interface.
import type { ClaudeStatusItem, CodexStatusItem } from "../bridge";
import { t } from "../i18n";
import { type AssistantTexts, CLAUDE_TEXTS } from "./assistant";

/** Ce que dit la vérification de la connexion d'un assistant : prêt (avec son compte), ou pourquoi pas. */
export type AssistantStatus = ClaudeStatusItem | CodexStatusItem;

/** Ce que fait le compte Claude : rien (avec le message de la dernière fin), se déconnecter, se connecter. */
export type AccountActivity =
  | { readonly kind: "idle"; readonly outcome: string | null }
  | { readonly kind: "loggingOut"; readonly outcome: null }
  | {
      readonly kind: "loggingIn";
      /** L'adresse de la page de connexion, dès que Claude Code la donne. */
      readonly address: string | null;
      /** Vrai si la connexion suit une déconnexion : changer de compte. */
      readonly changing: boolean;
      readonly outcome: null;
    };

export const ACCOUNT_IDLE: AccountActivity = { kind: "idle", outcome: null };

/** Ce que le compte vaut aussi hors de l'application, rappelé sous ses boutons. */
export const everywhere = (texts: AssistantTexts = CLAUDE_TEXTS) => texts.accountEverywhere();

const cancelledText = () => t("claude-compte-connexion-annulee");

/** Le titre du compte : avec quel compte Claude Code est connecté (`null` : en cours de vérification). */
export function accountHeadline(
  status: AssistantStatus | null,
  texts: AssistantTexts = CLAUDE_TEXTS,
): string {
  if (status === null) return texts.accountChecking();
  if (status.kind === "unavailable") return texts.accountSignedOut();
  // Claude Code donne l'organisation du compte ; Codex, son abonnement.
  const second = "organization" in status ? status.organization : status.plan;
  const parts = [status.email, second].filter((part) => part !== null);
  return parts.length === 0 ? texts.accountSignedIn() : texts.accountNamed(parts.join(" · "));
}

/** Les actions proposées, et si elles sont possibles : ni pendant un tour, ni pendant une autre. */
export function accountActions(
  status: AssistantStatus | null,
  activity: AccountActivity,
  turnRunning: boolean,
) {
  const loggedIn = status?.kind === "ready";
  return {
    change: loggedIn,
    logOut: loggedIn,
    logIn: !loggedIn,
    enabled: status !== null && activity.kind === "idle" && !turnRunning,
  };
}

export const logoutStarted = (): AccountActivity => ({ kind: "loggingOut", outcome: null });

export const loginStarted = (changing: boolean): AccountActivity => ({
  kind: "loggingIn",
  address: null,
  changing,
  outcome: null,
});

/** L'adresse de la page de connexion est arrivée ; hors d'une connexion, elle ne change rien. */
export const signInAddressReceived = (
  activity: AccountActivity,
  address: string,
): AccountActivity => (activity.kind === "loggingIn" ? { ...activity, address } : activity);

/** La connexion ou la déconnexion est finie : réussie (`error` nul), annulée, ou en erreur. */
export function accountFinished(
  activity: AccountActivity,
  error: string | null,
  cancelled: boolean,
  texts: AssistantTexts = CLAUDE_TEXTS,
): AccountActivity {
  if (cancelled) return { kind: "idle", outcome: cancelledText() };
  if (error !== null) {
    return { kind: "idle", outcome: error.charAt(0).toUpperCase() + error.slice(1) };
  }
  const outcome =
    activity.kind === "loggingOut" ? texts.accountDisconnected() : texts.accountConnected();
  return { kind: "idle", outcome };
}

/** Où en est la connexion ou la déconnexion, ou comment s'est finie la dernière ; rien sinon. */
export function accountProgress(
  activity: AccountActivity,
  texts: AssistantTexts = CLAUDE_TEXTS,
): string | null {
  switch (activity.kind) {
    case "loggingOut":
      return texts.accountLoggingOut();
    case "loggingIn":
      return activity.changing
        ? t("claude-compte-changement-navigateur")
        : t("claude-compte-connexion-navigateur");
    case "idle":
      return activity.outcome;
  }
}
