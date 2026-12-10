// Les fichiers de test qu'un passage de Vitest n'a pas joués. Quand le navigateur d'un projet d'écran se fige (son
// processus réseau ne répond plus aux sondes de Vitest pendant 30 s), Vitest arrête ce projet : les fichiers qui
// attendaient leur tour ne sont ni réussis ni en échec, et « Test Files 225 passed (454) » ne dit pas lesquels
// (compilation depuis zéro du 10/12, fiche 0180). Ce rapporteur les compte, les nomme et fait échouer le passage.

// Le processus de Node, sans `@types/node` (voir e2e/node-fs.d.ts).
interface NodeRun {
  exitCode?: number | string | null | undefined;
  readonly stderr: { write(text: string): unknown };
}
const nodeRun = (globalThis as unknown as { process: NodeRun }).process;

export interface PlayedFile {
  readonly path: string;
  readonly project: string;
  readonly state: "queued" | "pending" | "passed" | "failed" | "skipped";
}

const NAMED_PER_PROJECT = 5;

/** Le message qui nomme les fichiers non joués, chemins depuis `root` ; rien quand tous ont été joués. */
export function unplayedFilesMessage(
  files: readonly PlayedFile[],
  root: string,
): string | undefined {
  const unplayed = files.filter((file) => file.state === "queued" || file.state === "pending");
  if (unplayed.length === 0) return undefined;
  const byProject = new Map<string, string[]>();
  for (const file of unplayed) {
    byProject.set(file.project, [
      ...(byProject.get(file.project) ?? []),
      file.path.startsWith(`${root}/`) ? file.path.slice(root.length + 1) : file.path,
    ]);
  }
  const one = unplayed.length === 1;
  const lines = [
    one
      ? "✗ 1 fichier de test n'a pas été joué jusqu'au bout : ni réussi ni en échec, il ne compte pas dans « Test Files »."
      : `✗ ${unplayed.length} fichiers de test n'ont pas été joués jusqu'au bout : ni réussis ni en échec, ils ne comptent pas dans « Test Files ».`,
    "  Cause la plus probable : le navigateur de leur projet s'est arrêté ou figé (voir « Unhandled Error » plus haut).",
  ];
  for (const [project, paths] of byProject) {
    const named = paths.slice(0, NAMED_PER_PROJECT).join(", ");
    const others = paths.length - NAMED_PER_PROJECT;
    lines.push(
      `  ${project} (${paths.length}) : ${named}${others > 0 ? ` et ${others} autres` : ""}`,
    );
  }
  return lines.join("\n");
}

interface ReportedModule {
  readonly moduleId: string;
  readonly project: { readonly name: string };
  state(): PlayedFile["state"];
}

/** Rapporteur de Vitest : écrit le message en fin de passage et met le code de sortie à 1. */
export class UnplayedFilesReporter {
  private root = "";

  constructor(
    private readonly write: (text: string) => void = (text) => nodeRun.stderr.write(text),
    private readonly run: { exitCode?: number | string | null | undefined } = nodeRun,
  ) {}

  onInit(vitest: { config: { root: string } }): void {
    this.root = vitest.config.root;
  }

  onTestRunEnd(modules: readonly ReportedModule[]): void {
    const files = modules.map((module) => ({
      path: module.moduleId,
      project: module.project.name,
      state: module.state(),
    }));
    const message = unplayedFilesMessage(files, this.root);
    if (message === undefined) return;
    this.write(`\n${message}\n`);
    this.run.exitCode = 1;
  }
}
