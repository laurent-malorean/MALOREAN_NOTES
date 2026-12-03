import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import { HELP_DELAY_MS, HELP_MARGIN, connectTooltips, setHelp } from "./tooltip";

let disconnect = (): void => undefined;

beforeEach(() => {
  vi.useFakeTimers();
  disconnect = connectTooltips(document);
});

afterEach(() => {
  disconnect();
  vi.useRealTimers();
  document.body.replaceChildren();
  delete document.documentElement.dataset.appearance;
});

/** Un bouton-icône (sans texte) avec son nom d'aide, posé dans la page à l'endroit demandé. */
function icon(name: string, shortcut: string | null, at = { left: 100, top: 100 }) {
  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText = `position:fixed;left:${at.left}px;top:${at.top}px;width:30px;height:30px`;
  // WebKit ne tabule pas sur un bouton sans tabindex (réglage de Safari « Tabulation pour les éléments »).
  button.tabIndex = 0;
  setHelp(button, name, shortcut);
  document.body.append(button);
  return button;
}

const bubble = () => document.querySelector<HTMLElement>("[role=tooltip]");
const hover = (element: Element) =>
  element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
const leave = (element: Element, to: Element | null = null) =>
  element.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: to }));
const wait = (ms: number) => vi.advanceTimersByTime(ms);
const shown = (element: Element) => {
  hover(element);
  wait(HELP_DELAY_MS);
};

describe("le nom d'aide d'un contrôle", () => {
  it("pose le nom dans title et le raccourci dans data-shortcut, et retire le raccourci quand il n'y en a plus", () => {
    const button = icon("Gras", "⌘B");
    expect(button.title).toBe("Gras");
    expect(button.dataset.shortcut).toBe("⌘B");
    setHelp(button, "Gras", null);
    expect(button.hasAttribute("data-shortcut")).toBe(false);
    setHelp(button, "Italique", "⌘I");
    expect(button.dataset.shortcut).toBe("⌘I");
    setHelp(button, "Italique", "");
    expect(button.hasAttribute("data-shortcut")).toBe(false);
  });
});

