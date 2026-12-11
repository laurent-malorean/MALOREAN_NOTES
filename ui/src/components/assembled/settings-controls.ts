// Les contrôles de l'écran de réglages : chaque réglage sur sa ligne (nom et aide à gauche, contrôle à droite),
// avec le contrôle qui lui va : champ de nombre, liste déroulante, boutons segmentés, curseur à crans ou case à cocher.
// Un réglage gardé par Rust (Inbox, IN/OUT) passe par `checkboxRow` et `numberRow`, qui reviennent en arrière sur un
// refus ; les réglages de l'écran (`state/settings`) par `numberField` et `choiceField`.
import { t } from "../../i18n";
import { numberText } from "../../i18n/dates";
import {
  type ChoiceField,
  type NumberField,
  type Settings,
  settingChanged,
} from "../../state/settings";
import { checkbox, slider } from "../base/choice-input";
import { h } from "../base/element";
import { segmented } from "./segmented";
import "./settings-controls.css";

/** Ce dont chaque champ a besoin : les réglages en cours, et de quoi en appliquer de nouveaux. */
export interface Editing {
  readonly current: () => Settings;
  readonly apply: (next: Settings) => void;
}

/** Un champ que son nom désigne (`label for`) : celui qui prend le focus et porte la valeur. */
type Input = HTMLInputElement | HTMLSelectElement;

/** Ce qui nomme une ligne : l'identifiant de son champ, le nom du réglage gardé, son nom à l'écran et son aide. */
interface RowText {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly help: string;
}

/** Un paragraphe d'une ligne de réglage (aide `setting-help`, erreur `setting-error`), que son identifiant relie au champ. */
export function settingText(id: string, className: string, text: string): HTMLParagraphElement {
  const paragraph = h("p", className, text);
  paragraph.id = id;
  return paragraph;
}

/**
 * Une ligne de l'écran : le nom du réglage et son aide à gauche, `control` à droite, ce qui suit (une erreur) dessous.
 * `input` est le champ que le nom désigne ; sans lui (boutons segmentés), le nom est celui du groupe `control`.
 */
function row(
  text: RowText,
  control: HTMLElement,
  input: Input | null,
  ...after: HTMLElement[]
): HTMLElement {
  const { id } = text;
  const help = settingText(`${id}-help`, "setting-help", text.help);
  const described = [help, ...after].map((e) => e.id).join(" ");
  let name: HTMLElement;
  if (input) {
    const label = h("label", "");
    label.htmlFor = id;
    input.id = id;
    input.name = text.name;
    name = label;
  } else {
    name = h("span", "setting-label");
    name.id = `${id}-label`;
    control.id = id;
    control.setAttribute("aria-labelledby", name.id);
  }
  name.textContent = text.label;
  (input ?? control).setAttribute("aria-describedby", described);
  const line = h("div", "setting setting-row");
  line.append(name, control, help, ...after);
  return line;
}

/** Applique `answer` (gardé ou refusé) tout de suite, ou à son arrivée quand c'est une promesse (une réponse de Rust). */
function whenAnswered(answer: boolean | Promise<boolean>, then: (kept: boolean) => void): void {
  if (answer instanceof Promise) void answer.then(then);
  else then(answer);
}

export interface NumberRowOptions extends RowText {
  /** Le message d'une saisie refusée, sous le champ. */
  readonly error: string;
  /** La dernière valeur gardée : le champ y revient quand on le quitte après un refus. */
  readonly value: () => number;
  /** Le texte tapé, à chaque frappe ; dit (tout de suite ou à la réponse de Rust) s'il est gardé. */
  readonly change: (typed: string) => boolean | Promise<boolean>;
}

/**
 * Le champ de nombre d'un réglage : un refus le signale (`aria-invalid`, message relié) ; quitté, il revient à la
 * dernière valeur gardée. Une réponse arrivée après une autre frappe ne dit rien de ce qui est tapé maintenant.
 */
export function numberRow(options: NumberRowOptions): HTMLElement {
  const input = h("input", "");
  input.inputMode = "numeric";
  input.value = String(options.value());
  const error = settingText(`${options.id}-error`, "setting-error", options.error);
  const showValid = (valid: boolean) => {
    input.setAttribute("aria-invalid", String(!valid));
    error.hidden = valid;
  };
  showValid(true);
  input.addEventListener("input", () => {
    const typed = input.value;
    whenAnswered(options.change(typed), (kept) => {
      if (input.value === typed) showValid(kept);
    });
  });
  input.addEventListener("change", () => {
    if (input.getAttribute("aria-invalid") === "false") return;
    input.value = String(options.value());
    showValid(true);
  });
  return row(options, input, input, error);
}

