// Menu du compte Claude de la colonne Claude Code : montre avec quel compte Claude Code est connecté, et
// s'en déconnecte, s'y connecte ou change de compte depuis la colonne ; la connexion attend le
// navigateur, son adresse arrive à part, « Annuler » l'arrête. Ensuite, la connexion est revérifiée
// (fiche 0032).
import type * as Bridge from "../bridge";
import { createAccountView } from "../screens/claude-account-view";
import { type AssistantTexts, CLAUDE_TEXTS } from "../state/assistant";
import {
  ACCOUNT_IDLE,
  type AccountActivity,
  type AssistantStatus,
  accountFinished,
  loginStarted,
  logoutStarted,
  signInAddressReceived,
} from "../state/claude-account";

/** Ce que la colonne dit pendant une connexion ou une déconnexion : on ne peut pas écrire à Claude. */
export const signingIn = (texts: AssistantTexts = CLAUDE_TEXTS) => texts.accountChanging();

export interface AccountDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "logOutOfClaude"
    | "logInToClaude"
    | "stopClaude"
    | "onClaudeSignIn"
    | "copyPlainText"
    | "errorMessage"
  >;
  /** Montre dans la colonne pourquoi on ne peut pas écrire à Claude. */
  busy(reason: string): void;
  /** Revérifie la connexion de Claude Code, une fois la connexion ou la déconnexion finie. */
  refresh(): void;
  /** Claude Code a changé de compte (ou n'en a plus) : la conversation est oubliée. */
  changed(): void;
  error(error: unknown): void;
}

/** Le compte d'un assistant, vu du moteur : se déconnecter, se connecter (et l'annuler), l'adresse de connexion. */
export interface AccountBackend extends Pick<typeof Bridge, "copyPlainText" | "errorMessage"> {
  logOut(): Promise<null>;
  logIn(): Promise<null>;
  stop(): Promise<null>;
  onSignIn(handler: (address: string) => void): Promise<unknown>;
}

/** Ce qu'il faut au compte d'un assistant : comme `AccountDeps`, avec son moteur et ses textes. */
export interface AssistantAccountDeps extends Omit<AccountDeps, "backend"> {
  readonly backend: AccountBackend;
  readonly texts: AssistantTexts;
}

export interface Account {
  /** Montre le compte que donne la vérification de la connexion ; `null` : en cours. */
  showStatus(status: AssistantStatus | null): void;
  /** Suit le tour en cours : rien n'est possible pendant que Claude répond. */
  turnRunning(running: boolean): void;
}

/** Le compte Claude de la colonne Claude Code. */
export function createAccount(
  container: HTMLElement,
  toggle: HTMLButtonElement,
  deps: AccountDeps,
): Account {
  const { backend } = deps;
  return createAssistantAccount(container, toggle, {
    ...deps,
    texts: CLAUDE_TEXTS,
    backend: {
      ...{ copyPlainText: backend.copyPlainText, errorMessage: backend.errorMessage },
      logOut: () => backend.logOutOfClaude(),
      logIn: () => backend.logInToClaude(),
      stop: () => backend.stopClaude(),
      onSignIn: (handler) => backend.onClaudeSignIn(handler),
    },
  });
}

/** Lance `call` : rien s'il aboutit, sinon le message de son erreur. */
const attempt = (backend: AccountBackend, call: () => Promise<null>) =>
  call().then(
    () => null,
    (error: unknown) => backend.errorMessage(error),
  );

/** Le compte de l'assistant d'une colonne. */
export function createAssistantAccount(
  container: HTMLElement,
  toggle: HTMLButtonElement,
  deps: AssistantAccountDeps,
): Account {
  const { backend, texts } = deps;
  let status: AssistantStatus | null = null;
  let activity: AccountActivity = ACCOUNT_IDLE;
  let running = false;
  let cancelled = false;
  const redraw = () => show(status, activity, running);
  const begin = (next: AccountActivity) => {
    activity = next;
    redraw();
    deps.busy(signingIn(texts));
  };
  const finish = (error: string | null) => {
    if (error === null) deps.changed();
    activity = accountFinished(activity, error, cancelled, texts);
    redraw();
    deps.refresh();
  };
  const logIn = async (changing: boolean) => {
    cancelled = false;
    begin(loginStarted(changing));
    finish(await attempt(backend, backend.logIn));
  };
  const logOut = async (thenLogIn: boolean) => {
    begin(logoutStarted());
    const error = await attempt(backend, backend.logOut);
    if (error !== null || !thenLogIn) return finish(error);
    deps.changed();
    await logIn(true);
  };
  const cancelLogin = () => {
    cancelled = true;
    backend.stop().catch(deps.error);
  };
  const copyAddress = (address: string) => void backend.copyPlainText(address).catch(deps.error);
  const show = createAccountView(
    container,
    toggle,
    {
      ...{ changeAccount: () => void logOut(true), logOut: () => void logOut(false) },
      ...{ logIn: () => void logIn(false), cancelLogin, copyAddress },
    },
    texts,
  );
  void backend.onSignIn((address) => {
    activity = signInAddressReceived(activity, address);
    redraw();
  });
  redraw();
  return {
    showStatus: (next) => ((status = next), redraw()),
    turnRunning: (next) => ((running = next), redraw()),
  };
}