describe("la bulle au survol", () => {
  it("vient après le délai, avec le nom à gauche et le raccourci à droite", () => {
    const button = icon("Gras", "⌘B");
    hover(button);
    wait(HELP_DELAY_MS - 1);
    expect(bubble()).toBeNull();
    wait(1);
    const tip = bubble() as HTMLElement;
    expect(HELP_DELAY_MS).toBe(400);
    expect(tip.id).toBe("help-tooltip");
    expect(tip.querySelector(".help-tooltip-name")?.textContent).toBe("Gras");
    const keys = tip.querySelector("kbd.help-tooltip-shortcut") as HTMLElement;
    expect(keys.textContent).toBe("⌘B");
    const name = tip.querySelector(".help-tooltip-name") as HTMLElement;
    expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(
      keys.getBoundingClientRect().left,
    );
  });

  it("sans raccourci, elle ne dit que le nom", () => {
    shown(icon("Nouvelle conversation", null));
    expect((bubble() as HTMLElement).querySelector("kbd")).toBeNull();
    expect((bubble() as HTMLElement).textContent).toBe("Nouvelle conversation");
  });

  it("ne vient pas si le pointeur est parti avant le délai", () => {
    const button = icon("Gras", "⌘B");
    hover(button);
    wait(HELP_DELAY_MS - 1);
    leave(button);
    wait(HELP_DELAY_MS);
    expect(bubble()).toBeNull();
  });

  it("ne reçoit aucun clic, ne prend pas le focus et laisse la sélection où elle est", () => {
    const field = document.createElement("textarea");
    field.value = "bonjour";
    document.body.append(field);
    field.focus();
    field.setSelectionRange(2, 5);
    shown(icon("Gras", "⌘B"));
    const tip = bubble() as HTMLElement;
    expect(getComputedStyle(tip).pointerEvents).toBe("none");
    expect(tip.getAttribute("role")).toBe("tooltip");
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([2, 5]);
  });

  it("n'en montre qu'une : celle du dernier contrôle survolé", () => {
    const first = icon("Gras", "⌘B");
    const second = icon("Italique", "⌘I", { left: 200, top: 100 });
    shown(first);
    leave(first, second);
    shown(second);
    expect(document.querySelectorAll("[role=tooltip]")).toHaveLength(1);
    expect((bubble() as HTMLElement).textContent).toBe("Italique⌘I");
  });

  it("reste quand le pointeur passe d'un élément du bouton à un autre, sans recommencer", () => {
    const button = icon("Gras", "⌘B");
    const inner = document.createElement("span");
    button.append(inner);
    shown(button);
    hover(inner);
    leave(button, inner);
    leave(inner, button);
    wait(HELP_DELAY_MS * 2);
    expect(document.querySelectorAll("[role=tooltip]")).toHaveLength(1);
    expect(bubble()).not.toBeNull();
    leave(inner, document.body);
    expect(bubble()).toBeNull();
  });

  it("vient aussi pour un élément à l'intérieur d'un contrôle qui a un nom d'aide", () => {
    const button = icon("Gras", "⌘B");
    const inner = document.createElement("span");
    button.append(inner);
    shown(inner);
    expect(bubble()).not.toBeNull();
  });

  it("n'existe pas pour un contrôle sans nom d'aide, ni pour un nom vide", () => {
    const plain = document.createElement("button");
    const empty = document.createElement("button");
    empty.setAttribute("title", "");
    document.body.append(plain, empty);
    shown(plain);
    shown(empty);
    expect(bubble()).toBeNull();
  });

  it("ne bouge pas quand on lui redonne le même nom et le même raccourci (le micro le fait à chaque niveau sonore)", () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    setHelp(button, "Gras", "⌘B");
    expect(bubble()).not.toBeNull();
    expect(button.hasAttribute("title")).toBe(false);
    setHelp(button, "Gras", "⌘I");
    expect(bubble()).toBeNull();
    shown(button);
    setHelp(button, "Gras", null);
    expect(bubble()).toBeNull();
    expect(button.hasAttribute("data-shortcut")).toBe(false);
    shown(button);
    expect(bubble()).not.toBeNull();
    setHelp(button, "Gras", undefined);
    expect(bubble()).not.toBeNull();
  });

  it("n'est pas reprise par un changement de nom pendant l'affichage : elle s'en va", () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    setHelp(button, "Gras en gras", "⌘B");
    expect(bubble()).toBeNull();
    expect(button.title).toBe("Gras en gras");
  });
});

describe("le title natif et le nom accessible", () => {
  it("retire le title pendant la bulle, le rend à la sortie, et n'a jamais perdu le nom accessible", () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    expect(button.hasAttribute("title")).toBe(false);
    expect(button.getAttribute("aria-label")).toBe("Gras");
    expect(button.getAttribute("aria-describedby")).toBe("help-tooltip");
    leave(button);
    expect(button.title).toBe("Gras");
    expect(button.hasAttribute("aria-describedby")).toBe(false);
    expect(bubble()).toBeNull();
  });

  it("garde l'aria-label qu'il y a, et ne donne pas d'aria-label à un contrôle qui a du texte", () => {
    const named = icon("Gras", "⌘B");
    named.setAttribute("aria-label", "Mettre en gras");
    const text = document.createElement("button");
    text.textContent = "Réglages";
    text.title = "Ouvrir les réglages";
    document.body.append(text);
    shown(named);
    expect(named.getAttribute("aria-label")).toBe("Mettre en gras");
    leave(named);
    shown(text);
    expect(text.hasAttribute("aria-label")).toBe(false);
  });

  it("ne remplace pas l'étiquette d'un champ, et nomme un champ qui n'en a pas", () => {
    const labelled = document.createElement("input");
    labelled.id = "labelled";
    labelled.title = "Aide du champ";
    const label = document.createElement("label");
    label.htmlFor = "labelled";
    label.textContent = "Nom";
    const bare = document.createElement("input");
    bare.title = "Sans étiquette";
    document.body.append(label, labelled, bare);
    shown(labelled);
    expect(labelled.hasAttribute("aria-label")).toBe(false);
    leave(labelled);
    shown(bare);
    expect(bare.getAttribute("aria-label")).toBe("Sans étiquette");
  });

  it("rend à aria-describedby sa valeur d'avant", () => {
    const button = icon("Gras", "⌘B");
    button.setAttribute("aria-describedby", "aide");
    shown(button);
    expect(button.getAttribute("aria-describedby")).toBe("help-tooltip");
    leave(button);
    expect(button.getAttribute("aria-describedby")).toBe("aide");
  });
});

