// Barre de saisie de la colonne Claude Code : les réglages du tour (modèle de Claude, niveau
// d'effort), gardés d'un lancement à l'autre, les notes jointes au message, la durée de la réponse
// et le nombre de sous-agents en cours, tels que les pastilles les montrent (fiche 0032).
import type { ClaudeModelItem, EffortItem, TurnSettingsItem } from "../bridge";
import { t } from "../i18n";
import type { AgentMap } from "./agent-map";
import type { AssistantSettings, ModelCatalog, SettingChoice } from "./assistant";
import type { PreferenceStorage } from "./focus-preference";

export type { SettingChoice } from "./assistant";

/** Rien de choisi : l'assistant garde ses propres choix. */
export const NO_SETTINGS: TurnSettingsItem = { model: null, effort: null };

/** Les modèles de Claude, du plus léger au plus capable. */
export const modelsText = (): readonly SettingChoice<ClaudeModelItem>[] => [
  { value: "haiku", label: t("claude-modele-haiku") },
  { value: "sonnet", label: t("claude-modele-sonnet") },
  { value: "opus", label: t("claude-modele-opus") },
  { value: "fable", label: t("claude-modele-fable") },
];

/** Les niveaux d'effort, du plus bas au plus haut, sous les noms de Claude Code. */
export const efforts = (): readonly SettingChoice<EffortItem>[] => [
  { value: "low", label: t("claude-effort-low") },
  { value: "medium", label: t("claude-effort-medium") },
  { value: "high", label: t("claude-effort-high") },
  { value: "extraHigh", label: t("claude-effort-extra-high") },
  { value: "max", label: t("claude-effort-max") },
];

export const defaultModel = () => t("claude-modele-defaut");

export const labelOf = <T>(choices: readonly SettingChoice<T>[], value: T | null) =>
  choices.find((choice) => choice.value === value)?.label;

