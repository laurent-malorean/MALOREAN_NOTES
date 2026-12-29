// Colonne Codex (fiche 0176) : la colonne d'assistant, avec Codex au lieu de Claude Code. Elle n'est
// remplie qu'à sa première ouverture (Codex n'est pas lancé tant qu'on ne l'ouvre pas). Ses modèles
// sont ceux que Codex offre au compte, lus chaque fois qu'elle demande si Codex peut répondre.
import type * as Bridge from "../bridge";
import { formatIcon } from "../components/base/icon";
import type { ColumnAssistant } from "../screens/claude-column-view";
import type { Layout } from "../screens/layout";
import { CODEX_TEXTS } from "../state/assistant";
import { type CodexCatalog, createCodexCatalog } from "../state/codex-models";
import { loadSettings } from "../state/settings";
import {
  type AssistantBackend,
  type AssistantColumn,
  type AssistantColumnDeps,
  createAssistantColumn,
} from "./assistant-column";

export interface CodexColumnDeps extends Pick<
  AssistantColumnDeps,
  "columns" | "storage" | "workspace" | "openNote" | "showing" | "error"
> {
  readonly backend: Pick<
    typeof Bridge,
    | "codexStatus"
    | "codexModels"
    | "sendToCodex"
    | "stopCodex"
    | "onCodexEvent"
    | "logOutOfCodex"
    | "logInToCodex"
    | "onCodexSignIn"
    | "errorMessage"
    | "listAllNotes"
    | "copyPlainText"
    | "openWebAddress"
  >;
  readonly layout: Pick<Layout, "codexColumn" | "codexButton" | "picker">;
}

/** Codex vu de la colonne ; ses modèles se lisent avec son état, quand il est connecté. */
function codexBackend(
  backend: CodexColumnDeps["backend"],
  catalog: CodexCatalog,
): AssistantBackend {
  return {
    ...{ errorMessage: backend.errorMessage, copyPlainText: backend.copyPlainText },
    listAllNotes: () => backend.listAllNotes(),
    openWebAddress: (address) => backend.openWebAddress(address),
    status: async () => {
      const status = await backend.codexStatus();
      if (status.kind === "ready") catalog.known(await backend.codexModels().catch(() => []));
      return status;
    },
    send: (turn, message, conversation, settings, allowed) =>
      backend.sendToCodex(turn, message, conversation, settings, allowed),
    stop: (turn) => backend.stopCodex(turn),
    onEvent: (handler) => backend.onCodexEvent(handler),
    logOut: () => backend.logOutOfCodex(),
    logIn: () => backend.logInToCodex(),
    onSignIn: (handler) => backend.onCodexSignIn(handler),
  };
}

export function createCodexColumn(deps: CodexColumnDeps): AssistantColumn {
  const { layout } = deps;
  let column: AssistantColumn | null = null;
  const create = () => {
    const catalog = createCodexCatalog();
    const assistant: ColumnAssistant = {
      ...{ id: "codex", icon: formatIcon("codex").outerHTML, command: "toggle-codex-column" },
      ...{ catalog, texts: CODEX_TEXTS },
    };
    return createAssistantColumn({
      ...deps,
      ...{ assistant, picker: layout.picker, column: layout.codexColumn },
      button: layout.codexButton,
      changesAllowed: () => loadSettings(deps.storage).codexChangesAfterWeb === "allow",
      backend: codexBackend(deps.backend, catalog),
    });
  };
  const toggle = () => {
    column ??= create();
    column.toggle();
  };
  layout.codexButton.addEventListener("click", toggle);
  return { toggle, follow: () => column?.follow(), hide: () => column?.hide() };
}
