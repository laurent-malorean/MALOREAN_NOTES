// L'affichage du panneau des annotations : lu de Rust, choisi, gardé ; un choix fait avant la réponse l'emporte.
import { describe, expect, it } from "vitest";
import { createAnnotationsDisplay } from "./annotations-display";

function display(
  read: Promise<boolean> = Promise.resolve(true),
  save = (): Promise<null> => Promise.resolve(null),
) {
  const saved: boolean[] = [];
  const errors: unknown[] = [];
  const shown = createAnnotationsDisplay({
    backend: {
      annotationsPanelShown: () => read,
      chooseAnnotationsPanelShown: (value: boolean) => {
        saved.push(value);
        return save();
      },
    },
    error: (error) => errors.push(error),
  });
  return { shown, saved, errors };
}

const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("l'affichage du panneau des annotations", () => {
  it("n'est pas connu avant la réponse de Rust, puis prend sa valeur", async () => {
    const { shown } = display(Promise.resolve(false));
    expect(shown.shown()).toBeNull();
    await settled();
    expect(shown.shown()).toBe(false);
  });

  it("prévient ceux qui le suivent à chaque changement, et plus après qu'ils ont cessé", async () => {
    const { shown } = display();
    let calls = 0;
    const stop = shown.watch(() => (calls += 1));
    await settled();
    expect(calls).toBe(1);
    shown.toggle();
    expect(calls).toBe(2);
    stop();
    shown.toggle();
    expect(calls).toBe(2);
  });

  it("bascule et garde chaque choix", async () => {
    const { shown, saved } = display();
    await settled();
    shown.toggle();
    expect(shown.shown()).toBe(false);
    shown.toggle();
    expect(shown.shown()).toBe(true);
    expect(saved).toEqual([false, true]);
  });

  it("ne garde rien quand le choix ne change rien", async () => {
    const { shown, saved } = display();
    let calls = 0;
    shown.watch(() => (calls += 1));
    await settled();
    shown.choose(true);
    expect(saved).toEqual([]);
    expect(calls).toBe(1);
  });

  it("un choix fait avant la réponse de Rust l'emporte sur elle", async () => {
    let answer: (shown: boolean) => void = () => undefined;
    const { shown, saved } = display(new Promise((resolve) => (answer = resolve)));
    shown.toggle();
    expect(shown.shown()).toBe(false);
    shown.choose(true);
    answer(false);
    await settled();
    expect(shown.shown()).toBe(true);
    expect(saved).toEqual([false, true]);
  });

  it("dit l'échec de la lecture et de l'enregistrement, le choix reste à l'écran", async () => {
    const { shown, errors } = display(Promise.reject(new Error("lecture")), () =>
      Promise.reject(new Error("écriture")),
    );
    await settled();
    expect(shown.shown()).toBeNull();
    shown.choose(false);
    await settled();
    expect(shown.shown()).toBe(false);
    expect(errors.map((error) => (error as Error).message)).toEqual(["lecture", "écriture"]);
  });
});
