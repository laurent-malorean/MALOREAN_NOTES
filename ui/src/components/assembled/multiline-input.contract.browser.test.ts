// Contrat de la zone de saisie multiligne (fiche 0164, `doc/developpement/design-system.md` § 4.2) : Entrée va à la
// ligne, ⌘Entrée envoie, jamais pendant une composition (accent par touche morte, méthode de saisie) ni sur la touche
// qui la termine dans WebKit ; pas de second envoi pendant le premier ; Échap annule ; la zone grandit avec son texte ;
// grisée, rien ne part.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { origin, tabbable } from "../../../test-support/contract";
import { multilineInput } from "./multiline-input";

function key(field: HTMLElement, init: KeyboardEventInit & { keyCode?: number }): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  if (init.keyCode !== undefined) Object.defineProperty(event, "keyCode", { value: init.keyCode });
  field.dispatchEvent(event);
  return event;
}
const send = (field: HTMLElement, extra: KeyboardEventInit & { keyCode?: number } = {}) =>
  key(field, { key: "Enter", metaKey: true, ...extra });
const composition = (field: HTMLElement, type: "compositionstart" | "compositionend") =>
  field.dispatchEvent(new CompositionEvent(type, { bubbles: true, data: "é" }));

function mount(options: { pending?: Promise<unknown>; disabled?: boolean } = {}) {
  const log: string[] = [];
  const input = multilineInput({
    label: "Écrire",
    placeholder: "Écrivez ici",
    value: "",
    className: "essai-saisie",
    submit: () => {
      log.push(`envoi ${input.field.value}`);
      return options.pending;
    },
    cancel: () => log.push("annuler"),
    input: () => log.push("frappe"),
  });
  if (options.disabled === true) input.field.disabled = true;
  document.body.append(input.field);
  return { input, field: input.field, log };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de la zone de saisie multiligne", () => {
  it("nommée, avec son invite, atteinte par Tab ; Entrée va à la ligne", async () => {
    origin();
    const { field, log } = mount();
    expect(field.getAttribute("aria-label")).toBe("Écrire");
    expect(field.placeholder).toBe("Écrivez ici");
    expect(field.classList.contains("multiline-input")).toBe(true);
    expect(field.classList.contains("essai-saisie")).toBe(true);
    expect(tabbable(document.body).at(-1)).toBe(field);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard("a{Enter}b");
    expect(field.value).toBe("a\nb");
    expect(log.filter((one) => one.startsWith("envoi"))).toEqual([]);
  });

  it("⌘Entrée envoie ; Échap annule", () => {
    const { field, log } = mount();
    field.value = "Bonjour";
    expect(send(field).defaultPrevented).toBe(true);
    const escape = key(field, { key: "Escape" });
    expect(escape.defaultPrevented).toBe(true);
    expect(log).toEqual(["envoi Bonjour", "annuler"]);
  });

  it("⌘Entrée pendant une composition n'envoie rien (isComposing, keyCode 229, entre début et fin)", () => {
    const { field, log } = mount();
    field.value = "cafe";
    expect(send(field, { isComposing: true }).defaultPrevented).toBe(false);
    send(field, { keyCode: 229 });
    composition(field, "compositionstart");
    send(field);
    expect(log).toEqual([]);
  });

  it("WebKit : la touche qui suit tout juste la fin de la composition n'envoie pas ; la suivante, oui", () => {
    const { field, log } = mount();
    field.value = "café";
    composition(field, "compositionstart");
    composition(field, "compositionend");
    send(field);
    expect(log).toEqual([]);
    field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
    send(field);
    expect(log).toEqual(["envoi café"]);
  });

  it("un seul envoi à la fois : un second ⌘Entrée pendant l'envoi ne part pas", async () => {
    let done = () => {};
    const pending = new Promise<void>((resolve) => (done = resolve));
    const { field, log, input } = mount({ pending });
    field.value = "Une fois";
    send(field);
    input.send();
    expect(log).toEqual(["envoi Une fois"]);
    expect(input.sending()).toBe(true);
    done();
    await pending;
    await Promise.resolve();
    expect(input.sending()).toBe(false);
    send(field);
    expect(log).toEqual(["envoi Une fois", "envoi Une fois"]);
  });

  it("un envoi refusé (promesse rejetée) libère la zone pour le suivant", async () => {
    const pending = Promise.reject(new Error("refus"));
    pending.catch(() => {});
    const { field, log, input } = mount({ pending });
    send(field);
    await pending.catch(() => {});
    await Promise.resolve();
    expect(input.sending()).toBe(false);
    send(field);
    expect(log).toHaveLength(2);
  });

  it("grisée : rien ne part, hors de l'ordre de Tab", () => {
    const { field, log, input } = mount({ disabled: true });
    send(field);
    input.send();
    expect(log).toEqual([]);
    expect(tabbable(document.body)).not.toContain(field);
  });

  it("grandit avec son texte et rend la main à chaque frappe", async () => {
    const { field, log, input } = mount();
    field.style.width = "200px";
    input.fit();
    const one = field.getBoundingClientRect().height;
    field.focus();
    await userEvent.keyboard("a{Enter}b{Enter}c{Enter}d");
    expect(field.getBoundingClientRect().height).toBeGreaterThan(one);
    expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight + 1);
    expect(log.filter((one) => one === "frappe").length).toBeGreaterThan(0);
  });

  it("le focus clavier se voit (anneau commun)", async () => {
    origin();
    const { field } = mount();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(field);
    expect(getComputedStyle(field).outlineStyle).toBe("solid");
  });
});
