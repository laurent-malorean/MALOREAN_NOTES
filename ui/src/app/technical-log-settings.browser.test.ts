import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppBuildItem } from "../bridge";
import { createTechnicalLogSettings } from "./technical-log-settings";

const BUILD: AppBuildItem = { version: "1.2.3", commit: "0aa67dc2e1ab", modified: false };
const FOLDER = "/Users/moi/Library/Application Support/net.malorean.notes/logs";

/** Les lectures du dossier, que le test rend quand il veut. */
function setup() {
  const reads: { resolve: (folder: string) => void; reject: (error: unknown) => void }[] = [];
  const builds: { resolve: (build: AppBuildItem) => void; reject: (error: unknown) => void }[] = [];
  const errors: unknown[] = [];
  const backend = {
    appBuildInfo: vi.fn(
      () => new Promise<AppBuildItem>((resolve, reject) => builds.push({ resolve, reject })),
    ),
    technicalLogFolder: vi.fn(
      () => new Promise<string>((resolve, reject) => reads.push({ resolve, reject })),
    ),
    openTechnicalLogFolder: vi.fn(async (): Promise<null> => null),
    componentsHealth: vi.fn(async () => []),
    buildDiagnostic: vi.fn(async () => ""),
    saveDiagnostic: vi.fn(async (): Promise<string | null> => null),
  };
  const settings = createTechnicalLogSettings({
    backend,
    show: () => undefined,
    run: (action) => void action.catch((error) => errors.push(error)),
  });
  const open = () => {
    const [group] = settings.settingsGroups() as [HTMLElement];
    document.body.replaceChildren(group);
    return group;
  };
  return { reads, builds, errors, backend, open, settings };
}

/** Les trois parties de la catégorie, telles que les réglages les montrent. */
function setupGroups(): HTMLElement[] {
  const t = setup();
  const parts = [...(t.settings.settingsGroups() as HTMLElement[])];
  document.body.replaceChildren(...parts);
  return parts;
}

const button = (group: HTMLElement) => group.querySelector("button") as HTMLButtonElement;
const folder = (group: HTMLElement) => group.querySelector(".technical-log-folder") as HTMLElement;
const error = (group: HTMLElement) =>
  group.querySelector(".setting-error:not(.technical-log-build-error)") as HTMLElement;
const version = (group: HTMLElement) =>
  group.querySelector(".technical-log-version") as HTMLElement;
const commit = (group: HTMLElement) => group.querySelector(".technical-log-commit") as HTMLElement;
const buildError = (group: HTMLElement) =>
  group.querySelector(".technical-log-build-error") as HTMLElement;

afterEach(() => document.body.replaceChildren());

