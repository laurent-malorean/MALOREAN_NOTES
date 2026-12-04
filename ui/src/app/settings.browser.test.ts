import { describe, expect, it, vi } from "vitest";
import { fakeColumns, fakePane } from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { connectSettings, type SettingsGroups } from "./settings";

function setup(
  stored: Record<string, string> = {},
  groups: () => readonly SettingsGroups[] = () => [],
) {
  const items = new Map(Object.entries(stored));
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  const root = document.createElement("div");
  const layout = createLayout(root);
  document.body.replaceChildren(root);
  const documentElement = document.createElement("div");
  const columns = fakeColumns();
  const pane = fakePane();
  columns.panes.set(0, pane);
  const listeners: (() => void)[] = [];
  const systemDark = {
    matches: false,
    addEventListener: (type: string, listener: () => void) =>
      void (type === "change" && listeners.push(listener)),
  };
  const backend = {
    interfaceLanguage: vi.fn(async () => null as string | null),
    chooseInterfaceLanguage: vi.fn(async () => null),
    appBuildInfo: vi.fn(async () => ({
      version: "1.2.3",
      commit: "0aa67dc2e1ab",
      modified: false,
    })),
    technicalLogFolder: vi.fn(async () => "/Users/moi/Library/Application Support/notes/logs"),
    openTechnicalLogFolder: vi.fn(async () => null),
    componentsHealth: vi.fn(async () => []),
    buildDiagnostic: vi.fn(async () => ""),
    saveDiagnostic: vi.fn(async (): Promise<string | null> => null),
  };
  const reload = vi.fn();
  const shown: string[] = [];
  const settings = connectSettings(
    { documentElement, settings: layout.settings, settingsButton: layout.settingsButton },
    {
      ...{ columns: columns.open, storage, systemDark, groups, reload },
      ...{ backend, show: (message: string) => void shown.push(message), error: () => undefined },
      run: (action: Promise<unknown>) => void action.catch(() => undefined),
    },
  );
  return {
    layout,
    documentElement,
    pane,
    items,
    systemDark,
    listeners,
    settings,
    backend,
    reload,
    shown,
  };
}

