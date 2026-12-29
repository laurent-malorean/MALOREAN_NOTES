// Colonne Claude Code : la conversation telle que la colonne la montre (messages, actions de
// Claude, notes modifiées, bilans), construite à partir des événements de Claude (fiche 0032).
import type { ActionKindItem, ClaudeEventItem } from "../bridge";
import { t } from "../i18n";
import { isLoadEvent, type LoadEvent } from "./claude-load";

/** Où en est une action de Claude. */
export type ActionState = "running" | "succeeded" | "failed" | "refused" | "heldBack";

/** Une ligne de la conversation, dans l'ordre où elle arrive. */
export type ChatEntry =
  | { readonly kind: "user"; readonly text: string; readonly notes: readonly string[] }
  | { readonly kind: "claude"; readonly text: string; readonly subAgent: boolean }
  | {
      readonly kind: "action";
      readonly id: string;
      readonly label: string;
      readonly target: string | null;
      readonly subAgent: boolean;
      readonly state: ActionState;
    }
  | { readonly kind: "changedNote"; readonly path: string }
  | {
      readonly kind: "summary";
      readonly failure: string | null;
      readonly durationMs: number;
      readonly tokens: number;
    }
  | { readonly kind: "error"; readonly message: string }
  | { readonly kind: "stopped" };

/** Pas de tour, un tour en cours, ou un tour dont l'arrêt est demandé. */
export type TurnState = "idle" | "running" | "stopping";

export interface Conversation {
  readonly entries: readonly ChatEntry[];
  readonly turn: TurnState;
}

export const NEW_CONVERSATION: Conversation = { entries: [], turn: "idle" };

/** Ce que fait chaque sorte d'action, comme la colonne l'écrit. */
export const actionLabels = (): Readonly<Record<ActionKindItem, string>> => ({
  read: t("claude-action-lecture"),
  search: t("claude-action-recherche"),
  write: t("claude-action-ecriture"),
  edit: t("claude-action-modification"),
  subAgent: t("claude-sous-agent"),
  webSearch: t("claude-action-recherche-web"),
  webPage: t("claude-action-page-web"),
  artifact: t("claude-action-artifact"),
  appTool: t("claude-action-outil-application"),
  other: t("claude-action-outil"),
});

/** Ce que fait chaque outil de l'application pour les espaces, la recherche, les notes, les dossiers et leurs versions. */
const noteToolLabels = (): Record<string, string> => ({
  list_workspaces: t("claude-outil-list-workspaces"),
  search_notes: t("claude-outil-search-notes"),
  search_by_meaning: t("claude-outil-search-by-meaning"),
  list_tags: t("claude-outil-list-tags"),
  list_folders: t("claude-outil-list-folders"),
  linking_notes: t("claude-outil-linking-notes"),
  read_note: t("claude-outil-read-note"),
  read_canvas: t("claude-outil-read-canvas"),
  list_templates: t("claude-outil-list-templates"),
  list_versions: t("claude-outil-list-versions"),
  read_version: t("claude-outil-read-version"),
  create_note: t("claude-outil-create-note"),
  create_folder: t("claude-outil-create-folder"),
  rename_folder: t("claude-outil-rename-folder"),
  move_folder: t("claude-outil-move-folder"),
  trash_folder: t("claude-outil-trash-folder"),
  create_note_from_template: t("claude-outil-create-note-from-template"),
  trash_note: t("claude-outil-trash-note"),
  rename_note: t("claude-outil-rename-note"),
  move_note: t("claude-outil-move-note"),
  restore_version: t("claude-outil-restore-version"),
  replace_in_note: t("claude-outil-replace-in-note"),
});

