// Contrat de la poignée de hauteur (fiche 0164, `doc/developpement/design-system.md` § 4.2) : un séparateur horizontal
// nommé, avec sa bulle d'aide, atteint par Tab ; tirée, elle change la hauteur de sa zone (au-dessus ou au-dessous
// d'elle) entre ses bornes et la garde ; au clavier, flèches, Début et Fin ; un double-clic rend la hauteur par défaut.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { memoryStorage } from "../../../test-support/storage";
import { origin, spokenName, tabbable } from "../../../test-support/contract";
import { keptHeight } from "../../state/kept-height";
import { connectHeightHandle } from "./height-handle";

const KEY = "malorean.folders-tree-height";

function mount(side: "above" | "below" = "above", storage = memoryStorage()) {
  const container = document.createElement("div");
  document.body.append(container);
  const zone = { height: 100 };
  const disconnect = connectHeightHandle({
    ...{ label: "Hauteur de l'essai", className: "essai-poignee", container, side },
    place: (handle) => container.append(handle),
    zone: {
      fix: (height) => void (zone.height = height),
      release: () => void (zone.height = 100),
      bounds: () => ({ now: zone.height, min: 50, max: 200 }),
    },
    kept: keptHeight(storage, "folders-tree-height"),
  });
  const handle = container.querySelector(".height-handle") as HTMLElement;
  const point = (target: EventTarget, type: string, clientY: number) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientY }));
  const drag = (dy: number) => {
    point(handle, "pointerdown", 300);
    point(document, "pointermove", 300 + dy);
    const during = container.classList.contains("resizing-height");
    point(document, "pointerup", 300 + dy);
    return during;
  };
  return { container, handle, zone, storage, drag, point, disconnect };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de la poignée de hauteur", () => {
  it("un séparateur horizontal nommé, avec sa bulle d'aide et ses valeurs, atteint par Tab", async () => {
    origin();
    const { handle } = mount();
    expect(handle.getAttribute("role")).toBe("separator");
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(spokenName(handle)).toBe("Hauteur de l'essai");
    expect(handle.title).toBe("Tirer pour changer la hauteur ; double-clic : hauteur par défaut");
    expect(handle.className).toBe("height-handle essai-poignee");
    expect(["now", "min", "max"].map((one) => handle.getAttribute(`aria-value${one}`))).toEqual([
      ...["100", "50", "200"],
    ]);
    expect(tabbable(document.body).at(-1)).toBe(handle);
    const rest = getComputedStyle(handle).backgroundColor;
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(handle);
    expect(getComputedStyle(handle).backgroundColor).not.toBe(rest);
  });

  it("tirée vers le bas, elle agrandit la zone du dessus et réduit celle du dessous", () => {
    const above = mount("above");
    expect(above.drag(30)).toBe(true);
    expect(above.zone.height).toBe(130);
    expect(above.storage.items.get(KEY)).toBe("130");
    expect(above.container.classList.contains("resizing-height")).toBe(false);
    const below = mount("below");
    below.drag(30);
    expect(below.zone.height).toBe(70);
    below.drag(-50);
    expect(below.zone.height).toBe(120);
    expect(below.storage.items.get(KEY)).toBe("120");
  });

  it("s'arrête aux bornes ; un simple clic ne garde rien", () => {
    const { drag, zone, storage, handle } = mount();
    drag(0);
    expect(zone.height).toBe(100);
    expect(storage.items.size).toBe(0);
    drag(5000);
    expect(zone.height).toBe(200);
    drag(-5000);
    expect(zone.height).toBe(50);
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
  });

  it("au clavier : la poignée suit la flèche, Début et Fin vont au minimum et au maximum", () => {
    for (const [side, up, down] of [
      ["above", 84, 116],
      ["below", 116, 84],
    ] as const) {
      const press = (key: string) => {
        const { handle, zone, storage } = mount(side);
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        handle.dispatchEvent(event);
        return [zone.height, storage.items.get(KEY), event.defaultPrevented];
      };
      expect(press("ArrowUp")).toEqual([up, String(up), true]);
      expect(press("ArrowDown")).toEqual([down, String(down), true]);
      expect(press("Home")).toEqual([50, "50", true]);
      expect(press("End")).toEqual([200, "200", true]);
      expect(press("a")).toEqual([100, undefined, false]);
    }
  });

  it("la hauteur gardée est donnée à la zone ; un double-clic l'oublie", () => {
    const { handle, zone, storage } = mount("above", memoryStorage({ [KEY]: "150" }));
    expect(zone.height).toBe(150);
    expect(handle.getAttribute("aria-valuenow")).toBe("150");
    handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(zone.height).toBe(100);
    expect(storage.items.size).toBe(0);
  });

  it("débranchée (sa zone quitte l'écran), elle ne suit plus la fenêtre", () => {
    const { handle, zone, disconnect } = mount();
    zone.height = 120;
    window.dispatchEvent(new Event("resize"));
    expect(handle.getAttribute("aria-valuenow")).toBe("120");
    disconnect();
    zone.height = 140;
    window.dispatchEvent(new Event("resize"));
    expect(handle.getAttribute("aria-valuenow")).toBe("120");
  });
});