export interface CheckboxRowOptions {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly help?: string;
  readonly checked: boolean;
  /**
   * `row` (par défaut) : nom et aide à gauche, case à droite, comme les autres lignes ; `leading` : la case puis son
   * nom sur la même ligne, l'aide dessous, alignée sur le nom.
   */
  readonly layout?: "row" | "leading";
  /** Classe propre à l'écran, après celles de la ligne. */
  readonly className?: string;
  /**
   * Applique le choix et dit s'il est gardé (tout de suite ou à la réponse de Rust) ; un refus remet la case à la
   * dernière valeur gardée.
   */
  readonly change: (checked: boolean) => boolean | Promise<boolean>;
}

export interface CheckboxRow {
  readonly element: HTMLElement;
  readonly box: HTMLInputElement;
  /** Montre la valeur gardée, venue d'ailleurs ; une réponse encore attendue ne la change plus. */
  show(checked: boolean): void;
}

/**
 * Une case à cocher d'un réglage, avec son nom et son aide. Elle revient à la dernière valeur gardée sur un refus ;
 * seule la réponse au dernier geste touche la case.
 */
export function checkboxRow(options: CheckboxRowOptions): CheckboxRow {
  let kept = options.checked;
  let turn = 0;
  const box = checkbox({ id: options.id, name: options.name, checked: kept });
  const label = h("label", "", options.label);
  label.htmlFor = box.id;
  const help =
    options.help === undefined ? [] : [settingText(`${box.id}-help`, "setting-help", options.help)];
  if (help[0] !== undefined) box.setAttribute("aria-describedby", help[0].id);
  box.addEventListener("change", () => {
    const asked = box.checked;
    const mine = ++turn;
    whenAnswered(options.change(asked), (accepted) => {
      if (accepted) kept = asked;
      if (mine === turn) box.checked = kept;
    });
  });
  const leading = options.layout === "leading";
  const classes = ["setting", leading ? "setting-leading" : "setting-row", options.className];
  const element = h("div", classes.filter(Boolean).join(" "));
  element.append(...(leading ? [box, label] : [label, box]), ...help);
  const show = (checked: boolean) => {
    turn++;
    kept = checked;
    box.checked = checked;
  };
  return { element, box, show };
}

/** Le champ d'un réglage nombre : refusé, il le signale ; quitté, il revient à la dernière valeur valable. */
export function numberField(field: NumberField, { current, apply }: Editing): HTMLElement {
  return numberRow({
    ...{ id: `setting-${field.key}`, name: field.key, label: field.label, help: field.help },
    error: t("reglages-vue-nombre-invalide", {
      min: numberText(field.min),
      max: numberText(field.max),
    }),
    value: () => current()[field.key],
    change: (typed) => {
      const next = settingChanged(current(), field, typed);
      if (next) apply(next);
      return next !== null;
    },
  });
}

/** Une liste déroulante, appliquée dès qu'on choisit. */
function listControl(field: ChoiceField, { current, apply }: Editing): HTMLSelectElement {
  const select = h("select", "");
  for (const choice of field.choices) select.add(new Option(choice.label, choice.value));
  select.value = current()[field.key];
  select.addEventListener("change", () => {
    const next = settingChanged(current(), field, select.value);
    if (next) apply(next);
  });
  return select;
}

/** Des boutons segmentés (composant du design system), appliqués au clic ou aux flèches. */
function segmentedControl(field: ChoiceField, { current, apply }: Editing): HTMLElement {
  const { element } = segmented({
    name: field.key,
    choices: field.choices.map((choice) => ({ value: choice.value, content: choice.label })),
    current: current()[field.key],
    choose: (value) => {
      const next = settingChanged(current(), field, value);
      if (next) apply(next);
    },
  });
  element.dataset.field = field.key;
  return element;
}

/** Un curseur à crans : un cran par choix, dans l'ordre ; le nom du cran est dit à côté et lu par les lecteurs d'écran. */
function sliderControl(field: ChoiceField, { current, apply }: Editing) {
  const chosen = field.choices.findIndex((choice) => choice.value === current()[field.key]);
  const range = slider({ max: field.choices.length - 1, value: Math.max(chosen, 0) });
  const value = h("span", "slider-value");
  value.setAttribute("aria-hidden", "true");
  const show = () => {
    const label = field.choices[Number(range.value)]?.label ?? "";
    range.setAttribute("aria-valuetext", label);
    value.textContent = label;
  };
  show();
  range.addEventListener("input", () => {
    show();
    const next = settingChanged(current(), field, field.choices[Number(range.value)]?.value ?? "");
    if (next) apply(next);
  });
  const wrapper = h("div", "setting-slider");
  wrapper.append(range, value);
  return { wrapper, range };
}

/** Le réglage à choix, avec le contrôle que dit `field.control`. */
export function choiceField(field: ChoiceField, editing: Editing): HTMLElement {
  const text = {
    id: `setting-${field.key}`,
    name: field.key,
    label: field.label,
    help: field.help,
  };
  if (field.control === "segmented") return row(text, segmentedControl(field, editing), null);
  if (field.control === "slider") {
    const { wrapper, range } = sliderControl(field, editing);
    return row(text, wrapper, range);
  }
  const select = listControl(field, editing);
  return row(text, select, select);
}