/** Ce que fait chaque outil de l'application pour le canvas. */
const canvasToolLabels = (): Record<string, string> => ({
  create_canvas: t("claude-outil-create-canvas"),
  add_canvas_card: t("claude-outil-add-canvas-card"),
  change_canvas_card: t("claude-outil-change-canvas-card"),
  move_canvas_card: t("claude-outil-move-canvas-card"),
  resize_canvas_card: t("claude-outil-resize-canvas-card"),
  remove_canvas_card: t("claude-outil-remove-canvas-card"),
  add_canvas_arrow: t("claude-outil-add-canvas-arrow"),
  change_canvas_arrow: t("claude-outil-change-canvas-arrow"),
  remove_canvas_arrow: t("claude-outil-remove-canvas-arrow"),
  add_canvas_group: t("claude-outil-add-canvas-group"),
  change_canvas_group: t("claude-outil-change-canvas-group"),
});

/** Ce que fait chaque outil de l'application pour les étiquettes, les favoris, les pièces jointes, le cahier de recherche et la carte mentale. */
const contentToolLabels = (): Record<string, string> => ({
  add_tags: t("claude-outil-add-tags"),
  remove_tags: t("claude-outil-remove-tags"),
  pin_note: t("claude-outil-pin-note"),
  unpin_note: t("claude-outil-unpin-note"),
  add_favorite: t("claude-outil-add-favorite"),
  remove_favorite: t("claude-outil-remove-favorite"),
  list_favorites: t("claude-outil-list-favorites"),
  add_attachment: t("claude-outil-add-attachment"),
  create_research_notebook: t("claude-outil-create-research-notebook"),
  add_entry: t("claude-outil-add-entry"),
  create_mind_map: t("claude-outil-create-mind-map"),
  read_mind_map: t("claude-outil-read-mind-map"),
  add_mind_map_child: t("claude-outil-add-mind-map-child"),
  add_mind_map_sibling: t("claude-outil-add-mind-map-sibling"),
  add_mind_map_root: t("claude-outil-add-mind-map-root"),
  edit_mind_map_node: t("claude-outil-edit-mind-map-node"),
  color_mind_map_node: t("claude-outil-color-mind-map-node"),
  move_mind_map_node: t("claude-outil-move-mind-map-node"),
  delete_mind_map_node: t("claude-outil-delete-mind-map-node"),
});

/** Ce que fait chaque outil de l'application pour le CRM et l'affichage d'une note. */
const crmToolLabels = (): Record<string, string> => ({
  create_crm: t("claude-outil-create-crm"),
  read_crm: t("claude-outil-read-crm"),
  create_crm_action: t("claude-outil-create-crm-action"),
  change_crm_action: t("claude-outil-change-crm-action"),
  move_crm_action: t("claude-outil-move-crm-action"),
  delete_crm_action: t("claude-outil-delete-crm-action"),
  create_crm_person: t("claude-outil-create-crm-person"),
  change_crm_person: t("claude-outil-change-crm-person"),
  delete_crm_person: t("claude-outil-delete-crm-person"),
  create_crm_company: t("claude-outil-create-crm-company"),
  change_crm_company: t("claude-outil-change-crm-company"),
  delete_crm_company: t("claude-outil-delete-crm-company"),
  create_crm_project: t("claude-outil-create-crm-project"),
  change_crm_project: t("claude-outil-change-crm-project"),
  delete_crm_project: t("claude-outil-delete-crm-project"),
  change_crm_stages: t("claude-outil-change-crm-stages"),
  viewed_note: t("claude-outil-viewed-note"),
  show_note: t("claude-outil-show-note"),
});

/** Ce que fait chaque outil de l'application (fiche 0040), comme la colonne l'écrit. */
const appToolLabels = (): Readonly<Record<string, string>> => ({
  ...noteToolLabels(),
  ...canvasToolLabels(),
  ...contentToolLabels(),
  ...crmToolLabels(),
});

/** Le nom d'une action : celui de l'outil de l'application, ou celui de sa sorte, ou l'outil inconnu. */
function actionLabel({ action, tool }: Extract<ClaudeEventItem, { kind: "actionStarted" }>) {
  if (action === "appTool") return appToolLabels()[String(tool)] ?? actionLabels().appTool;
  return tool ?? actionLabels()[action];
}

