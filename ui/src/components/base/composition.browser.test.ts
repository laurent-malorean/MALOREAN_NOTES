// La composition d'un caractère : la touche qui en fait partie, d'après l'événement seul ou suivie sur un élément.
import { afterEach, describe, expect, it } from "vitest";
import { composingKey, watchComposition } from "./composition";

const keydown = (init: KeyboardEventInit & { keyCode?: number } = {}) => {
  const event = new KeyboardEvent("keydown", { key: "Enter", ...init });
  if (init.keyCode !== undefined) Object.defineProperty(event, "keyCode", { value: init.keyCode });
  return event;
};

afterEach(() => document.body.replaceChildren());

describe("la composition d'un caractère", () => {
  it("d'après l'événement : isComposing, ou keyCode 229 (WebKit)", () => {
    expect(composingKey(keydown({ isComposing: true }))).toBe(true);
    expect(composingKey(keydown({ keyCode: 229 }))).toBe(true);
    expect(composingKey(keydown({ keyCode: 13 }))).toBe(false);
  });

  it("suivie sur un élément : pendant, puis jusqu'au relâchement d'une touche ou à la perte du focus", () => {
    const field = document.createElement("textarea");
    document.body.append(field);
    const composing = watchComposition(field);
    const fire = (type: string) => field.dispatchEvent(new Event(type, { bubbles: true }));
    expect(composing(keydown())).toBe(false);
    fire("compositionstart");
    expect(composing(keydown())).toBe(true);
    fire("compositionend");
    expect(composing(keydown())).toBe(true);
    fire("keyup");
    expect(composing(keydown())).toBe(false);
    fire("compositionstart");
    fire("compositionend");
    fire("focusout");
    expect(composing(keydown())).toBe(false);
  });
});
