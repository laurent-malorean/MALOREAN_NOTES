// Contrat des contrôles des réglages (fiches 0130 et 0164) : chaque contrôle s'atteint au clavier, porte le nom de son
// réglage et son aide pour les lecteurs d'écran, et s'applique au clavier comme à la souris.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  type ChoiceField,
  DEFAULT_SETTINGS,
  type NumberField,
  SETTING_FIELDS,
  type Settings,
} from "../../state/settings";
import { origin, tabbable } from "../../../test-support/contract";
import {
  checkboxRow,
  choiceField,
  type Editing,
  numberField,
  numberRow,
} from "./settings-controls";

const field = (key: string) => SETTING_FIELDS.find((f) => f.key === key);

function mount(build: (editing: Editing) => HTMLElement) {
  let settings: Settings = DEFAULT_SETTINGS;
  const applied: Settings[] = [];
  const row = build({
    current: () => settings,
    apply: (next) => {
      settings = next;
      applied.push(next);
    },
  });
  document.body.append(row);
  return { row, applied };
}

/** Le nom lu d'un contrôle : le texte de son `label for`, ou celui qui le nomme par `aria-labelledby`. */
function nameOf(control: HTMLElement): string {
  const by = control.getAttribute("aria-labelledby");
  if (by !== null) return document.getElementById(by)?.textContent ?? "";
  return document.querySelector(`label[for="${control.id}"]`)?.textContent ?? "";
}
const helpOf = (control: HTMLElement) =>
  document.getElementById(control.getAttribute("aria-describedby")?.split(" ")[0] ?? "")
    ?.textContent;

afterEach(() => document.body.replaceChildren());

describe("contrat des contrôles des réglages", () => {
  it("champ de nombre : atteint par Tab, nommé, avec son aide ; une saisie refusée le dit", async () => {
    origin();
    const number = field("charactersPerPage") as NumberField;
    const { row, applied } = mount((editing) => numberField(number, editing));
    const input = row.querySelector("input") as HTMLInputElement;
    expect(tabbable(row)).toEqual([input]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(input);
    expect(nameOf(input)).toBe(number.label);
    expect(helpOf(input)).toBe(number.help);
    await userEvent.keyboard("{Backspace>5/}abc");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toContain("setting-charactersPerPage-error");
    expect(applied).toEqual([]);
  });

  it("boutons segmentés : un groupe nommé, une seule entrée de Tab, les flèches choisissent", async () => {
    origin();
    const segmented = field("appearance") as ChoiceField;
    const { row, applied } = mount((editing) => choiceField(segmented, editing));
    const group = row.querySelector<HTMLElement>("[role=radiogroup]") as HTMLElement;
    expect(nameOf(group)).toBe(segmented.label);
    expect(helpOf(group)).toBe(segmented.help);
    await userEvent.keyboard("{Tab}");
    expect((document.activeElement as HTMLInputElement).value).toBe("dark");
    await userEvent.keyboard("{ArrowRight}");
    expect(applied.map((s) => s.appearance)).toEqual(["system"]);
    expect(tabbable(group).map((radio) => (radio as HTMLInputElement).value)).toEqual(["system"]);
  });

  it("curseur à crans : atteint par Tab, nommé, il dit le nom du cran et change aux flèches", async () => {
    origin();
    const slider = field("textSize") as ChoiceField;
    const { row, applied } = mount((editing) => choiceField(slider, editing));
    const range = row.querySelector<HTMLInputElement>("input[type=range]") as HTMLInputElement;
    expect(nameOf(range)).toBe(slider.label);
    expect(range.getAttribute("aria-valuetext")).toBe(slider.choices[1]?.label);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(range);
    await userEvent.keyboard("{ArrowRight}");
    expect(applied.map((s) => s.textSize)).toEqual(["large"]);
    expect(range.getAttribute("aria-valuetext")).toBe(slider.choices[2]?.label);
  });

  it("liste déroulante : atteinte par Tab, nommée, avec son aide", async () => {
    origin();
    const list = field("claudeChangesAfterWeb") as ChoiceField;
    const { row } = mount((editing) => choiceField(list, editing));
    const select = row.querySelector("select") as HTMLSelectElement;
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(select);
    expect(nameOf(select)).toBe(list.label);
    expect(helpOf(select)).toBe(list.help);
  });

  it("case à cocher : atteinte par Tab, nommée, avec son aide ; un refus la remet comme avant", async () => {
    origin();
    const asked: boolean[] = [];
    const row = checkboxRow({
      ...{ id: "setting-essai", name: "essai", label: "Activer", help: "Une aide", checked: false },
      change: (checked) => (asked.push(checked), false),
    });
    document.body.append(row.element);
    expect(tabbable(row.element)).toEqual([row.box]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(row.box);
    expect(nameOf(row.box)).toBe("Activer");
    expect(helpOf(row.box)).toBe("Une aide");
    await userEvent.keyboard(" ");
    expect(asked).toEqual([true]);
    expect(row.box.checked).toBe(false);
  });

  it("case à cocher : seule la réponse au dernier geste touche la case, la valeur gardée reste la dernière acceptée", async () => {
    const answers: ((kept: boolean) => void)[] = [];
    const row = checkboxRow({
      ...{ id: "setting-essai", name: "essai", label: "Activer", checked: false },
      change: () => new Promise<boolean>((resolve) => answers.push(resolve)),
    });
    document.body.append(row.element);
    row.box.click();
    row.box.click();
    expect(row.box.checked).toBe(false);
    answers[0]?.(true);
    await Promise.resolve();
    expect(row.box.checked).toBe(false);
    answers[1]?.(false);
    await Promise.resolve();
    expect(row.box.checked).toBe(true);
    row.show(false);
    expect(row.box.checked).toBe(false);
  });

  it("case à cocher en tête : la case puis son nom, l'aide dessous ; à droite par défaut", () => {
    const change = () => true;
    const leading = checkboxRow({
      id: "a",
      name: "a",
      label: "A",
      checked: true,
      layout: "leading",
      change,
    });
    expect([...leading.element.children].map((e) => e.tagName)).toEqual(["INPUT", "LABEL"]);
    expect(leading.element.className).toBe("setting setting-leading");
    const right = checkboxRow({
      id: "b",
      name: "b",
      label: "B",
      help: "H",
      checked: true,
      className: "x",
      change,
    });
    expect([...right.element.children].map((e) => e.tagName)).toEqual(["LABEL", "INPUT", "P"]);
    expect(right.element.className).toBe("setting setting-row x");
    expect(right.box.checked).toBe(true);
  });

  it("champ de nombre gardé par Rust : un refus arrivé plus tard le dit, le quitter le remet à la valeur gardée", async () => {
    let answer: (kept: boolean) => void = () => undefined;
    const input = () => document.querySelector("input") as HTMLInputElement;
    document.body.append(
      numberRow({
        ...{ id: "setting-poids", name: "poids", label: "Poids", help: "Aide", error: "Refusé" },
        value: () => 3,
        change: () => new Promise<boolean>((resolve) => (answer = resolve)),
      }),
    );
    expect(input().value).toBe("3");
    input().value = "500";
    input().dispatchEvent(new Event("input"));
    expect(input().getAttribute("aria-invalid")).toBe("false");
    answer(false);
    await Promise.resolve();
    expect(input().getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById("setting-poids-error")?.hidden).toBe(false);
    input().dispatchEvent(new Event("change"));
    expect(input().value).toBe("3");
    expect(input().getAttribute("aria-invalid")).toBe("false");
  });
});