describe("réglages", () => {
  it("les réglages gardés s'appliquent à l'interface et aux colonnes", () => {
    const t = setup({
      "malorean.settings": JSON.stringify({ charactersPerPage: 900, font: "mono" }),
    });
    expect(t.documentElement.dataset.font).toBe("mono");
    expect(t.pane.editor.setCharactersPerPage).toHaveBeenCalledWith(900);
    const added = fakePane();
    t.settings.configure(added.editor);
    expect(added.editor.setCharactersPerPage).toHaveBeenCalledWith(900);
  });

  it("en « Système », l'interface suit le Mac en direct, sans recharger ; clair et sombre ne le suivent pas", () => {
    const system = { "malorean.settings": JSON.stringify({ appearance: "system" }) };
    const t = setup(system);
    expect(t.documentElement.dataset.appearance).toBe("light");
    t.systemDark.matches = true;
    t.listeners.forEach((listener) => listener());
    expect(t.documentElement.dataset.appearance).toBe("dark");
    t.systemDark.matches = false;
    t.listeners.forEach((listener) => listener());
    expect(t.documentElement.dataset.appearance).toBe("light");
    expect(t.reload).not.toHaveBeenCalled();
    const fixed = setup({ "malorean.settings": JSON.stringify({ appearance: "light" }) });
    fixed.systemDark.matches = true;
    fixed.listeners.forEach((listener) => listener());
    expect(fixed.documentElement.dataset.appearance).toBe("light");
  });

  it("sans réglage gardé, l'interface est sombre, même avec un Mac en clair", () => {
    expect(setup().documentElement.dataset.appearance).toBe("dark");
  });

  it("l'ancien « auto » gardé suit le Mac, et se regarde comme « Système » dans les réglages", () => {
    const t = setup({ "malorean.settings": JSON.stringify({ appearance: "auto" }) });
    expect(t.documentElement.dataset.appearance).toBe("light");
    expect(JSON.parse(t.items.get("malorean.settings") as string).appearance).toBe("system");
  });

  it("le bouton ouvre la fenêtre des réglages ; un changement s'applique et se garde", () => {
    const t = setup();
    t.layout.settingsButton.click();
    expect(t.layout.settings.open).toBe(true);
    const input = t.layout.settings.querySelector<HTMLInputElement>(
      "input[name=charactersPerPage]",
    ) as HTMLInputElement;
    input.value = "2000";
    input.dispatchEvent(new Event("input"));
    expect(t.pane.editor.setCharactersPerPage).toHaveBeenLastCalledWith(2000);
    expect(JSON.parse(t.items.get("malorean.settings") ?? "{}").charactersPerPage).toBe(2000);
    t.layout.settings.close();
    t.settings.open();
    expect(t.layout.settings.open).toBe(true);
    t.layout.settings.close();
  });

  it("ouvre les réglages sur la catégorie demandée, et seulement s'il existe", () => {
    const t = setup();
    t.settings.openCategory("Index");
    expect(t.layout.settings.open).toBe(true);
    const selected = () =>
      t.layout.settings.querySelector('[role="tab"][aria-selected="true"]')?.textContent;
    expect(selected()).toBe("Index");
    t.layout.settings.close();
    t.settings.openCategory("Inconnu");
    expect(selected()).toBe("Index");
    t.layout.settings.close();
  });

  it("la fenêtre montre aussi les parties de plus, refaites à chaque ouverture", () => {
    let opened = 0;
    const t = setup({}, () => {
      opened += 1;
      const part = document.createElement("fieldset");
      part.className = "de-plus";
      return [{ settingsGroups: () => [part] }];
    });
    t.settings.open();
    expect(t.layout.settings.querySelectorAll(".de-plus")).toHaveLength(1);
    t.layout.settings.close();
    t.settings.open();
    expect(opened).toBe(2);
    t.layout.settings.close();
  });

  it("ajoute à la fenêtre les parties que donnent les sources de réglages, dans leur ordre, à chaque ouverture", () => {
    let opened = 0;
    const part = (name: string) => {
      const fieldset = document.createElement("fieldset");
      fieldset.id = `${name}-${opened}`;
      return fieldset;
    };
    const t = setup({}, () => [
      { settingsGroups: () => [part("un")] },
      { settingsGroups: () => [part("deux"), part("trois")] },
    ]);
    t.layout.settingsButton.click();
    const ids = () => [...t.layout.settings.querySelectorAll("fieldset[id]")].map((f) => f.id);
    expect(ids()).toEqual(["un-0", "deux-0", "trois-0"]);
    t.layout.settings.close();
    opened = 1;
    t.layout.settingsButton.click();
    expect(ids()).toEqual(["un-1", "deux-1", "trois-1"]);
  });

  it("la fenêtre a la partie « Langue » en premier, dans la catégorie de l'affichage", () => {
    const t = setup();
    t.settings.open();
    const select = t.layout.settings.querySelector<HTMLSelectElement>("#setting-interfaceLanguage");
    expect(select?.closest("fieldset")?.querySelector("legend")?.textContent).toBe("Langue");
    expect(select?.closest('[role="tabpanel"]')?.id).toBe("settings-panel-0");
    t.layout.settings.close();
  });

  it("changer de langue demande à Rust, garde la copie et recharge la fenêtre", async () => {
    const t = setup();
    t.settings.open();
    const select = t.layout.settings.querySelector(
      "#setting-interfaceLanguage",
    ) as HTMLSelectElement;
    select.value = "en";
    select.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalledTimes(1));
    expect(t.backend.chooseInterfaceLanguage).toHaveBeenCalledWith("en");
    expect(t.items.get("malorean.language")).toBe("en");
    t.layout.settings.close();
  });

  it("une source de réglages qui refuse empêche le changement de langue, avec son message", async () => {
    const t = setup({}, () => [
      { settingsGroups: () => [], languageRefusal: () => null },
      { settingsGroups: () => [], languageRefusal: () => "Pas maintenant." },
    ]);
    t.settings.open();
    const select = t.layout.settings.querySelector(
      "#setting-interfaceLanguage",
    ) as HTMLSelectElement;
    select.value = "en";
    select.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(select.value).toBe("auto"));
    expect(t.backend.chooseInterfaceLanguage).not.toHaveBeenCalled();
    expect(t.reload).not.toHaveBeenCalled();
    expect(t.shown).toEqual(["Pas maintenant."]);
    t.layout.settings.close();
  });

  it("au démarrage, la langue gardée par Rust prend la place de la copie, et recharge", async () => {
    const t = setup();
    t.backend.interfaceLanguage.mockResolvedValue("en");
    await t.settings.reconcileLanguage();
    expect(t.items.get("malorean.language")).toBe("en");
    expect(t.reload).toHaveBeenCalledTimes(1);
  });
});