describe("réglages : le journal technique (fiche 0153)", () => {
  it("dit à quoi il sert et ce qu'il ne contient jamais, sans jamais montrer le journal lui-même", () => {
    const t = setup();
    const group = t.open();
    expect(group.querySelector("legend")?.textContent).toBe("Journal technique");
    const purpose = group.querySelector(".setting-help")?.textContent ?? "";
    expect(purpose).toMatch(/Jamais le contenu de vos notes/);
    expect(purpose).toMatch(/Rien n'est envoyé hors de ce Mac/);
    expect(group.querySelectorAll("button")).toHaveLength(1);
  });

  it("ajoute, après le dossier, les parties « État des composants » et « Diagnostic local »", () => {
    const all = setupGroups();
    expect(all.map((part) => part.querySelector("legend")?.textContent)).toEqual([
      "Journal technique",
      "État des composants",
      "Diagnostic local",
    ]);
  });

  it("montre la lecture en cours : bouton grisé, pas d'erreur", () => {
    const t = setup();
    const group = t.open();
    expect(folder(group).textContent).toBe("Lecture du dossier du journal technique…");
    expect(button(group).disabled).toBe(true);
    expect(error(group).hidden).toBe(true);
  });

  it("montre le dossier une fois lu, et le bouton l'ouvre dans le Finder", async () => {
    const t = setup();
    const group = t.open();
    t.reads[0]?.resolve(FOLDER);
    await vi.waitFor(() => expect(folder(group).textContent).toBe(FOLDER));
    expect(button(group).disabled).toBe(false);
    expect(button(group).textContent).toBe("Afficher dans le Finder");
    button(group).click();
    expect(t.backend.openTechnicalLogFolder).toHaveBeenCalledOnce();
  });

  it("le bouton a son nom et sa bulle d'aide, et son libellé est celui du catalogue", () => {
    const t = setup();
    const group = t.open();
    expect(button(group).title).toBe("Ouvre le dossier du journal technique dans le Finder");
    expect(button(group).textContent).toBe("Afficher dans le Finder");
    expect(button(group).type).toBe("button");
  });

  it("le dossier est dit par son intitulé, en liste de définition (aucun nom accessible qui en croise un autre)", async () => {
    const t = setup();
    const group = t.open();
    const label = folder(group).previousElementSibling as HTMLElement;
    expect(label.textContent).toBe("Dossier du journal technique");
    expect([label.tagName, folder(group).tagName]).toEqual(["DT", "DD"]);
    expect(label.nextElementSibling).toBe(folder(group));
    expect(group.querySelector("[aria-labelledby], [aria-label]")).toBeNull();
  });

  it("dit que le journal est muet quand Rust n'a pas de dossier : pas de chemin, bouton grisé", async () => {
    const t = setup();
    const group = t.open();
    t.reads[0]?.reject({ key: "erreurs-journal-technique-indisponible", params: {} });
    await vi.waitFor(() => expect(error(group).hidden).toBe(false));
    expect(error(group).textContent).toBe("le journal technique n'est pas disponible");
    expect(error(group).getAttribute("role")).toBe("alert");
    expect(folder(group).hidden).toBe(true);
    expect(button(group).disabled).toBe(true);
  });

  it("montre l'erreur d'une ouverture refusée par le Mac", async () => {
    const t = setup();
    const group = t.open();
    t.reads[0]?.resolve(FOLDER);
    await vi.waitFor(() => expect(button(group).disabled).toBe(false));
    t.backend.openTechnicalLogFolder.mockRejectedValueOnce(new Error("refus"));
    button(group).click();
    await vi.waitFor(() => expect(t.errors).toHaveLength(1));
  });

  it("une lecture lente d'une ouverture précédente ne montre rien dans la suivante", async () => {
    const t = setup();
    const first = t.open();
    const second = t.open();
    t.reads[1]?.resolve(FOLDER);
    await vi.waitFor(() => expect(folder(second).textContent).toBe(FOLDER));
    t.reads[0]?.resolve("/ancien/dossier");
    await Promise.resolve();
    await Promise.resolve();
    expect(folder(first).textContent).toBe("Lecture du dossier du journal technique…");
    expect(folder(second).textContent).toBe(FOLDER);
  });

  describe("la version et le commit dont l'application est construite (fiche 0165)", () => {
    it("montre la lecture en cours, sans erreur", () => {
      const t = setup();
      const group = t.open();
      expect(version(group).textContent).toBe("Lecture de la version de l'application…");
      expect(commit(group).textContent).toBe("Lecture de la version de l'application…");
      expect(buildError(group).hidden).toBe(true);
    });

    it("montre la version et le commit, chacun sous son intitulé, en liste de définition", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.resolve(BUILD);
      await vi.waitFor(() => expect(version(group).textContent).toBe("1.2.3"));
      expect(commit(group).textContent).toBe("0aa67dc2e1ab");
      const labels = [...group.querySelectorAll("dt")].map((label) => label.textContent);
      expect(labels).toEqual([
        "Version de l'application",
        "Commit de la version",
        "Dossier du journal technique",
      ]);
      for (const value of [version(group), commit(group)]) {
        expect(value.tagName).toBe("DD");
        expect(value.previousElementSibling?.tagName).toBe("DT");
      }
      expect(buildError(group).hidden).toBe(true);
    });

    it("dit les modifications non commitées à côté du commit", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.resolve({ ...BUILD, modified: true });
      await vi.waitFor(() =>
        expect(commit(group).textContent).toBe("0aa67dc2e1ab (modifications non commitées)"),
      );
    });

    it("dit « inconnu » quand la compilation n'a pas su le commit, jamais un texte de Rust", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.resolve({ version: "1.2.3", commit: null, modified: false });
      await vi.waitFor(() => expect(commit(group).textContent).toBe("inconnu"));
      expect(version(group).textContent).toBe("1.2.3");
    });

    it("un commit inconnu ne dit pas « modifications non commitées »", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.resolve({ version: "1.2.3", commit: null, modified: true });
      await vi.waitFor(() => expect(commit(group).textContent).toBe("inconnu"));
    });

    it("se lit et se copie : la version et le commit sont des textes sélectionnables, qui passent à la ligne", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.resolve(BUILD);
      await vi.waitFor(() => expect(version(group).textContent).toBe("1.2.3"));
      expect(getComputedStyle(version(group)).userSelect).toBe("text");
      expect(getComputedStyle(commit(group)).userSelect).toBe("text");
      expect(getComputedStyle(commit(group)).overflowWrap).toBe("anywhere");
    });

    it("dit l'erreur si Rust ne répond pas, sans montrer de version", async () => {
      const t = setup();
      const group = t.open();
      t.builds[0]?.reject({ message: "refus" });
      await vi.waitFor(() => expect(buildError(group).hidden).toBe(false));
      expect(buildError(group).textContent).toBe("refus");
      expect(buildError(group).getAttribute("role")).toBe("alert");
      expect(version(group).textContent).toBe("");
      expect(commit(group).textContent).toBe("");
    });

    it("une lecture lente d'une ouverture précédente ne montre rien dans la suivante", async () => {
      const t = setup();
      const first = t.open();
      const second = t.open();
      t.builds[1]?.resolve(BUILD);
      await vi.waitFor(() => expect(version(second).textContent).toBe("1.2.3"));
      t.builds[0]?.resolve({ version: "0.0.1", commit: "ffffffffffff", modified: false });
      await Promise.resolve();
      await Promise.resolve();
      expect(version(first).textContent).toBe("Lecture de la version de l'application…");
      expect(version(second).textContent).toBe("1.2.3");
      t.builds[0]?.reject({ message: "tard" });
    });

    it("une erreur tardive d'une ouverture précédente ne montre rien non plus", async () => {
      const t = setup();
      const first = t.open();
      t.open();
      t.builds[0]?.reject({ message: "tard" });
      await Promise.resolve();
      await Promise.resolve();
      expect(buildError(first).hidden).toBe(true);
    });
  });
});