describe("la place de la bulle", () => {
  const view = () => document.documentElement;
  const box = (element: Element) => element.getBoundingClientRect();

  it("se pose sous le contrôle, centrée, la flèche vers lui", () => {
    const button = icon("Gras", "⌘B", { left: 300, top: 100 });
    shown(button);
    const tip = bubble() as HTMLElement;
    expect(tip.dataset.placement).toBe("below");
    expect(box(tip).top).toBeCloseTo(box(button).bottom + HELP_MARGIN, 0);
    const centre = box(tip).left + box(tip).width / 2;
    expect(centre).toBeCloseTo(box(button).left + box(button).width / 2, 0);
  });

  it("passe au-dessus du contrôle quand il n'y a pas la place dessous", () => {
    const button = icon("Gras", "⌘B", { left: 300, top: view().clientHeight - 40 });
    shown(button);
    const tip = bubble() as HTMLElement;
    expect(tip.dataset.placement).toBe("above");
    expect(box(tip).bottom).toBeCloseTo(box(button).top - HELP_MARGIN, 0);
  });

  it("reste sous le contrôle quand il n'y a de place ni dessus ni dessous", () => {
    const button = icon("Gras", "⌘B", { left: 300, top: 0 });
    shown(button);
    expect((bubble() as HTMLElement).dataset.placement).toBe("below");
  });

  it("ne sort jamais de la fenêtre, à gauche comme à droite, et la flèche reste en face du contrôle", () => {
    const left = icon("Mode machine à écrire", "⇧⌘T", { left: 0, top: 100 });
    shown(left);
    let tip = bubble() as HTMLElement;
    expect(box(tip).left).toBe(HELP_MARGIN);
    const arrowLeft = parseFloat(tip.style.getPropertyValue("--help-tooltip-arrow"));
    expect(arrowLeft).toBeGreaterThanOrEqual(14);
    expect(box(tip).left + arrowLeft).toBeGreaterThanOrEqual(box(left).left);
    leave(left);
    const right = icon("Mode machine à écrire", "⇧⌘T", {
      left: view().clientWidth - 30,
      top: 100,
    });
    shown(right);
    tip = bubble() as HTMLElement;
    expect(box(tip).right).toBeCloseTo(view().clientWidth - HELP_MARGIN, 0);
    const arrowRight = parseFloat(tip.style.getPropertyValue("--help-tooltip-arrow"));
    expect(box(tip).left + arrowRight).toBeLessThanOrEqual(box(right).right);
    expect(arrowRight).toBeLessThanOrEqual(box(tip).width - 14);
  });

  it("se pose dans le dialogue modal qui contient le contrôle, pour passer au-dessus de lui", () => {
    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    const button = document.createElement("button");
    setHelp(button, "Fermer", null);
    dialog.append(button);
    dialog.showModal();
    shown(button);
    expect((bubble() as HTMLElement).parentElement).toBe(dialog);
    leave(button);
    dialog.close();
  });
});

describe("la bulle disparaît", () => {
  const cases: readonly [string, () => void][] = [
    [
      "au clic",
      () => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
    ],
    [
      "à la frappe",
      () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true })),
    ],
    [
      "à Échap",
      () =>
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    ],
    ["au défilement", () => document.dispatchEvent(new Event("scroll"))],
    ["à la molette", () => document.body.dispatchEvent(new WheelEvent("wheel", { bubbles: true }))],
    [
      "quand le contrôle perd le focus",
      () => document.body.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    ],
  ];
  for (const [when, act] of cases)
    it(when, () => {
      const button = icon("Gras", "⌘B");
      shown(button);
      expect(bubble()).not.toBeNull();
      act();
      expect(bubble()).toBeNull();
      expect(button.title).toBe("Gras");
    });

  it("quand le contrôle est retiré de la page", async () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    button.remove();
    await vi.waitFor(() => expect(bubble()).toBeNull());
  });

  it("quand le contrôle est caché", async () => {
    const holder = document.createElement("div");
    const button = document.createElement("button");
    setHelp(button, "Gras", "⌘B");
    holder.append(button);
    document.body.append(holder);
    shown(button);
    holder.hidden = true;
    await vi.waitFor(() => expect(bubble()).toBeNull());
  });

  it("et le title du contrôle retiré n'est pas rendu à un contrôle qui a reçu un autre nom entre-temps", () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    button.setAttribute("title", "Autre nom");
    leave(button);
    expect(button.title).toBe("Autre nom");
  });
});

