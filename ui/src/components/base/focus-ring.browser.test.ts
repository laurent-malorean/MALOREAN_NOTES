// Anneau de focus clavier commun (fiche 0164, cas tranchés, seconde série) : un seul anneau pour tous les composants, à
// la couleur d'accent du thème, montré seulement quand on arrive au clavier (`:focus-visible`), lisible sur les deux
// thèmes ; il remplace l'anneau par défaut de WebKit. Règle dans `ui/src/style.css`, variables `--focus-ring-*`.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../style.css";
import "../../theme.css";
import { textButton } from "./button";
import { checkbox, radioButton, slider } from "./choice-input";
import { reachable } from "./reachable";
import { contrast, themed } from "../../../test-support/colors";

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.appearance;
});

function link(): HTMLAnchorElement {
  const a = reachable(document.createElement("a"));
  a.href = "#ancre";
  a.textContent = "Malorean.net";
  return a;
}
function textField(): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  return input;
}

const CONTROLS: readonly [string, () => HTMLElement][] = [
  ["bouton d'outil", () => textButton("Reconstruire", { look: "tool" })],
  ["bouton principal", () => textButton("Enregistrer", { look: "primary" })],
  ["bouton danger", () => textButton("Supprimer", { look: "danger" })],
  ["bouton lien", () => textButton("Fermer", { look: "link" })],
  ["lien", link],
  ["case à cocher", () => checkbox({ label: "Activer" })],
  ["bouton radio", () => radioButton({ name: "choix", label: "Un" })],
  ["curseur à crans", () => slider({ max: 4, value: 1 })],
  ["champ de texte", textField],
];

/** Atteint au clavier : Tab depuis un premier bouton. */
async function reachByTab(control: HTMLElement): Promise<void> {
  const before = textButton("Avant");
  document.body.replaceChildren(before, control);
  before.focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(control);
}

for (const appearance of ["light", "dark"] as const) {
  describe(`anneau de focus clavier (thème ${appearance})`, () => {
    const setTheme = () => {
      if (appearance === "dark") document.documentElement.dataset.appearance = "dark";
    };

    for (const [name, make] of CONTROLS) {
      it(`${name} atteint par Tab : l'anneau commun, à la couleur d'accent du thème`, async () => {
        setTheme();
        const control = make();
        await reachByTab(control);
        const style = getComputedStyle(control);
        expect(style.outlineStyle).toBe("solid");
        expect(style.outlineColor).toBe(themed("accent"));
        expect(style.outlineColor).toBe(themed("focus-ring-color"));
        expect(style.outlineWidth).toBe("2px");
        expect(style.outlineOffset).toBe("2px");
      });
    }

    it("l'accent se lit sur les fonds du thème (contraste d'au moins 3, règle du WCAG pour un contour)", () => {
      setTheme();
      for (const background of ["bg", "side-panel", "selected"])
        expect(
          contrast(themed("focus-ring-color"), themed(background)),
          background,
        ).toBeGreaterThanOrEqual(3);
    });
  });
}

describe("anneau de focus à la souris", () => {
  it("un bouton cliqué ne montre pas l'anneau : il n'est montré qu'au clavier", async () => {
    const button = textButton("Reconstruire", { look: "tool" });
    document.body.append(button);
    await userEvent.click(button);
    button.focus();
    expect(getComputedStyle(button).outlineStyle).toBe("none");
  });
});
