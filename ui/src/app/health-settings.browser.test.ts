import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentHealthItem } from "../bridge";
import { CATEGORY_SHOWN } from "../state/settings-categories";
import { createHealthSettings } from "./health-settings";

const ITEMS: ComponentHealthItem[] = [
  { component: "workspace", status: "operational", reason: "workspace-readable" },
  { component: "notes-index", status: "degraded", reason: "index-to-rebuild" },
  { component: "meaning-search", status: "unavailable", reason: "meaning-model-missing" },
  { component: "app-tools", status: "unknown", reason: "not-checkable" },
];

function setup() {
  const checks: {
    resolve: (items: ComponentHealthItem[]) => void;
    reject: (error: unknown) => void;
  }[] = [];
  const diagnostics: { resolve: (text: string) => void; reject: (error: unknown) => void }[] = [];
  const errors: unknown[] = [];
  const shown: string[] = [];
  const backend = {
    componentsHealth: vi.fn(
      () =>
        new Promise<ComponentHealthItem[]>((resolve, reject) => checks.push({ resolve, reject })),
    ),
    buildDiagnostic: vi.fn(
      () => new Promise<string>((resolve, reject) => diagnostics.push({ resolve, reject })),
    ),
    saveDiagnostic: vi.fn<(text: string) => Promise<string | null>>(async () => "/Users/moi/d.txt"),
  };
  const settings = createHealthSettings({
    backend,
    show: (message) => void shown.push(message),
    run: (action) => void action.catch((error) => errors.push(error)),
  });
  const open = () => {
    const parts = settings.settingsGroups() as [HTMLElement, HTMLElement];
    document.body.replaceChildren(...parts);
    return parts;
  };
  return { checks, diagnostics, errors, shown, backend, open };
}

const verify = (part: HTMLElement) => part.querySelector("button") as HTMLButtonElement;
const rows = (part: HTMLElement) => [...part.querySelectorAll(".component-health-row")];
const reading = (part: HTMLElement) => part.querySelector("[role=status]") as HTMLElement;
const error = (part: HTMLElement) => part.querySelector("[role=alert]") as HTMLElement;
const preview = (part: HTMLElement) => part.querySelector("textarea") as HTMLTextAreaElement;
const buttons = (part: HTMLElement) => [...part.querySelectorAll("button")] as HTMLButtonElement[];
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

afterEach(() => document.body.replaceChildren());

describe("réglages : l'état des composants (fiche 0169)", () => {
  it("ne vérifie rien tant que la catégorie n'est pas montrée ni le bouton cliqué", () => {
    const t = setup();
    const [components] = t.open();
    expect(t.backend.componentsHealth).not.toHaveBeenCalled();
    expect(rows(components)).toHaveLength(0);
    expect(reading(components).hidden).toBe(true);
    expect(error(components).hidden).toBe(true);
  });

  it("vérifie quand la catégorie est montrée, grise le bouton et dit que la vérification est en cours", () => {
    const t = setup();
    const [components] = t.open();
    components.dispatchEvent(new Event(CATEGORY_SHOWN));
    expect(t.backend.componentsHealth).toHaveBeenCalledOnce();
    expect(reading(components).hidden).toBe(false);
    expect(reading(components).textContent).toBe("Vérification en cours…");
    expect(verify(components).disabled).toBe(true);
  });

  it("montre chaque composant avec son nom, son état en mot et sa raison", async () => {
    const t = setup();
    const [components] = t.open();
    verify(components).click();
    t.checks[0]?.resolve(ITEMS);
    await vi.waitFor(() => expect(rows(components)).toHaveLength(4));
    const lines = rows(components).map((row) => row.textContent);
    expect(lines[0]).toBe(
      "Espace de travail ouvertOpérationnelLe dossier de l'espace de travail se lit.",
    );
    expect(lines[1]).toContain("Index des notes");
    expect(lines[1]).toContain("Dégradé");
    expect(lines[2]).toContain("Indisponible");
    expect(lines[3]).toContain("Inconnu");
    expect(
      rows(components).map(
        (row) => (row.querySelector("[data-status]") as HTMLElement).dataset["status"],
      ),
    ).toEqual(["operational", "degraded", "unavailable", "unknown"]);
    expect(reading(components).hidden).toBe(true);
    expect(verify(components).disabled).toBe(false);
  });

  it("dit l'erreur si Rust ne répond pas, sans liste", async () => {
    const t = setup();
    const [components] = t.open();
    verify(components).click();
    t.checks[0]?.reject({ message: "refus" });
    await vi.waitFor(() => expect(error(components).hidden).toBe(false));
    expect(error(components).textContent).toBe("refus");
    expect(rows(components)).toHaveLength(0);
    expect(verify(components).disabled).toBe(false);
  });

  it("une réponse plus ancienne que la dernière demande est ignorée", async () => {
    const t = setup();
    const [components] = t.open();
    verify(components).click();
    components.dispatchEvent(new Event(CATEGORY_SHOWN));
    t.checks[1]?.resolve(ITEMS.slice(0, 1));
    await vi.waitFor(() => expect(rows(components)).toHaveLength(1));
    t.checks[0]?.resolve(ITEMS);
    await flush();
    expect(rows(components)).toHaveLength(1);
    t.checks[0]?.reject({ message: "tard" });
    await flush();
    expect(error(components).hidden).toBe(true);
  });

  it("une réponse qui arrive après la fermeture des réglages ne montre rien", async () => {
    const t = setup();
    const [first] = t.open();
    first.dispatchEvent(new Event(CATEGORY_SHOWN));
    const [second] = t.open();
    t.checks[0]?.resolve(ITEMS);
    await flush();
    expect(rows(first)).toHaveLength(0);
    expect(rows(second)).toHaveLength(0);
  });

  it("une erreur tardive après la fermeture ne montre rien non plus", async () => {
    const t = setup();
    const [first] = t.open();
    first.dispatchEvent(new Event(CATEGORY_SHOWN));
    t.open();
    t.checks[0]?.reject({ message: "tard" });
    await flush();
    expect(error(first).hidden).toBe(true);
  });
});