describe("au clavier", () => {
  // La frappe et le clic passent par le vrai navigateur : le temps est réel.
  beforeEach(() => {
    vi.useRealTimers();
  });

  it("la bulle vient tout de suite au focus clavier d'un contrôle, sans délai", async () => {
    const before = document.createElement("button");
    before.textContent = "avant";
    before.tabIndex = 0;
    document.body.append(before);
    const button = icon("Gras", "⌘B");
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button);
    expect((bubble() as HTMLElement).textContent).toBe("Gras⌘B");
  });

  it("disparaît à Échap, et le contrôle garde son focus", async () => {
    const button = icon("Gras", "⌘B");
    await userEvent.tab();
    expect(bubble()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(bubble()).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("passe d'un contrôle au suivant à la tabulation", async () => {
    icon("Gras", "⌘B");
    icon("Italique", "⌘I", { left: 200, top: 100 });
    await userEvent.tab();
    await userEvent.tab();
    expect(document.querySelectorAll("[role=tooltip]")).toHaveLength(1);
    expect((bubble() as HTMLElement).textContent).toBe("Italique⌘I");
  });

  it("ne vient pas quand le focus vient d'un clic de souris", async () => {
    const button = icon("Gras", "⌘B");
    await userEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, HELP_DELAY_MS + 100));
    expect(bubble()).toBeNull();
  });
});

describe("les thèmes", () => {
  const colors = (appearance: "light" | "dark") => {
    document.documentElement.dataset.appearance = appearance;
    const button = icon("Gras", "⌘B");
    shown(button);
    const style = getComputedStyle(bubble() as HTMLElement);
    const shortcut = getComputedStyle(
      (bubble() as HTMLElement).querySelector("kbd") as HTMLElement,
    );
    const result = { background: style.backgroundColor, text: style.color, keys: shortcut.color };
    leave(button);
    return result;
  };
  // `rgb(31, 31, 31)` ou, pour un mélange de couleurs, `color(srgb 0.12 0.12 0.12)` (canaux de 0 à 1).
  const channels = (color: string) => {
    const scale = color.startsWith("color(") ? 255 : 1;
    return (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => Number(value) * scale);
  };
  const luminance = (color: string) => {
    const [r = 0, g = 0, b = 0] = channels(color);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it("est foncée avec un texte clair en thème clair, et claire avec un texte foncé en thème sombre", () => {
    const light = colors("light");
    expect(luminance(light.background)).toBeLessThan(luminance(light.text));
    const dark = colors("dark");
    expect(luminance(dark.background)).toBeGreaterThan(luminance(dark.text));
  });

  it("garde le raccourci lisible, plus discret que le nom, dans les deux thèmes", () => {
    for (const appearance of ["light", "dark"] as const) {
      const { background, text, keys } = colors(appearance);
      const gap = (a: string, b: string) => Math.abs(luminance(a) - luminance(b));
      expect(gap(keys, background)).toBeGreaterThan(60);
      expect(gap(keys, background)).toBeLessThan(gap(text, background));
    }
  });
});

describe("débrancher", () => {
  it("retire la bulle et ne réagit plus", () => {
    const button = icon("Gras", "⌘B");
    shown(button);
    disconnect();
    expect(bubble()).toBeNull();
    expect(button.title).toBe("Gras");
    shown(button);
    expect(bubble()).toBeNull();
    disconnect = connectTooltips(document);
  });
});