/** Le mot qui suit une action selon son état ; rien tant qu'elle tourne ou si elle a réussi. */
export const actionStates = (): Readonly<Record<ActionState, string | null>> => ({
  running: null,
  succeeded: null,
  failed: t("claude-action-etat-en-erreur"),
  refused: t("claude-action-etat-refusee"),
  heldBack: t("claude-action-etat-retenue"),
});

/** Où commence le tour en cours : après le dernier message de l'utilisateur. */
const turnStart = (entries: readonly ChatEntry[]) =>
  entries.map((entry) => entry.kind).lastIndexOf("user") + 1;

/** Le message de l'utilisateur part, avec les titres des notes jointes : un tour commence. */
export function messageSent(
  conversation: Conversation,
  text: string,
  notes: readonly string[] = [],
): Conversation {
  return { entries: [...conversation.entries, { kind: "user", text, notes }], turn: "running" };
}

/** L'arrêt du tour est demandé. */
export function stopAsked(conversation: Conversation): Conversation {
  return conversation.turn === "running" ? { ...conversation, turn: "stopping" } : conversation;
}

/** Un refus ou une modification retenue le restent : l'issue en erreur qui suit ne dit rien de plus. */
const FINAL_STATES: readonly ActionState[] = ["refused", "heldBack"];

const withActionState = (entries: readonly ChatEntry[], id: string, state: ActionState) =>
  entries.map((entry) =>
    // Stryker disable next-line ConditionalExpression: seule une action a un identifiant, la condition suivante écarte aussi les autres lignes ; TypeScript exige la première.
    entry.kind === "action" && entry.id === id && !FINAL_STATES.includes(entry.state)
      ? { ...entry, state }
      : entry,
  );

/** Une note modifiée n'est montrée qu'une fois par tour. */
function withChangedNote(entries: readonly ChatEntry[], path: string): readonly ChatEntry[] {
  const same = (entry: ChatEntry) =>
    // Stryker disable next-line ConditionalExpression: seule une note modifiée a un chemin, la condition suivante écarte aussi les autres lignes ; TypeScript exige la première.
    entry.kind === "changedNote" && entry.path === path;
  const known = entries.slice(turnStart(entries)).some(same);
  return known ? entries : [...entries, { kind: "changedNote", path }];
}

/** Le dernier bilan du tour fait foi : il remplace le précédent. */
function withSummary(
  entries: readonly ChatEntry[],
  { kind, failure, durationMs, tokens }: Extract<ClaudeEventItem, { kind: "summary" }>,
): readonly ChatEntry[] {
  const start = turnStart(entries);
  return [
    ...entries.filter((entry, at) => at < start || entry.kind !== "summary"),
    { kind, failure, durationMs, tokens },
  ];
}

/** L'état que donne un refus ou une modification retenue. */
const MARKS = { actionRefused: "refused", changeHeldBack: "heldBack" } as const;

/** L'issue d'une action, son refus, ou sa retenue par le garde-fou du web. */
function withActionEvent(
  entries: readonly ChatEntry[],
  event: Extract<ClaudeEventItem, { kind: "actionFinished" | "actionRefused" | "changeHeldBack" }>,
): readonly ChatEntry[] {
  const state =
    event.kind === "actionFinished"
      ? event.succeeded
        ? "succeeded"
        : "failed"
      : MARKS[event.kind];
  return withActionState(entries, event.id, state);
}

/** Une action lancée, qui tourne. */
const startedAction = (event: Extract<ClaudeEventItem, { kind: "actionStarted" }>): ChatEntry => ({
  kind: "action",
  id: event.id,
  label: actionLabel(event),
  target: event.target,
  subAgent: event.agent !== null,
  state: "running",
});

