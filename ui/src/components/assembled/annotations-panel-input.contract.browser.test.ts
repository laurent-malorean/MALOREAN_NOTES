import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import {
  A,
  area,
  cards,
  flush,
  harness,
  press,
  textOf,
  type,
} from "../../../test-support/annotations-panel";

afterEach(() => document.body.replaceChildren());

const save = () =>
  document.querySelector<HTMLButtonElement>(".annotation-save") as HTMLButtonElement;
const cancel = () =>
  document.querySelector<HTMLButtonElement>(".annotation-cancel") as HTMLButtonElement;
const changes = (log: readonly string[]) => log.filter((entry) => entry.startsWith("change"));

/** Une réponse à la question « Abandonner ce texte ? » que le test donne quand il veut, avec le signal reçu. */
function laterAnswer() {
  let answer: (discard: boolean) => void = () => undefined;
  let signal: AbortSignal | null = null;
  const discard = (received: AbortSignal) => {
    signal = received;
    return new Promise<boolean>((resolve) => (answer = resolve));
  };
  return { discard, answer: (value: boolean) => answer(value), signal: () => signal };
}

describe("saisie d'une annotation sur plusieurs lignes", () => {
  it("Entrée va à la ligne (rien n'est enregistré ni empêché) ; Cmd+Entrée enregistre tout le texte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("ligne 1");
    expect(press(area() as HTMLElement, "Enter")).toBe(true);
    expect(press(area() as HTMLElement, "Enter", { shiftKey: true })).toBe(true);
    expect(changes(log)).toEqual([]);
    type("ligne 1\n\nligne 3");
    expect(press(area() as HTMLElement, "Enter", { metaKey: true })).toBe(false);
    await flush();
    expect(changes(log)).toEqual([`change ${A.id} ligne 1\n\nligne 3`]);
  });

  it("Cmd+Entrée n'enregistre pas pendant une composition de texte", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("にほん");
    press(area() as HTMLElement, "Enter", { metaKey: true, isComposing: true });
    press(area() as HTMLElement, "Enter", { metaKey: true, keyCode: 229 });
    expect(changes(log)).toEqual([]);
  });

  it("WebKit : Cmd+Entrée arrivé juste après la fin d'une composition n'enregistre pas", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("café");
    const field = area() as HTMLElement;
    field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "é" }));
    press(field, "Enter", { metaKey: true });
    expect(changes(log)).toEqual([]);
  });

  it("la zone grandit avec son texte jusqu'à 8 lignes, puis défile", () => {
    const { panel } = harness();
    panel.show([A]);
    panel.edit(A.id);
    const field = area() as HTMLTextAreaElement;
    type("un");
    const one = field.offsetHeight;
    type("1\n2\n3");
    const three = field.offsetHeight;
    expect(three).toBeGreaterThan(one);
    type(Array.from({ length: 8 }, (_, k) => String(k)).join("\n"));
    const eight = field.offsetHeight;
    type(Array.from({ length: 20 }, (_, k) => String(k)).join("\n"));
    expect(field.offsetHeight).toBe(eight);
    expect(field.scrollHeight).toBeGreaterThan(field.clientHeight);
    expect(getComputedStyle(field).overflowY).toBe("auto");
    const lineHeight = Number.parseFloat(getComputedStyle(field).lineHeight);
    expect(field.clientHeight).toBeGreaterThanOrEqual(8 * lineHeight);
    expect(field.clientHeight).toBeLessThan(9 * lineHeight);
  });

  it("une carte au repos montre les retours à la ligne de son texte", () => {
    const { panel } = harness();
    panel.show([{ ...A, text: "un\n\ntrois" }]);
    const text = cards()[0]?.querySelector(".annotation-text") as HTMLElement;
    expect(text.textContent).toBe("un\n\ntrois");
    expect(getComputedStyle(text).whiteSpace).toBe("pre-wrap");
  });
});

describe("boutons Enregistrer et Annuler", () => {
  it("sous la zone : l'aide « ⌘↩ enregistre », « Annuler » discret, « Enregistrer » principal, atteints par Tab", () => {
    const { panel } = harness();
    panel.show([A]);
    panel.edit(A.id);
    const help = document.querySelector(".annotation-help") as HTMLElement;
    expect(help.textContent).toBe("⌘↩ enregistre");
    expect(cancel().textContent).toBe("Annuler");
    expect(cancel().classList.contains("link")).toBe(true);
    expect(save().textContent).toBe("Enregistrer");
    expect(save().classList.contains("primary")).toBe(true);
    expect([cancel().tabIndex, save().tabIndex]).toEqual([0, 0]);
    const footer = help.parentElement as HTMLElement;
    expect([...footer.children]).toEqual([help, cancel(), save()]);
    expect(area()?.nextElementSibling).toBe(footer);
  });

  it("« Enregistrer » est grisé tant que la zone est vide ou faite d'espaces", () => {
    const { panel } = harness();
    panel.pend({ passage: "mot", from: 0 });
    expect(save().disabled).toBe(true);
    type(" \n ");
    expect(save().disabled).toBe(true);
    type("a");
    expect(save().disabled).toBe(false);
    type("");
    expect(save().disabled).toBe(true);
  });

  it("un clic sur « Enregistrer » enregistre, sans faire perdre le focus à la zone avant", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("Neuf");
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    save().dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    save().click();
    await flush();
    expect(changes(log)).toEqual([`change ${A.id} Neuf`]);
    expect(area()).toBeNull();
  });

  it("pendant l'envoi, « Enregistrer » est grisé ; un refus le rend", async () => {
    let refuse: (value: "codeFence") => void = () => undefined;
    const { panel } = harness(() => new Promise((resolve) => (refuse = resolve)));
    panel.show([A]);
    panel.edit(A.id);
    type("a\n```");
    save().click();
    expect(save().disabled).toBe(true);
    refuse("codeFence");
    await flush();
    expect(save().disabled).toBe(false);
    expect(document.querySelector(".annotation-help")?.textContent).toBe(
      "Une ligne de l'annotation ne peut pas commencer par « ``` » ou « ~~~ »",
    );
  });

  it("« Annuler » sans texte changé annule sans rien demander : carte neuve retirée, ancien texte rendu", () => {
    const { panel, log } = harness();
    panel.pend({ passage: "mot", from: 0 });
    type("  ");
    cancel().click();
    expect(log).toEqual(["abandon", "focusText"]);
    panel.show([A]);
    panel.edit(A.id);
    cancel().click();
    expect(area()).toBeNull();
    expect(log).not.toContain("confirm");
  });
});

