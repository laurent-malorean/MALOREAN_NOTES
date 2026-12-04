import { describe, expect, it } from "vitest";
import { FRAME_LIMIT_MS, type WindowProbe, windowState } from "./window-state";

/** Une fenêtre factice : `frame` et `timeout` jouent, à la main, la prochaine image et l'échéance. */
function fake(over: Partial<WindowProbe> = {}) {
  const callbacks = { frame: () => {}, timeout: () => {} };
  let time = 100;
  const probe: WindowProbe = {
    visibility: () => "visible",
    focused: () => true,
    nextFrame: (callback) => void (callbacks.frame = callback),
    now: () => time,
    later: (callback, ms) => void (expect(ms).toBe(FRAME_LIMIT_MS), (callbacks.timeout = callback)),
    ...over,
  };
  return { probe, callbacks, advance: (ms: number) => void (time += ms) };
}

describe("essai : l'état de la fenêtre", () => {
  it("dit la visibilité, le focus et le temps qu'a pris la prochaine image", async () => {
    const { probe, callbacks, advance } = fake({
      visibility: () => "hidden",
      focused: () => false,
    });
    const state = windowState(probe);
    advance(17);
    callbacks.frame();
    expect(await state).toEqual({ visibility: "hidden", focused: false, frameMs: 17 });
  });

  it("dit `null` quand l'image ne vient pas avant l'échéance", async () => {
    const { probe, callbacks } = fake();
    const state = windowState(probe);
    callbacks.timeout();
    expect(await state).toEqual({ visibility: "visible", focused: true, frameMs: null });
  });

  it("garde la première réponse : une image tardive ne change rien", async () => {
    const { probe, callbacks, advance } = fake();
    const state = windowState(probe);
    callbacks.timeout();
    advance(5_000);
    callbacks.frame();
    expect((await state).frameMs).toBeNull();
  });
});
