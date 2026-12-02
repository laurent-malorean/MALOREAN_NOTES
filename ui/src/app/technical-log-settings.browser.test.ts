import { afterEach, describe, expect, it, vi } from "vitest";
import { createTechnicalLogSettings } from "./technical-log-settings";

const FOLDER = "/Users/moi/Library/Application Support/net.malorean.notes/logs";

/** Les lectures du dossier, que le test rend quand il veut. */
function setup() {
  const reads: { resolve: (folder: string) => void; reject: (error: unknown) => void }[] = [];
  const errors: unknown[] = [];
  const backend = {
    technicalLogFolder: vi.fn(
      () => new Promise<string>((resolve, reject) => reads.push({ resolve, reject })),
    ),
    openTechnicalLogFolder: vi.fn(async (): Promise<null> => null),
  };
  const settings = createTechnicalLogSettings({
    backend,
    run: (action) => void action.catch((error) => errors.push(error)),
  });
  const open = () => {
    const [group] = settings.settingsGroups() as [HTMLElement];
    document.body.replaceChildren(group);
    return group;
  };
  return { reads, errors, backend, open };
}

const button = (group: HTMLElement) => group.querySelector("button") as HTMLButtonElement;
const folder = (group: HTMLElement) => group.querySelector(".technical-log-folder") as HTMLElement;
const error = (group: HTMLElement) => group.querySelector(".setting-error") as HTMLElement;

afterEach(() => document.body.replaceChildren());

describe("réglages : le journal technique (fiche 0153)", () => {
  it("dit à quoi il sert et ce qu'il ne contient jamais, sans écran de diagnostic", () => {
    const t = setup();
    const group = t.open();
    expect(group.querySelector("legend")?.textContent).toBe("Journal technique");
    const purpose = group.querySelector(".setting-help")?.textContent ?? "";
    expect(purpose).toMatch(/Jamais le contenu de vos notes/);
    expect(purpose).toMatch(/Rien n'est envoyé hors de ce Mac/);
    expect(group.querySelectorAll("button")).toHaveLength(1);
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
    const label = group.querySelector(".technical-log-label") as HTMLElement;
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
});