/**
 * Les événements qui ne s'écrivent pas dans la conversation : la charge (montrée dans la barre de
 * saisie), le début de la conversation (gardé par l'onglet de conversation) et la fin d'un
 * sous-agent (montrée par la carte des agents).
 */
type SilentEvent =
  LoadEvent | Extract<ClaudeEventItem, { kind: "conversationStarted" | "subAgentFinished" }>;

const isSilentEvent = (event: ClaudeEventItem): event is SilentEvent =>
  isLoadEvent(event) || event.kind === "conversationStarted" || event.kind === "subAgentFinished";

function withEvent(entries: readonly ChatEntry[], event: ClaudeEventItem): readonly ChatEntry[] {
  if (isSilentEvent(event)) return entries;
  switch (event.kind) {
    case "message":
      return [...entries, { kind: "claude", text: event.text, subAgent: event.agent !== null }];
    case "actionStarted":
      return [...entries, startedAction(event)];
    case "actionFinished":
    case "actionRefused":
    case "changeHeldBack":
      return withActionEvent(entries, event);
    case "changedNote":
      return withChangedNote(entries, event.path);
    case "summary":
      return withSummary(entries, event);
  }
}

/** Un événement de Claude est arrivé. */
export function eventReceived(conversation: Conversation, event: ClaudeEventItem): Conversation {
  return { ...conversation, entries: withEvent(conversation.entries, event) };
}

/** Le tour est fini, normalement (`error` nul) ou en erreur ; une erreur après l'arrêt demandé est l'arrêt. */
export function turnEnded(conversation: Conversation, error: string | null): Conversation {
  const ending: ChatEntry[] =
    error === null
      ? []
      : conversation.turn === "stopping"
        ? [{ kind: "stopped" }]
        : [{ kind: "error", message: error }];
  return { entries: [...conversation.entries, ...ending], turn: "idle" };
}

/**
 * Le tour fini a vu des modifications retenues par le garde-fou du web (Claude avait lu le web) :
 * la colonne propose de les autoriser.
 */
export const changesHeldBack = (conversation: Conversation) =>
  conversation.turn === "idle" &&
  conversation.entries.slice(turnStart(conversation.entries)).some(heldBack);

/** Une action retenue par le garde-fou du web. */
function heldBack(entry: ChatEntry): boolean {
  // Stryker disable next-line ConditionalExpression: seule une action a un état, la condition suivante écarte aussi les autres lignes ; TypeScript exige la première.
  return entry.kind === "action" && entry.state === "heldBack";
}

/** Le message qui autorise les modifications retenues, pour le seul tour qu'il commence. */
export const allowChangesMessage = () => t("claude-consigne-autoriser-modifications");

/** La cible d'une action telle que la colonne l'écrit : un fichier de l'espace de travail, depuis lui. */
export function shownTarget(target: string, workspacePath: string): string {
  const root = workspacePath.endsWith("/") ? workspacePath : `${workspacePath}/`;
  return target.startsWith(root) ? target.slice(root.length) : target;
}

/** Une durée en français : « 12,3 s », « 2 min 05 s ». Les secondes sont déjà arrondies au dixième. */
export function durationText(durationMs: number): string {
  const seconds = Math.round(durationMs / 100) / 10;
  const whole = Math.round(seconds);
  return seconds < 60
    ? t("claude-duree-secondes", { secondes: seconds })
    : t("claude-duree-minutes", {
        minutes: String(Math.floor(whole / 60)),
        secondes: String(whole % 60).padStart(2, "0"),
      });
}

/** Un nombre de jetons en français : « 1 234 jetons », « 1 jeton ». */
export const tokensText = (tokens: number) => t("claude-jetons", { nombre: tokens });

/** La durée et les jetons d'un bilan, en petit sous la réponse : « 12,3 s · 1 234 jetons ». */
export const summaryText = (durationMs: number, tokens: number) =>
  t("claude-bilan", { duree: durationText(durationMs), jetons: tokensText(tokens) });