describe("Annuler ou Échap après une frappe : « Abandonner ce texte ? »", () => {
  it("annotation neuve : abandonner retire la carte, rien n'est validé", async () => {
    const { panel, log } = harness();
    panel.pend({ passage: "mot", from: 0 });
    type("Brouillon");
    cancel().click();
    expect(log).toEqual(["confirm"]);
    await flush();
    expect(log).toEqual(["confirm", "abandon", "focusText"]);
    expect(area()).toBeNull();
  });

  it("annotation existante, par Échap : abandonner rend son texte d'avant", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("Autre chose");
    press(area() as HTMLElement, "Escape");
    await flush();
    expect(log).toContain("confirm");
    expect(area()).toBeNull();
    expect(textOf(cards()[0] as HTMLElement)).toBe(A.text);
    expect(changes(log)).toEqual([]);
  });

  it("continuer garde la carte, le texte tapé et rend le focus à la zone ; le focus parti vers la question n'enregistre rien", async () => {
    const later = laterAnswer();
    const { panel, log } = harness(undefined, later.discard);
    panel.show([A]);
    panel.edit(A.id);
    type("Gardé");
    press(area() as HTMLElement, "Escape");
    (area() as HTMLTextAreaElement).blur();
    later.answer(false);
    await flush();
    expect(area()?.value).toBe("Gardé");
    expect(document.activeElement).toBe(area());
    expect(changes(log)).toEqual([]);
    press(area() as HTMLElement, "Enter", { metaKey: true });
    expect(changes(log)).toEqual([`change ${A.id} Gardé`]);
  });

  it("une seule question à la fois : Échap pendant qu'elle est posée ne la repose pas", () => {
    const later = laterAnswer();
    const { panel, log } = harness(undefined, later.discard);
    panel.pend({ passage: "mot", from: 0 });
    type("x");
    press(area() as HTMLElement, "Escape");
    cancel().click();
    expect(log.filter((entry) => entry === "confirm")).toHaveLength(1);
  });

  it("la note change pendant la question : elle se ferme (signal interrompu) et sa réponse est ignorée", async () => {
    const later = laterAnswer();
    const { panel, log } = harness(undefined, later.discard);
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    cancel().click();
    panel.show(null);
    expect(later.signal()?.aborted).toBe(true);
    later.answer(true);
    await flush();
    expect(log.filter((entry) => entry === "focusText")).toEqual([]);
  });

  it("l'annotation en attente prend fin pendant la question (colonne fermée, onglet changé) : la question se ferme", async () => {
    const later = laterAnswer();
    const { panel, log } = harness(undefined, later.discard);
    panel.pend({ passage: "mot", from: 0 });
    type("Texte");
    cancel().click();
    panel.pend(null);
    expect(later.signal()?.aborted).toBe(true);
    later.answer(true);
    await flush();
    expect(log).toEqual(["confirm"]);
  });

  it("le panneau quitté (dispose) ferme la question en cours", () => {
    const later = laterAnswer();
    const { panel } = harness(undefined, later.discard);
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    cancel().click();
    panel.dispose();
    expect(later.signal()?.aborted).toBe(true);
  });

  it("l'annotation supprimée ailleurs pendant la question : elle se ferme", () => {
    const later = laterAnswer();
    const { panel } = harness(undefined, later.discard);
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    cancel().click();
    panel.show([]);
    expect(later.signal()?.aborted).toBe(true);
  });
});

describe("le bouton qui masque le panneau", () => {
  it("dans l'en-tête, après le titre : nom, bulle avec le raccourci, et un clic le demande", () => {
    const { panel, log } = harness();
    const hide = panel.element.querySelector<HTMLButtonElement>(
      ".annotations-hide",
    ) as HTMLButtonElement;
    const header = hide.parentElement as HTMLElement;
    expect(header.classList.contains("annotations-header")).toBe(true);
    expect(header.firstElementChild?.classList.contains("annotations-title")).toBe(true);
    expect(hide.getAttribute("aria-label")).toBe("Masquer les annotations");
    expect(hide.title).toBe("Masquer les annotations");
    expect(hide.dataset["shortcut"]).toBe("⇧⌘A");
    expect(hide.tabIndex).toBe(0);
    hide.click();
    expect(log).toEqual(["hide"]);
  });
});
