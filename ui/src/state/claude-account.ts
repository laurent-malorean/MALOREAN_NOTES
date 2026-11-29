// Compte Claude de la colonne Claude Code : avec quel compte Claude Code est connecté, et où en est
// une connexion ou une déconnexion lancée depuis la colonne (fiche 0032). Le compte n'est gardé
// qu'à l'écran : jamais écrit dans le stockage de l'interface.
import type { ClaudeStatusItem } from "../bridge";
import { t } from "../i18n";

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
export const everywhere = () => t("claude-compte-partout");

const signedIn = () => t("claude-compte-connecte");
const signedOut = () => t("claude-compte-deconnecte");
const cancelledText = () => t("claude-compte-connexion-annulee");

/** Le titre du compte : avec quel compte Claude Code est connecté (`null` : en cours de vérification). */
export function accountHeadline(status: ClaudeStatusItem | null): string {
  if (status === null) return t("claude-compte-titre-verification");
  if (status.kind === "unavailable") return t("claude-compte-titre-non-connecte");
  const parts = [status.email, status.organization].filter((part) => part !== null);
  return parts.length === 0
    ? t("claude-compte-titre-connecte")
    : t("claude-compte-titre-nom", { nom: parts.join(" · ") });
}

/** Les actions proposées, et si elles sont possibles : ni pendant un tour, ni pendant une autre. */
export function accountActions(
  status: ClaudeStatusItem | null,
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
): AccountActivity {
  if (cancelled) return { kind: "idle", outcome: cancelledText() };
  if (error !== null) {
    return { kind: "idle", outcome: error.charAt(0).toUpperCase() + error.slice(1) };
  }
  return { kind: "idle", outcome: activity.kind === "loggingOut" ? signedOut() : signedIn() };
}

/** Où en est la connexion ou la déconnexion, ou comment s'est finie la dernière ; rien sinon. */
export function accountProgress(activity: AccountActivity): string | null {
  switch (activity.kind) {
    case "loggingOut":
      return t("claude-compte-deconnexion-en-cours");
    case "loggingIn":
      return activity.changing
        ? t("claude-compte-changement-navigateur")
        : t("claude-compte-connexion-navigateur");
    case "idle":
      return activity.outcome;
  }
}
