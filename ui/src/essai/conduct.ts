// Essai de l'application réelle (fiche 0054) : le déroulement d'un essai. Rust donne les emplacements ;
// l'interface joue les scénarios, remet le rapport à Rust, puis demande à quitter. Sans emplacements
// (application lancée normalement), il ne se passe rien.
import { type Clock, type Probes, type Scenario, playAll } from "./runner";
import type { Report } from "./report";
import type { WindowState } from "./window-state";

/** Les emplacements donnés par Rust, d'après l'environnement du lancement. */
export interface Settings {
  readonly report: string;
  readonly workspace: string;
  /** Les parties de nom (séparées par `|`) des scénarios à jouer seuls ; `null` : tous. */
  readonly scenarios: string | null;
}

/** Ce que le déroulement demande à l'application : les commandes de l'essai et la fenêtre. */
export interface Host {
  settings(): Promise<Settings | null>;
  writeReport(report: string): Promise<unknown>;
  quit(): Promise<unknown>;
  window(): Report["window"];
  /** L'état de la fenêtre, relevé autour de chaque scénario. */
  windowState?(): Promise<WindowState>;
  /** Ce que l'écran montre à l'instant, relevé quand un scénario échoue. */
  screenSnapshot?(): string;
  /** Prévient Rust qu'un scénario commence (avec le rapport partiel à écrire s'il ne finit jamais), puis qu'il a fini. */
  scenarioStarted?: Probes["started"];
  scenarioFinished?: Probes["finished"];
  /** La mise en place des scénarios : prépare l'espace de travail, rend les scénarios à jouer. */
  prepare(settings: Settings): Promise<readonly Scenario[]>;
}

/**
 * Les scénarios dont le nom contient l'une des parties de `filter` (séparées par `|`, sans tenir compte des
 * majuscules) ; tous si `filter` est vide. Un filtre qui ne retient rien est une erreur : un essai vide ne prouve rien.
 */
export function selectScenarios(
  all: readonly Scenario[],
  filter: string | null,
): readonly Scenario[] {
  const parts = (filter ?? "")
    .split("|")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part !== "");
  if (parts.length === 0) return all;
  const chosen = all.filter((s) => parts.some((part) => s.name.toLowerCase().includes(part)));
  if (chosen.length === 0) throw new Error(`aucun scénario ne correspond à « ${filter} »`);
  return chosen;
}

/** Une mise en place ratée devient un scénario échoué, pour que le rapport le dise. */
function failedSetup(error: unknown): Scenario {
  const message = error instanceof Error ? error.message : String(error);
  return {
    name: "Mise en place de l'essai",
    run: () => Promise.reject(new Error(message)),
  };
}

/** Joue l'essai ; rend vrai s'il a eu lieu. L'application quitte dans tous les cas, rapport écrit ou non. */
export async function conduct(host: Host, clock: Clock): Promise<boolean> {
  const settings = await host.settings();
  if (settings === null) return false;
  try {
    const scenarios = await host.prepare(settings).catch((error: unknown) => [failedSetup(error)]);
    const viewport = () => host.window();
    const report = await playAll(scenarios, host.window(), clock, undefined, {
      viewport,
      state: host.windowState,
      snapshot: host.screenSnapshot,
      started: host.scenarioStarted,
      finished: host.scenarioFinished,
    });
    await host.writeReport(JSON.stringify(report, null, 2));
  } finally {
    await host.quit();
  }
  return true;
}
