// Colonne Claude Code : la colonne d'assistant (fiche 0176) avec Claude Code ; à l'ouverture, elle
// demande si Claude Code peut répondre ; le compte Claude se montre et se change en haut de la
// colonne ; les outils de l'application y sont branchés (fiche 0032).
import type * as Bridge from "../bridge";
import { CLAUDE_COLUMN } from "../screens/claude-column-view";
import type { Layout } from "../screens/layout";
import { claudeSettings } from "../state/claude-input-bar";
import type { PreferenceStorage } from "../state/focus-preference";
import { loadSettings } from "../state/settings";
import { type AssistantColumn, createAssistantColumn } from "./assistant-column";
import { type AppToolsDeps, connectAppTools } from "./claude-app-tools";

export interface ClaudeColumnDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "claudeStatus"
    | "sendToClaude"
    | "stopClaude"
    | "onClaudeEvent"
    | "errorMessage"
    | "listAllNotes"
    | "logOutOfClaude"
    | "logInToClaude"
    | "onClaudeSignIn"
    | "copyPlainText"
    | "openWebAddress"
    | "onClaudeShowsNote"
    | "onClaudeAsksView"
    | "answerView"
  >;
  readonly layout: Pick<Layout, "claudeColumn" | "claudeButton" | "picker">;
  /**
   * Les colonnes d'édition : la note de la colonne active est jointe au message ; elle et le texte
   * sélectionné dans son éditeur disent aux outils de l'application ce que l'utilisateur regarde.
   */
  readonly columns: AppToolsDeps["columns"];
  /** Là où les réglages du tour sont gardés d'un lancement à l'autre. */
  readonly storage: PreferenceStorage;
  /** Le dossier de l'espace de travail ouvert. */
  readonly workspace: { path(): string };
  /** La colonne s'affiche : la colonne Codex se masque (une seule colonne d'assistant à la fois). */
  showing?(): void;
  /** Ouvre une note modifiée par Claude dans la colonne active. */
  openNote(path: string): void;
  error(error: unknown): void;
}

export type ClaudeColumn = AssistantColumn;

/** La colonne Claude Code ; les outils de l'application (montrer une note, ce que l'utilisateur regarde) y sont branchés. */
export function createClaudeColumn(deps: ClaudeColumnDeps): ClaudeColumn {
  const { backend, layout } = deps;
  const column = createAssistantColumn({
    ...deps,
    assistant: CLAUDE_COLUMN,
    picker: layout.picker,
    column: layout.claudeColumn,
    button: layout.claudeButton,
    changesAllowed: () => loadSettings(deps.storage).claudeChangesAfterWeb === "allow",
    backend: {
      ...{ errorMessage: backend.errorMessage, copyPlainText: backend.copyPlainText },
      listAllNotes: () => backend.listAllNotes(),
      openWebAddress: (address) => backend.openWebAddress(address),
      status: () => backend.claudeStatus(),
      send: (turn, message, conversation, settings, allowed) =>
        backend.sendToClaude(turn, message, conversation, claudeSettings(settings), allowed),
      stop: (turn) => backend.stopClaude(turn),
      onEvent: (handler) => backend.onClaudeEvent(handler),
      logOut: () => backend.logOutOfClaude(),
      logIn: () => backend.logInToClaude(),
      onSignIn: (handler) => backend.onClaudeSignIn(handler),
    },
  });
  layout.claudeButton.addEventListener("click", column.toggle);
  connectAppTools(deps);
  return column;
}
