import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppWarningsItem } from "../bridge";
import type { PinnedMessage } from "./messages";
import { connectWarnings, WARNINGS_POLL_MS } from "./warnings";

const NONE: AppWarningsItem = { indexToRebuild: false, preferencesSetAside: false };
const INDEX: AppWarningsItem = { indexToRebuild: true, preferencesSetAside: false };
const PREFERENCES: AppWarningsItem = { indexToRebuild: false, preferencesSetAside: true };

/** L'état que Rust dirait, que les tests changent ; chaque lecture peut être retenue et rendue plus tard. */
function setup(initial: AppWarningsItem = NONE) {
  const pinned: { message: PinnedMessage; removed: boolean }[] = [];
  const state = {
    warnings: initial,
    workspace: "/Notes",
    reads: 0,
    rebuilds: 0,
    errors: [] as unknown[],
  };
  const held: ((warnings: AppWarningsItem) => void)[] = [];
  const hold = { on: false };
  const appWarnings = vi.fn((): Promise<AppWarningsItem> => {
    state.reads += 1;
    const answer = state.warnings;
    if (!hold.on) return Promise.resolve(answer);
    return new Promise((resolve) => held.push(() => resolve(answer)));
  });
  const warnings = connectWarnings({
    backend: { appWarnings },
    messages: {
      pin: (message) => {
        const entry = { message, removed: false };
        pinned.push(entry);
        return () => void (entry.removed = true);
      },
      run: (action) => void action.catch((error) => state.errors.push(error)),
      error: (error) => state.errors.push(error),
    },
    workspace: {
      path: () => state.workspace,
      rebuildIndex: async () => {
        state.rebuilds += 1;
        state.warnings = NONE;
      },
    },
  });
  const visible = () => pinned.filter((entry) => !entry.removed).map((entry) => entry.message);
  /** L'utilisateur retire le message n° `index` : par la croix (`closed`) ou par son bouton d'action. */
  const userRemoves = (index: number, closed: boolean) => {
    const entry = pinned[index] as (typeof pinned)[number];
    entry.removed = true;
    entry.message.removed?.(closed);
  };
  return { state, pinned, visible, warnings, hold, held, appWarnings, userRemoves };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("avertissements de l'application", () => {
  it("ne montre rien quand tout va bien", async () => {
    const t = setup();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.pinned).toEqual([]);
  });

  it("lit tout de suite, puis toutes les deux secondes", async () => {
    const t = setup();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.state.reads).toBe(1);
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.state.reads).toBe(2);
    expect(WARNINGS_POLL_MS).toBe(2000);
  });

  it("montre l'index à reconstruire sans jamais parler d'un enregistrement échoué, avec le bouton qui le reconstruit", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    const [only, ...others] = t.visible();
    expect(others).toEqual([]);
    expect(only?.kind).toBe("warning");
    expect(only?.message).toMatch(/index de recherche/i);
    expect(only?.message).toMatch(/notes sont bien enregistrées/i);
    expect(only?.action?.label).toBe("Reconstruire l'index");
  });

  it("montre les préférences mises de côté, sans bouton", async () => {
    const t = setup(PREFERENCES);
    await vi.advanceTimersByTimeAsync(0);
    const [only] = t.visible();
    expect(t.visible()).toHaveLength(1);
    expect(only?.message).toMatch(/réglages/i);
    expect(only?.message).toMatch(/\.abime/);
    expect(only?.action).toBeUndefined();
  });

  it("montre les deux avertissements ensemble", async () => {
    const t = setup({ indexToRebuild: true, preferencesSetAside: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.visible()).toHaveLength(2);
  });

  it("n'empile pas le même avertissement à chaque lecture", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS * 3);
    expect(t.pinned).toHaveLength(1);
  });

  it("retire l'avertissement quand sa cause a disparu", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    t.state.warnings = NONE;
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.visible()).toEqual([]);
  });

  it("un avertissement fermé ne revient pas tant que sa cause dure, et revient si elle recommence", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    t.userRemoves(0, true);
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS * 2);
    expect(t.pinned).toHaveLength(1);
    t.state.warnings = NONE;
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    t.state.warnings = INDEX;
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.pinned).toHaveLength(2);
  });

  it("« Reconstruire l'index » reconstruit, puis relit : l'avertissement disparaît", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    const action = t.pinned[0]?.message.action;
    t.userRemoves(0, false);
    await action?.run();
    expect(t.state.rebuilds).toBe(1);
    expect(t.visible()).toEqual([]);
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.pinned).toHaveLength(1);
  });

  it("si la reconstruction échoue, l'avertissement revient à la lecture suivante", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    t.userRemoves(0, false);
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.pinned).toHaveLength(2);
    expect(t.visible()).toHaveLength(1);
  });

  it("ignore la réponse tardive d'une lecture faite dans un autre espace de travail", async () => {
    const t = setup(NONE);
    await vi.advanceTimersByTimeAsync(0);
    t.hold.on = true;
    t.state.warnings = INDEX;
    void t.warnings.refresh();
    await vi.advanceTimersByTimeAsync(0);
    t.state.workspace = "/Autre";
    (t.held[0] as () => void)();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.pinned).toEqual([]);
  });

  it("retire l'avertissement de l'index dès qu'un autre espace de travail est ouvert", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.visible()).toHaveLength(1);
    t.state.workspace = "/Autre";
    t.state.warnings = NONE;
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.visible()).toEqual([]);
  });

  it("l'avertissement sur l'index fermé dans un espace de travail se montre dans un autre, qui a le sien", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    t.userRemoves(0, true);
    t.state.workspace = "/Autre";
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.visible()).toHaveLength(1);
  });

  it("garde l'avertissement des préférences d'un espace de travail à l'autre", async () => {
    const t = setup(PREFERENCES);
    await vi.advanceTimersByTimeAsync(0);
    t.state.workspace = "/Autre";
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.visible()).toHaveLength(1);
    expect(t.pinned).toHaveLength(1);
  });

  it("montre l'erreur d'une lecture qui échoue, sans rien changer à l'écran", async () => {
    const t = setup(INDEX);
    await vi.advanceTimersByTimeAsync(0);
    t.appWarnings.mockRejectedValueOnce(new Error("pont coupé"));
    await vi.advanceTimersByTimeAsync(WARNINGS_POLL_MS);
    expect(t.state.errors).toHaveLength(1);
    expect(t.visible()).toHaveLength(1);
  });
});
