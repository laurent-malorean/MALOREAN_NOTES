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
import { choiceField, type Editing, numberField } from "./settings-controls";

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
});
