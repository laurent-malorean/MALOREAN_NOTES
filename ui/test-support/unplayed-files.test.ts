import { describe, expect, it } from "vitest";
import { unplayedFilesMessage, UnplayedFilesReporter, type PlayedFile } from "./unplayed-files";

const file = (path: string, state: PlayedFile["state"], project = "écran"): PlayedFile => ({
  path: `/dépôt/ui/${path}`,
  project,
  state,
});

describe("fichiers de test que le passage n'a pas joués", () => {
  it("ne dit rien quand chaque fichier a été joué, réussi, en échec ou sauté", () => {
    const files = [
      file("a.test.ts", "passed"),
      file("b.test.ts", "failed"),
      file("c.test.ts", "skipped"),
    ];
    expect(unplayedFilesMessage(files, "/dépôt/ui")).toBeUndefined();
  });

  it("compte et nomme, par projet, les fichiers restés en attente, chemins depuis ui/", () => {
    const files = [
      file("src/a.browser.test.ts", "passed"),
      file("src/b.browser.test.ts", "queued"),
      file("src/c.browser.test.ts", "pending"),
      file("src/d.test.ts", "pending", "logique"),
    ];
    expect(unplayedFilesMessage(files, "/dépôt/ui")).toBe(
      [
        "✗ 3 fichiers de test n'ont pas été joués jusqu'au bout : ni réussis ni en échec, ils ne comptent pas dans « Test Files ».",
        "  Cause la plus probable : le navigateur de leur projet s'est arrêté ou figé (voir « Unhandled Error » plus haut).",
        "  écran (2) : src/b.browser.test.ts, src/c.browser.test.ts",
        "  logique (1) : src/d.test.ts",
      ].join("\n"),
    );
  });

  it("au-delà de 5 fichiers d'un projet, nomme les 5 premiers et compte les autres", () => {
    const files = ["a", "b", "c", "d", "e", "f", "g"].map((name) =>
      file(`src/${name}.browser.test.ts`, "queued"),
    );
    expect(unplayedFilesMessage(files, "/dépôt/ui")?.split("\n").at(-1)).toBe(
      "  écran (7) : src/a.browser.test.ts, src/b.browser.test.ts, src/c.browser.test.ts, src/d.browser.test.ts, src/e.browser.test.ts et 2 autres",
    );
  });

  it("garde le chemin entier d'un fichier hors de ui/, et ne coupe pas un dossier voisin au nom proche", () => {
    const files: PlayedFile[] = [
      { path: "/ailleurs/x.test.ts", project: "logique", state: "queued" },
      { path: "/dépôt/ui-copie/y.test.ts", project: "logique", state: "queued" },
    ];
    expect(unplayedFilesMessage(files, "/dépôt/ui")?.split("\n").at(-1)).toBe(
      "  logique (2) : /ailleurs/x.test.ts, /dépôt/ui-copie/y.test.ts",
    );
  });

  it("dit « 1 fichier » au singulier", () => {
    expect(
      unplayedFilesMessage([file("src/a.browser.test.ts", "queued")], "/dépôt/ui")?.split("\n")[0],
    ).toBe(
      "✗ 1 fichier de test n'a pas été joué jusqu'au bout : ni réussi ni en échec, il ne compte pas dans « Test Files ».",
    );
  });
});

describe("le rapporteur de Vitest", () => {
  const modules = (states: PlayedFile["state"][]) =>
    states.map((state, index) => ({
      moduleId: `/dépôt/ui/src/f${index}.browser.test.ts`,
      project: { name: "écran" },
      state: () => state,
    }));

  it("écrit le message sur la sortie d'erreur et fait échouer le passage quand un fichier n'a pas été joué", () => {
    const written: string[] = [];
    const run = { exitCode: 0 as number | undefined };
    const reporter = new UnplayedFilesReporter((text) => written.push(text), run);
    reporter.onInit({ config: { root: "/dépôt/ui" } });
    reporter.onTestRunEnd(modules(["passed", "queued"]));
    expect(written).toEqual([
      `\n${unplayedFilesMessage([file("src/f1.browser.test.ts", "queued")], "/dépôt/ui")}\n`,
    ]);
    expect(run.exitCode).toBe(1);
  });

  it("n'écrit rien et laisse le code de sortie quand tout a été joué", () => {
    const written: string[] = [];
    const run = { exitCode: undefined as number | undefined };
    const reporter = new UnplayedFilesReporter((text) => written.push(text), run);
    reporter.onInit({ config: { root: "/dépôt/ui" } });
    reporter.onTestRunEnd(modules(["passed", "failed", "skipped"]));
    expect(written).toEqual([]);
    expect(run.exitCode).toBeUndefined();
  });
});
