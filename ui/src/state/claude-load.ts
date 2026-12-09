// Charge annoncée par Claude Code à chaque réponse, montrée dans la barre de saisie : la version
// du modèle qui a répondu, la limite d'utilisation de l'abonnement (session et semaine, avec leur
// remise à zéro) et le remplissage du contexte de la conversation (fiche 0032).
import { type AssistantTexts, CLAUDE_TEXTS } from "./assistant";
import type { ClaudeEventItem, LimitPeriodItem, UsageWindowItem } from "../bridge";
import { t } from "../i18n";

/** Le remplissage du contexte : les jetons occupés sur la taille maximale du contexte du modèle. */
export interface ContextFill {
  readonly used: number;
  readonly size: number;
}

/** La limite d'utilisation : atteinte ou non, et chaque période annoncée. */
export interface UsageLimits {
  readonly reached: boolean;
  readonly windows: readonly UsageWindowItem[];
}

export interface ClaudeLoad {
  /** Le nom complet du modèle qui a répondu dans cette conversation. */
  readonly model: string | null;
  readonly context: ContextFill | null;
  /** Celle de l'abonnement : elle ne dépend pas de la conversation. */
  readonly limits: UsageLimits | null;
}

export const NO_LOAD: ClaudeLoad = { model: null, context: null, limits: null };

/** Les événements qui annoncent la charge ; les autres ne la changent pas. */
export type LoadEvent = Extract<
  ClaudeEventItem,
  { kind: "modelUsed" | "usageLimits" | "contextFilled" }
>;

const LOAD_KINDS: ReadonlySet<ClaudeEventItem["kind"]> = new Set([
  "modelUsed",
  "usageLimits",
  "contextFilled",
]);

/** L'événement annonce la charge. */
export const isLoadEvent = (event: ClaudeEventItem): event is LoadEvent =>
  LOAD_KINDS.has(event.kind);

/** Un événement de Claude est arrivé : il annonce peut-être la charge. */
export function loadEventReceived(load: ClaudeLoad, event: ClaudeEventItem): ClaudeLoad {
  if (event.kind === "modelUsed") return { ...load, model: event.model };
  if (event.kind === "usageLimits") {
    return { ...load, limits: { reached: event.reached, windows: event.windows } };
  }
  if (event.kind === "contextFilled") {
    return { ...load, context: { used: event.used, size: event.size } };
  }
  return load;
}

/** Normal, proche de la limite (couleur d'alerte), ou limite atteinte. */
export type LoadLevel = "normal" | "close" | "reached";

/** À partir de cette part utilisée, la pastille prend la couleur d'alerte. */
const CLOSE_PERCENT = 80;

/** Ce qu'une pastille de la charge montre : son texte, sa bulle d'aide et son niveau. */
export interface LoadChip {
  readonly text: string;
  readonly title: string;
  readonly level: LoadLevel;
}

const levelOf = (percent: number): LoadLevel => (percent >= CLOSE_PERCENT ? "close" : "normal");

/** La pastille du contexte : « Contexte 42 % » ; rien avant la première réponse de la conversation. */
export function contextChip(context: ContextFill | null): LoadChip | null {
  if (context === null) return null;
  const percent = Math.round((context.used / context.size) * 100);
  return {
    text: t("claude-contexte-pastille", { pourcent: percent }),
    title: t("claude-contexte-bulle", {
      pourcent: percent,
      utilise: context.used,
      taille: context.size,
    }),
    level: levelOf(percent),
  };
}

const MINUTE = 60_000;

/** Le temps avant une remise à zéro : « 59 min », « 3 h 05 », « 5 j 3 h ». */
export function remainingText(remainingMs: number): string {
  const minutes = Math.ceil(remainingMs / MINUTE);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return t("claude-delai-minutes", { minutes: String(minutes) });
  if (hours < 24) {
    return t("claude-delai-heures", {
      heures: String(hours),
      minutes: String(minutes % 60).padStart(2, "0"),
    });
  }
  return t("claude-delai-jours", {
    jours: String(Math.floor(hours / 24)),
    heures: String(hours % 24),
  });
}

/** Une période vue à l'instant `nowMs` : remise à zéro passée, elle repart de 0 %. */
interface Period {
  readonly period: LimitPeriodItem;
  readonly percent: number;
  /** Le temps avant sa remise à zéro ; rien si elle est passée. */
  readonly remaining: string | null;
}

function periodAt({ period, percent, resetsAt }: UsageWindowItem, nowMs: number): Period {
  const remainingMs = resetsAt * 1000 - nowMs;
  return remainingMs > 0
    ? { period, percent, remaining: remainingText(remainingMs) }
    : { period, percent: 0, remaining: null };
}

const periodLine = ({ period, percent, remaining }: Period) => {
  const session = period === "session";
  if (remaining === null) {
    return t(session ? "claude-limite-session-remise" : "claude-limite-semaine-remise");
  }
  const params = { pourcent: percent, delai: remaining };
  return t(session ? "claude-limite-session-utilisee" : "claude-limite-semaine-utilisee", params);
};

export const limitExplained = () => CLAUDE_TEXTS.limitExplained();
export const limitClose = () => CLAUDE_TEXTS.limitClose();
export const limitReached = () => CLAUDE_TEXTS.limitReached();

/** Le texte de la pastille : la période la plus utilisée, ou la limite atteinte ; le délai (`null` : aucun) suit. */
function chipText(named: Period | null, delay: string | null): string {
  if (named === null) {
    return delay === null
      ? t("claude-limite-atteinte")
      : t("claude-limite-atteinte-delai", { delai: delay });
  }
  const params = { pourcent: named.percent, delai: delay ?? "" };
  if (named.period === "session") {
    return delay === null
      ? t("claude-limite-session", params)
      : t("claude-limite-session-delai", params);
  }
  return delay === null
    ? t("claude-limite-semaine", params)
    : t("claude-limite-semaine-delai", params);
}

/**
 * La pastille de la limite d'utilisation à l'instant `nowMs`, sur la période la plus utilisée :
 * « Session 16 % · 59 min » ; « Limite atteinte · 59 min » ; rien avant la première réponse.
 */
export function limitChip(
  limits: UsageLimits | null,
  nowMs: number,
  texts: AssistantTexts = CLAUDE_TEXTS,
): LoadChip | null {
  if (limits === null || (limits.windows.length === 0 && !limits.reached)) return null;
  const periods = limits.windows.map((window) => periodAt(window, nowMs));
  const most = periods.reduce<Period | null>(
    (best, period) => (best === null || period.percent > best.percent ? period : best),
    null,
  );
  const delay = most?.remaining ?? null;
  // Atteinte, la limite se dit en toutes lettres ; sinon, la période la plus utilisée.
  const named = limits.reached ? null : most;
  const level: LoadLevel = named === null ? "reached" : levelOf(named.percent);
  const warning = { normal: [], close: [texts.limitClose()], reached: [texts.limitReached()] }[
    level
  ];
  return {
    text: chipText(named, delay),
    title: [...warning, texts.limitExplained(), ...periods.map(periodLine)].join("\n"),
    level,
  };
}
