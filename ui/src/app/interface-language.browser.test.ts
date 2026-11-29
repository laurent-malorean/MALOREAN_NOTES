import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage, supportedLanguages } from "../i18n";
import { fakeColumns } from "../../test-support/app-fixture";
import { createInterfaceLanguage, languageOptions } from "./interface-language";

afterEach(() => setLanguage("fr"));

function setup(refusal: () => string | null = () => null, stored: Record<string, string> = {}) {
  const items = new Map(Object.entries(stored));
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  const calls: string[] = [];
  const columns = fakeColumns();
  columns.open.flushAll = async () => void calls.push("enregistrer");
  const backend = {
    interfaceLanguage: vi.fn(async () => null as string | null),
    chooseInterfaceLanguage: vi.fn(async (language: string | null) => {
      calls.push(`garder ${language}`);
      return null;
    }),
  };
  const shown: [string, string | undefined][] = [];
  const errors: unknown[] = [];
  const reload = vi.fn(() => void calls.push("recharger"));
  const language = createInterfaceLanguage({
    ...{ backend, columns: columns.open, storage, refusal, reload },
    show: (message, kind) => void shown.push([message, kind]),
    error: (error) => void errors.push(error),
  });
  const group = () => {
    const element = language.settingsGroups()[0] as HTMLElement;
    document.body.replaceChildren(element);
    return element.querySelector("select") as HTMLSelectElement;
  };
  return { language, backend, items, calls, shown, errors, reload, group };
}

const choose = (select: HTMLSelectElement, value: string) => {
  select.value = value;
  select.dispatchEvent(new Event("change"));
};

describe("les choix de langue", () => {
  it("sont Automatique, puis chaque langue du catalogue écrite dans sa propre langue", () => {
    expect(languageOptions().map((o) => [o.value, o.label])).toEqual([
      ["auto", "Automatique"],
      ["fr", "Français"],
      ["en", "English"],
      ["pt-BR", "Português (Brasil)"],
    ]);
    setLanguage("en");
    expect(languageOptions().map((o) => [o.value, o.label])).toEqual([
      ["auto", "Automatic"],
      ["fr", "Français"],
      ["en", "English"],
      ["pt-BR", "Português (Brasil)"],
    ]);
    setLanguage("pt-BR");
    expect(languageOptions().map((o) => [o.value, o.label])).toEqual([
      ["auto", "Automático"],
      ["fr", "Français"],
      ["en", "English"],
      ["pt-BR", "Português (Brasil)"],
    ]);
  });
});

describe("les langues du catalogue", () => {
  it("ont toutes un nom dans la liste : une langue de plus au catalogue demande son nom", () => {
    const listed = languageOptions().map((option) => option.value);
    expect(listed.slice(1).sort()).toEqual(supportedLanguages());
  });
});

describe("la partie « Langue » des réglages", () => {
  it("montre le choix gardé dans la copie, automatique au départ", () => {
    expect(setup().group().value).toBe("auto");
    expect(setup(undefined, { "malorean.language": "en" }).group().value).toBe("en");
  });

  it("enregistre ce qui est tapé, garde le choix dans Rust puis dans la copie, et recharge, dans cet ordre", async () => {
    const t = setup();
    choose(t.group(), "en");
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalled());
    expect(t.calls).toEqual(["enregistrer", "garder en", "recharger"]);
    expect(t.items.get("malorean.language")).toBe("en");
  });

  it("revenir à Automatique garde « rien » dans Rust", async () => {
    const t = setup(undefined, { "malorean.language": "en" });
    choose(t.group(), "auto");
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalled());
    expect(t.backend.chooseInterfaceLanguage).toHaveBeenCalledWith(null);
    expect(t.items.get("malorean.language")).toBe("auto");
  });

  it("refuse pendant une saisie vocale ou un téléchargement : message d'erreur, rien n'est gardé, la liste revient", async () => {
    const t = setup(() => "Terminez la saisie vocale avant de changer de langue.");
    const select = t.group();
    choose(select, "en");
    await vi.waitFor(() => expect(select.value).toBe("auto"));
    expect(t.shown).toEqual([["Terminez la saisie vocale avant de changer de langue.", "error"]]);
    expect(t.calls).toEqual([]);
    expect(t.items.has("malorean.language")).toBe(false);
  });

  it("dit l'erreur de Rust, ne recharge pas, et remet la liste", async () => {
    const t = setup();
    t.backend.chooseInterfaceLanguage.mockRejectedValue(new Error("refusé"));
    const select = t.group();
    choose(select, "en");
    await vi.waitFor(() => expect(select.value).toBe("auto"));
    expect(t.errors).toHaveLength(1);
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("un refus puis un choix accepté : la liste garde le nouveau choix", async () => {
    let refused: string | null = "non";
    const t = setup(() => refused);
    const select = t.group();
    choose(select, "en");
    await vi.waitFor(() => expect(select.value).toBe("auto"));
    refused = null;
    choose(select, "fr");
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalled());
    expect(select.value).toBe("fr");
  });
});

describe("au démarrage", () => {
  it("ne fait rien quand la copie dit déjà ce que Rust garde", async () => {
    const t = setup(undefined, { "malorean.language": "en" });
    t.backend.interfaceLanguage.mockResolvedValue("en");
    await t.language.reconcile();
    expect(t.reload).not.toHaveBeenCalled();
    const automatic = setup();
    await automatic.language.reconcile();
    expect(automatic.reload).not.toHaveBeenCalled();
  });

  it("refait la copie d'après Rust et recharge une fois, quand ils diffèrent", async () => {
    const t = setup(undefined, { "malorean.language": "en" });
    t.backend.interfaceLanguage.mockResolvedValue(null);
    await t.language.reconcile();
    expect(t.items.get("malorean.language")).toBe("auto");
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("ne recharge pas si la copie ne peut pas être écrite : ce serait boucler", async () => {
    const reload = vi.fn();
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("refusé");
      },
      removeItem: () => undefined,
    };
    const language = createInterfaceLanguage({
      backend: {
        interfaceLanguage: async () => "en",
        chooseInterfaceLanguage: async () => null,
      },
      columns: fakeColumns().open,
      storage: refusing,
      refusal: () => null,
      reload,
      show: () => undefined,
      error: () => undefined,
    });
    await language.reconcile();
    expect(reload).not.toHaveBeenCalled();
  });
});