describe("réglages : le diagnostic local (fiche 0169)", () => {
  it("au repos : rien de préparé, « Enregistrer sous… » grisé, l'aperçu caché", () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    expect(prepare.textContent).toBe("Préparer le diagnostic");
    expect(save.textContent).toBe("Enregistrer sous…");
    expect(prepare.disabled).toBe(false);
    expect(save.disabled).toBe(true);
    expect(preview(report).hidden).toBe(true);
    expect(t.backend.buildDiagnostic).not.toHaveBeenCalled();
  });

  it("dit où macOS range ses rapports de plantage, sans les lire", () => {
    const t = setup();
    const [, report] = t.open();
    expect(report.textContent).toContain("~/Library/Logs/DiagnosticReports");
  });

  it("ses boutons ont leur nom et leur bulle d'aide", () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    expect(prepare.title).toBe("Prépare le diagnostic et le montre ici, sans rien enregistrer");
    expect(save.title).toBe("Enregistre ce texte dans le fichier que vous choisissez");
  });

  it("montre la préparation en cours, puis le texte en entier, en lecture seule", async () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    prepare.click();
    expect(reading(report).hidden).toBe(false);
    expect(prepare.disabled).toBe(true);
    t.diagnostics[0]?.resolve("diagnostic de test");
    await vi.waitFor(() => expect(preview(report).value).toBe("diagnostic de test"));
    expect(preview(report).hidden).toBe(false);
    expect(preview(report).readOnly).toBe(true);
    expect(preview(report).getAttribute("aria-label")).toBe("Contenu du diagnostic");
    expect(save.disabled).toBe(false);
    expect(prepare.disabled).toBe(false);
    expect(reading(report).hidden).toBe(true);
  });

  it("enregistre le texte montré et dit où, sans rien dire si la fenêtre est annulée", async () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    prepare.click();
    t.diagnostics[0]?.resolve("diagnostic de test");
    await vi.waitFor(() => expect(save.disabled).toBe(false));
    save.click();
    await vi.waitFor(() => expect(t.shown).toHaveLength(1));
    expect(t.backend.saveDiagnostic).toHaveBeenCalledWith("diagnostic de test");
    expect(t.shown[0]).toContain("/Users/moi/d.txt");
    t.backend.saveDiagnostic.mockResolvedValueOnce(null);
    save.click();
    await flush();
    await flush();
    expect(t.shown).toHaveLength(1);
  });

  it("remonte l'erreur d'un enregistrement refusé", async () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    prepare.click();
    t.diagnostics[0]?.resolve("x");
    await vi.waitFor(() => expect(save.disabled).toBe(false));
    t.backend.saveDiagnostic.mockRejectedValueOnce(new Error("refus"));
    save.click();
    await vi.waitFor(() => expect(t.errors).toHaveLength(1));
  });

  it("dit l'erreur si le diagnostic ne se prépare pas : pas d'aperçu, rien à enregistrer", async () => {
    const t = setup();
    const [, report] = t.open();
    const [prepare, save] = buttons(report) as [HTMLButtonElement, HTMLButtonElement];
    prepare.click();
    t.diagnostics[0]?.reject({ message: "refus" });
    await vi.waitFor(() => expect(error(report).hidden).toBe(false));
    expect(error(report).textContent).toBe("refus");
    expect(preview(report).hidden).toBe(true);
    expect(save.disabled).toBe(true);
  });

  it("une préparation lente d'une ouverture précédente est ignorée, réponse comme erreur", async () => {
    const t = setup();
    const [, first] = t.open();
    buttons(first)[0]?.click();
    const [, second] = t.open();
    buttons(second)[0]?.click();
    t.diagnostics[1]?.resolve("récent");
    await vi.waitFor(() => expect(preview(second).value).toBe("récent"));
    t.diagnostics[0]?.resolve("ancien");
    await flush();
    expect(preview(second).value).toBe("récent");
    expect(preview(first).hidden).toBe(true);
    t.diagnostics[0]?.reject({ message: "tard" });
    await flush();
    expect(error(first).hidden).toBe(true);
  });
});