/** La version d'un modèle lue dans son nom complet (`claude-opus-5-5`) : « Opus 5.5 » ; rien pour une famille inconnue. */
export function modelVersion(id: string): { family: ClaudeModelItem; label: string } | null {
  const parts = id.split(/[-[]/);
  const family = modelsText().find(({ value }) => parts.includes(value));
  if (family === undefined) return null;
  const version = parts.filter((part) => /^\d{1,2}$/.test(part)).join(".");
  return {
    family: family.value,
    label: version === "" ? family.label : `${family.label} ${version}`,
  };
}

/**
 * Ce que dit la pastille des réglages : « Opus · Medium », « Opus », « Modèle par défaut · High » ;
 * après une réponse, la version du modèle `used` qui a répondu (« Opus 5.5 · Medium »), sauf si
 * une autre famille a été choisie depuis.
 */
export function settingsText(
  { model, effort }: TurnSettingsItem,
  used: string | null = null,
): string {
  const version = used === null ? null : modelVersion(used);
  const modelText =
    version !== null && (model === null || version.family === model)
      ? version.label
      : (labelOf(modelsText(), model) ?? defaultModel());
  const effortText = labelOf(efforts(), effort);
  return effortText === undefined ? modelText : `${modelText} · ${effortText}`;
}

const KEY = "malorean.claudeSettings";

/** Un choix connu de `choices`, sinon rien. */
export function known<T>(choices: readonly SettingChoice<T>[], value: unknown): T | null {
  return choices.find((choice) => choice.value === value)?.value ?? null;
}

/** Les réglages gardés ; rien de choisi s'il n'y en a pas, s'ils sont illisibles ou si le stockage est refusé. */
export function loadTurnSettings(storage: PreferenceStorage): TurnSettingsItem {
  try {
    // Rien de gardé se lit « null », un objet vide : rien de choisi.
    const stored = Object(JSON.parse(String(storage.getItem(KEY)))) as Record<string, unknown>;
    return {
      model: known(modelsText(), stored["model"]),
      effort: known(efforts(), stored["effort"]),
    };
  } catch {
    return NO_SETTINGS;
  }
}

/** Garde les réglages ; sans effet si le stockage est refusé. */
export function saveTurnSettings(storage: PreferenceStorage, settings: TurnSettingsItem): void {
  try {
    if (settings.model === null && settings.effort === null) storage.removeItem(KEY);
    else storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Préférence de confort : la perdre n'empêche rien.
  }
}

/** Les réglages d'un tour de Claude : seuls un modèle et un niveau d'effort de Claude sont gardés. */
export const claudeSettings = ({ model, effort }: AssistantSettings): TurnSettingsItem => ({
  model: known(modelsText(), model),
  effort: known(efforts(), effort),
});

/** Les modèles de Claude, pour la colonne d'assistant. */
export const CLAUDE_MODELS: ModelCatalog = {
  models: modelsText,
  efforts: () => efforts(),
  settled: (settings) => ({ ...settings, effort: claudeSettings(settings).effort }),
  text: (settings, used) => settingsText(claudeSettings(settings), used),
  load: loadTurnSettings,
  save: (storage, settings) => saveTurnSettings(storage, claudeSettings(settings)),
};

/** Le nombre de sous-agents qui travaillent. */
export const runningAgents = (map: AgentMap): number =>
  map.agents.filter((agent) => agent.state === "running").length;

/** Ce que dit la pastille des sous-agents en cours : « ● 1 agent », « ● 2 agents » (elle se cache à zéro). */
export const runningAgentsText = (map: AgentMap): string =>
  t("claude-agents-pastille", { nombre: runningAgents(map) });

/** La durée de la réponse en cours, à la seconde : « 7 s », « 2 min 05 s ». */
export function elapsedText(elapsedMs: number): string {
  const seconds = Math.floor(elapsedMs / 1000);
  return seconds < 60
    ? t("claude-duree-secondes", { secondes: seconds })
    : t("claude-duree-minutes", {
        minutes: String(Math.floor(seconds / 60)),
        secondes: String(seconds % 60).padStart(2, "0"),
      });
}

/** Une note jointe au message : son chemin depuis l'espace de travail et son titre. */
export interface AttachedNote {
  readonly path: string;
  readonly title: string;
}

/**
 * Les notes jointes : la note ouverte dans la colonne active (sauf si on l'a retirée, jusqu'à ce
 * qu'une autre s'ouvre), et celles ajoutées par « + », retirées une fois le message parti.
 */
export interface Attachments {
  readonly open: AttachedNote | null;
  /** Le chemin de la note ouverte, si on l'a retirée. */
  readonly removed: string | null;
  readonly added: readonly AttachedNote[];
}

export const NO_ATTACHMENTS: Attachments = { open: null, removed: null, added: [] };

/** La note ouverte dans la colonne active est `note` : une autre que la précédente est jointe. */
export function openNoteFollowed(attachments: Attachments, note: AttachedNote | null): Attachments {
  if (note !== null && attachments.open?.path === note.path) {
    return { ...attachments, open: note };
  }
  return { ...attachments, open: note, removed: null };
}

/** Les notes jointes, dans l'ordre : la note ouverte d'abord, chacune une fois. */
export function attachedNotes({ open, removed, added }: Attachments): readonly AttachedNote[] {
  const shown = open === null || open.path === removed ? [] : [open];
  const others = added.filter((note) => !shown.some((first) => first.path === note.path));
  return [...shown, ...others];
}

/** `note` est jointe par « + » ; déjà jointe, rien ne change. */
export function noteAttached(attachments: Attachments, note: AttachedNote): Attachments {
  const already = attachedNotes(attachments).some((joined) => joined.path === note.path);
  return already ? attachments : { ...attachments, added: [...attachments.added, note] };
}

/** La note `path` est retirée par sa croix. */
export function noteDetached(attachments: Attachments, path: string): Attachments {
  return {
    ...attachments,
    removed: attachments.open?.path === path ? path : attachments.removed,
    added: attachments.added.filter((note) => note.path !== path),
  };
}

/** Le message est parti : les notes ajoutées par « + » sont retirées, la note ouverte reste jointe. */
export function attachmentsSent(attachments: Attachments): Attachments {
  return { ...attachments, added: [] };
}

/** Le message envoyé à Claude : le texte, puis les chemins des notes jointes, qu'il lit lui-même. */
export function messageWithNotes(text: string, notes: readonly AttachedNote[]): string {
  if (notes.length === 0) return text;
  const paths = notes.map((note) => `- ${note.path}`).join("\n");
  return `${text}\n\n${t("claude-consigne-notes-jointes")}\n${paths}`;
}

/** Le titre d'une note dont on ne connaît que le chemin : le nom de son fichier, sans `.md`. */
export function titleFromPath(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}
