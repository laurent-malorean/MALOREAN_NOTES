// « Brancher une IA » côté application (fiches 0056 et 0074) : lit la clé de branchement que Rust garde, la
// crée, la copie et la révoque après confirmation, puis relit son état ; coche les espaces de travail
// que les IA peuvent voir, et montre ce que les IA peuvent faire (la liste des outils, en lecture seule).
import type * as Bridge from "../bridge";
import { t } from "../i18n";
import { aiToolsGroup, renderAiTools } from "../screens/ai-tools-settings";
import {
  type ConnectionHandlers,
  connectionSettingsGroup,
  renderConnectionSettings,
} from "../screens/connection-settings";
import { askConfirmation, type ConfirmationOptions } from "../components/assembled/confirmation";
import type { Messages } from "./messages";

export const revocation = (): ConfirmationOptions => ({
  question: t("claude-revocation-question"),
  confirm: t("commun-revoquer-la-cle"),
});

export interface ConnectAiDeps extends Pick<Messages, "run"> {
  readonly backend: Pick<
    typeof Bridge,
    | "connectionInfo"
    | "createConnectionKey"
    | "revokeConnectionKey"
    | "copyPlainText"
    | "listAiWorkspaces"
    | "listAppTools"
    | "setWorkspaceAllowed"
  >;
  /** La fenêtre de confirmation, où l'on demande si l'on révoque la clé. */
  readonly dialog: HTMLDialogElement;
}

export interface ConnectAi {
  /** La partie « Brancher une IA » de l'écran de réglages, dessinée aussitôt puis remplie. */
  settingsGroups(): HTMLElement[];
}

export function createConnectAi(deps: ConnectAiDeps): ConnectAi {
  const { backend } = deps;
  const settingsGroups = () => {
    const frame = connectionSettingsGroup();
    let info: Bridge.ConnectionInfo | null = null;
    let workspaces: Bridge.AiWorkspaceItem[] | null = null;
    const redraw = () => renderConnectionSettings(frame, info, workspaces, handlers);
    const draw = (next: Bridge.ConnectionInfo | null) => {
      info = next;
      redraw();
    };
    const drawWorkspaces = (next: Bridge.AiWorkspaceItem[]) => {
      workspaces = next;
      redraw();
    };
    const handlers: ConnectionHandlers = {
      create: () => deps.run(backend.createConnectionKey().then(draw)),
      revoke: () =>
        deps.run(
          askConfirmation(deps.dialog, revocation()).then((accepted) =>
            accepted ? backend.revokeConnectionKey().then(backend.connectionInfo).then(draw) : null,
          ),
        ),
      allow: (name, allowed) =>
        deps.run(backend.setWorkspaceAllowed(name, allowed).then(drawWorkspaces)),
      copy: (what) => {
        const key = info?.key;
        if (!key) return Promise.resolve(false);
        const text = { key: key.secret, claude: key.claudeConfig, codex: key.codexConfig }[what];
        // Le bouton dit « Copié » : plus de message passager. Un échec, lui, est dit comme les autres.
        const copied = backend.copyPlainText(text);
        deps.run(copied);
        return copied.then(
          () => true,
          () => false,
        );
      },
    };
    draw(null);
    deps.run(backend.connectionInfo().then(draw));
    deps.run(backend.listAiWorkspaces().then(drawWorkspaces));
    return [frame, toolsFrame()];
  };
  /** « Ce que les IA peuvent faire » : la liste des outils, lue une fois que l'écran est dessiné. */
  const toolsFrame = () => {
    const frame = aiToolsGroup();
    renderAiTools(frame, null);
    deps.run(backend.listAppTools().then((tools) => renderAiTools(frame, tools)));
    return frame;
  };
  return { settingsGroups };
}
