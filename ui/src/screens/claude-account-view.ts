// Menu du compte Claude de la colonne Claude Code : il s'ouvre au clic sur le nom de la colonne, en
// tête, et dit avec quel compte Claude Code est connecté ; « Changer de compte » et « Se
// déconnecter », ou « Se connecter », la progression d'une connexion (adresse de connexion,
// « Annuler ») et le rappel que le compte vaut aussi pour le Terminal et VS Code. Un clic ailleurs ou
// Échap le ferme ; une connexion ou une déconnexion l'ouvre. Tout se fait à la souris (fiche 0135).
import { t } from "../i18n";
import { type AssistantTexts, CLAUDE_TEXTS } from "../state/assistant";
import {
  type AccountActivity,
  type AssistantStatus,
  accountActions,
  accountHeadline,
  accountProgress,
  everywhere,
} from "../state/claude-account";
import { escapeHtml } from "./claude-html";
import { buttonSlot, placeButtons, textButton } from "../components/base/button";

export interface AccountHandlers {
  changeAccount(): void;
  logOut(): void;
  logIn(): void;
  /** Annule la connexion qui attend le navigateur. */
  cancelLogin(): void;
  copyAddress(address: string): void;
}

/** Montre le compte, ce qu'on peut en faire et où en est la connexion ; `turnRunning` : Claude répond. */
export type ShowAccount = (
  status: AssistantStatus | null,
  activity: AccountActivity,
  turnRunning: boolean,
) => void;

export const duringTurn = (texts: AssistantTexts = CLAUDE_TEXTS) => texts.accountDuringTurn();

const template = (texts: AssistantTexts) => `
  <p class="claude-account-summary"></p>
  <div class="claude-account-actions">
    ${buttonSlot("change")}
    ${buttonSlot("logOut")}
    ${buttonSlot("logIn")}
  </div>
  <p class="claude-account-progress" role="status" hidden></p>
  <p class="claude-account-address" hidden>
    ${escapeHtml(t("claude-compte-navigateur-ferme"))}
    <span class="claude-account-link"></span>
    ${buttonSlot("copyAddress")}
  </p>
  ${buttonSlot("cancel")}
  <p class="claude-account-note">${escapeHtml(everywhere(texts))}</p>`;

/** Un bouton encadré du menu du compte, marqué de `data-<key>`, avec sa bulle d'aide s'il en a une. */
function accountButton(key: string, text: string, help?: string): HTMLButtonElement {
  const button = textButton(text, { look: "tool", ...(help === undefined ? {} : { help }) });
  button.dataset[key] = "";
  return button;
}

/** Les boutons du gabarit, faits par le composant bouton, chacun posé à son emplacement (fiche 0164). */
function accountButtons(texts: AssistantTexts): Record<string, HTMLButtonElement> {
  const cancel = accountButton("cancelLogin", t("claude-compte-annuler"));
  cancel.hidden = true;
  return {
    change: accountButton("changeAccount", t("claude-compte-changer"), texts.accountChangeHelp()),
    logOut: accountButton("logOut", t("claude-compte-deconnecter"), texts.accountLogOutHelp()),
    logIn: accountButton("logIn", t("claude-compte-connecter"), texts.accountLogInHelp()),
    copyAddress: accountButton("copyAddress", t("claude-compte-copier-lien")),
    cancel,
  };
}

/** Ouvre le menu `menu` (caché) ou le ferme ; rend la fonction qui l'ouvre. Il se ferme par un clic ailleurs ou Échap. */
function connectMenu(toggle: HTMLButtonElement, menu: HTMLElement): () => void {
  const show = (open: boolean) => {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => show(menu.hidden === true));
  document.addEventListener("mousedown", (event) => {
    const target = event.target as Node;
    if (!menu.contains(target) && !toggle.contains(target)) show(false);
  });
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || menu.hidden) return;
    show(false);
    toggle.focus();
  };
  // Sur toute la page : WebKit ne donne pas le focus à un bouton cliqué, Échap doit marcher après un clic.
  document.addEventListener("keydown", escape);
  show(false);
  return () => show(true);
}

/** Remplit le menu `container` du compte Claude, que le bouton `toggle` ouvre, et branche ses boutons. */
export function createAccountView(
  container: HTMLElement,
  toggle: HTMLButtonElement,
  handlers: AccountHandlers,
  texts: AssistantTexts = CLAUDE_TEXTS,
): ShowAccount {
  container.innerHTML = template(texts);
  placeButtons(container, accountButtons(texts));
  const reveal = connectMenu(toggle, container);
  const find = <T extends HTMLElement>(selector: string) => container.querySelector(selector) as T;
  const summary = find<HTMLElement>(".claude-account-summary");
  const progress = find<HTMLElement>(".claude-account-progress");
  const addressLine = find<HTMLElement>(".claude-account-address");
  const link = find<HTMLElement>(".claude-account-link");
  const cancel = find<HTMLButtonElement>("[data-cancel-login]");
  const buttons = {
    change: find<HTMLButtonElement>("[data-change-account]"),
    logOut: find<HTMLButtonElement>("[data-log-out]"),
    logIn: find<HTMLButtonElement>("[data-log-in]"),
  };
  buttons.change.addEventListener("click", () => handlers.changeAccount());
  buttons.logOut.addEventListener("click", () => handlers.logOut());
  buttons.logIn.addEventListener("click", () => handlers.logIn());
  cancel.addEventListener("click", () => handlers.cancelLogin());
  // Donnée au premier affichage, que fait la colonne dès sa création.
  let shownAddress: string;
  find("[data-copy-address]").addEventListener("click", () => handlers.copyAddress(shownAddress));
  return (status, activity, turnRunning) => {
    summary.textContent = accountHeadline(status, texts);
    const actions = accountActions(status, activity, turnRunning);
    for (const [name, button] of Object.entries(buttons)) {
      button.hidden = !actions[name as keyof typeof buttons];
      button.disabled = !actions.enabled;
    }
    container.title = turnRunning ? duringTurn(texts) : "";
    const text = accountProgress(activity, texts);
    progress.hidden = text === null;
    progress.textContent = text ?? "";
    const address = activity.kind === "loggingIn" ? activity.address : null;
    addressLine.hidden = address === null;
    shownAddress = address ?? "";
    link.textContent = shownAddress;
    cancel.hidden = activity.kind !== "loggingIn";
    if (activity.kind !== "idle") reveal();
  };
}
