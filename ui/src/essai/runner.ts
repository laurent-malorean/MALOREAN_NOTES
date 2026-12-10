// Essai de l'application réelle (fiche 0054) : joue les scénarios l'un après l'autre. Une vérification
// ratée n'arrête pas le scénario (le rapport montre tout ce qui ne va pas) ; une erreur l'arrête.
import type { WindowState } from "./window-state";
import {
  type CheckReport,
  type Report,
  type ScenarioReport,
  buildReport,
  statusOf,
} from "./report";

/** Ce qu'un scénario dispose pour dire ce qu'il constate. */
export interface Trial {
  /** Une vérification : `ok` dit si c'est arrivé, `detail` ce qui a été mesuré. */
  check(name: string, ok: boolean, detail?: string): void;
  measure(key: string, value: unknown): void;
  note(text: string): void;
}

export interface Scenario {
  readonly name: string;
  run(trial: Trial): Promise<void>;
}

/** Au-delà, un scénario est tenu pour bloqué. */
const SCENARIO_TIMEOUT_MS = 90_000;

export interface Clock {
  now(): number;
}

/** La taille de la fenêtre, relevée au début et à la fin de chaque scénario : elle peut changer en route. */
type Viewport = () => { readonly width: number; readonly height: number };

/** L'état de la fenêtre (visibilité, focus, images) : relevé au début et à la fin de chaque scénario. */
type StateProbe = () => Promise<WindowState>;

/** Ce que l'écran montre à l'instant : relevé quand un scénario échoue, pour dire où en était la fenêtre. */
type Snapshot = () => string;

/** Ce que le déroulement relève autour de chaque scénario. */
export interface Probes {
  readonly viewport?: Viewport;
  readonly state?: StateProbe;
  readonly snapshot?: Snapshot;
  /** Un scénario commence : son nom, et le rapport partiel à écrire s'il ne finit jamais (Rust le garde). */
  readonly started?: (name: string, partial: Report) => Promise<unknown>;
  /** Un scénario a fini. */
  readonly finished?: (scenario: ScenarioReport) => Promise<unknown>;
}

/** L'erreur du scénario bloqué dans le rapport partiel : Rust l'écrit quand le scénario ne finit pas. */
export const BLOCKED_IN_RUST =
  "scénario bloqué : il n'a pas fini dans le délai que Rust surveille (rapport partiel écrit par Rust)";

/** Le scénario `name`, tel que le rapport partiel le montre s'il ne finit jamais. */
function blocked(name: string): ScenarioReport {
  const none = { width: 0, height: 0 };
  return {
    name,
    status: "échoué",
    durationMs: 0,
    checks: [],
    measures: {},
    notes: [],
    error: BLOCKED_IN_RUST,
    viewport: { start: none, end: none },
  };
}

/** Un avis à Rust : refusé, il n'arrête pas l'essai (seule la surveillance en dépend). */
async function tell(notice: Promise<unknown> | undefined): Promise<void> {
  await notice?.catch(() => undefined);
}

/** Le message d'une erreur : celle de Rust arrive en objet `{ message }`, une autre peut n'être qu'un texte. */
export function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error)
    return String(error.message);
  return typeof error === "string" ? error : JSON.stringify(error);
}

/** Rejette après `ms` ; `cancel` arrête l'attente quand le scénario a fini. */
function deadline(ms: number): { late: Promise<never>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`scénario bloqué : plus de ${ms} ms`)), ms);
  });
  return { late, cancel: () => clearTimeout(timer) };
}

/** Joue un scénario : ses vérifications, ses mesures, et l'erreur qui l'a arrêté s'il y en a une. */
export async function playScenario(
  scenario: Scenario,
  clock: Clock,
  timeoutMs = SCENARIO_TIMEOUT_MS,
  viewport: Viewport = () => ({ width: 0, height: 0 }),
  state?: StateProbe,
  snapshot?: Snapshot,
): Promise<ScenarioReport> {
  const checks: CheckReport[] = [];
  const measures: Record<string, unknown> = {};
  const notes: string[] = [];
  const trial: Trial = {
    check: (name, ok, detail = "") => void checks.push({ name, ok, detail }),
    measure: (key, value) => void (measures[key] = value),
    note: (text) => void notes.push(text),
  };
  const started = clock.now();
  const viewportStart = viewport();
  const stateStart = await state?.();
  const limit = deadline(timeoutMs);
  let error: string | null = null;
  try {
    await Promise.race([scenario.run(trial), limit.late]);
  } catch (caught) {
    error = messageOf(caught);
  } finally {
    limit.cancel();
  }
  if (state !== undefined) {
    measures["état de la fenêtre au début"] = stateStart;
    measures["état de la fenêtre à la fin"] = await state();
  }
  const status = statusOf(checks, error);
  // Relevé à l'instant de la fin : si le scénario a échoué, l'écran est encore dans l'état où il l'a laissé.
  if (status === "échoué" && snapshot !== undefined) notes.push(`écran à l'échec : ${snapshot()}`);
  return {
    name: scenario.name,
    status,
    durationMs: clock.now() - started,
    checks,
    measures,
    notes,
    error,
    viewport: { start: viewportStart, end: viewport() },
  };
}

/** Joue tous les scénarios, dans l'ordre, et fait le rapport. */
export async function playAll(
  scenarios: readonly Scenario[],
  window: Report["window"],
  clock: Clock,
  timeoutMs = SCENARIO_TIMEOUT_MS,
  probes: Probes = {},
): Promise<Report> {
  const started = clock.now();
  const played: ScenarioReport[] = [];
  for (const scenario of scenarios) {
    const partial = buildReport([...played, blocked(scenario.name)], window, clock.now() - started);
    await tell(probes.started?.(scenario.name, partial));
    const report = await playScenario(
      scenario,
      clock,
      timeoutMs,
      probes.viewport,
      probes.state,
      probes.snapshot,
    );
    played.push(report);
    await tell(probes.finished?.(report));
  }
  return buildReport(played, window, clock.now() - started);
}
