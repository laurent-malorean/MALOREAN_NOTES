// Contrat de la fenêtre d'action (design system § 5.3, fiche 0084 ; spécification `doc/specs/in-out.md` § 9.2) : un
// panneau nommé par son titre, au-dessus de la page ; le focus va au champ demandé ; Échap, la croix ou un clic sur le
// fond ferment sans rien faire et rendent le focus à l'élément d'origine ; ⌘ Entrée lance l'action ; chaque bouton est
// atteint par Tab, et la croix a son nom et sa bulle d'aide.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  expectNamedButton,
  expectOnTop,
  origin,
  outOfTabOrder,
  spokenName,
  tabbable,
} from "../../../test-support/contract";
import { textButton } from "../base/button";
import { openActionWindow } from "./action-window";

beforeAll(() => page.viewport(1100, 700));

function open() {
  const button = origin();
  const done: string[] = [];
  const field = document.createElement("input");
  field.setAttribute("aria-label", "Titre");
  const cancel = textButton("Annuler");
  const save = textButton("Ajouter", { look: "primary" });
  const remove = textButton("Supprimer", { look: "danger" });
  const window = openActionWindow({
    title: "Ajouter un IN",
    body: [field],
    footStart: [remove],
    footEnd: [cancel, save],
    focus: field,
    submit: () => done.push("submit"),
    closed: () => done.push("closed"),
  });
  return { button, window, field, done };
}

const backdrop = () =>
  document.querySelector<HTMLElement>(".action-window-backdrop") as HTMLElement;
const cross = () =>
  document.querySelector<HTMLButtonElement>(".action-window-close") as HTMLButtonElement;

afterEach(() => document.body.replaceChildren());

describe("contrat de la fenêtre d'action", () => {
  it("s'ouvre au-dessus de la page, nommée par son titre, le focus au champ demandé", () => {
    const { window, field } = open();
    expect(window.panel.getAttribute("role")).toBe("dialog");
    const title = document.getElementById(window.panel.getAttribute("aria-labelledby") ?? "");
    expect(title?.textContent).toBe("Ajouter un IN");
    expect(document.activeElement).toBe(field);
    expectOnTop(window.panel);
    expect(window.panel.getBoundingClientRect().width).toBe(600);
    expect(window.panel.getBoundingClientRect().right).toBe(1100);
  });

  it("Échap ferme sans rien lancer et rend le focus à l'élément d'origine", async () => {
    const { button, window, done } = open();
    await userEvent.keyboard("{Escape}");
    expect(window.isOpen()).toBe(false);
    expect(document.querySelector(".action-window")).toBeNull();
    expect(done).toEqual(["closed"]);
    expect(document.activeElement).toBe(button);
  });

  it("la croix et le fond ferment sans rien lancer", () => {
    const first = open();
    cross().click();
    expect(first.done).toEqual(["closed"]);
    expect(document.activeElement).toBe(first.button);
    const second = open();
    backdrop().click();
    expect(second.done).toEqual(["closed"]);
    second.window.close();
    expect(second.done).toEqual(["closed"]);
  });

  it("⌘ Entrée lance l'action, Entrée seule ne la lance pas", async () => {
    const { done } = open();
    await userEvent.keyboard("{Enter}");
    expect(done).toEqual([]);
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
    expect(done).toEqual(["submit"]);
  });

  it("⌘ Entrée pendant la composition d'un caractère ne lance pas l'action, ni juste après sa fin", () => {
    const { done, field } = open();
    const cmdEnter = (extra: KeyboardEventInit = {}) =>
      field.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", metaKey: true, bubbles: true, ...extra }),
      );
    cmdEnter({ isComposing: true });
    field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "é" }));
    cmdEnter();
    expect(done).toEqual([]);
    field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
    cmdEnter();
    expect(done).toEqual(["submit"]);
  });

  it("chaque bouton est atteint par Tab, dans l'ordre : croix, contenu, pied ; la croix est nommée", () => {
    const { window } = open();
    expect(outOfTabOrder(window.panel)).toEqual([]);
    expect(tabbable(window.panel).map(spokenName)).toEqual([
      "Fermer",
      "Titre",
      "Supprimer",
      "Annuler",
      "Ajouter",
    ]);
    expectNamedButton(cross());
  });

  it("un pied sans geste à part garde l'action à droite", () => {
    origin();
    const save = textButton("Enregistrer");
    const window = openActionWindow({ title: "Modifier", body: [], footEnd: [save] });
    expect(document.activeElement).toBe(window.panel);
    expect(save.getBoundingClientRect().right).toBeGreaterThan(1000);
  });
});

describe("contrat de la fenêtre d'action : le détail du titre", () => {
  it("un détail s'écrit en petit après le titre, sans changer le nom de la fenêtre ; absent, rien", () => {
    origin();
    const window = openActionWindow({
      title: "Texte",
      detail: "aujourd'hui, 08:15",
      body: [],
      footEnd: [],
    });
    const detail = window.panel.querySelector(".action-window-detail");
    expect(detail?.textContent).toBe("aujourd'hui, 08:15");
    expect(detail?.previousElementSibling?.textContent).toBe("Texte");
    expect(
      spokenName(
        document.getElementById(window.panel.getAttribute("aria-labelledby") ?? "") as Element,
      ),
    ).toBe("Texte");
    window.close();
    const plain = open();
    expect(plain.window.panel.querySelector(".action-window-detail")).toBeNull();
  });
});
