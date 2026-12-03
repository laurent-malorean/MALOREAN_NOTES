// Les contrôles de l'écran de réglages : chaque réglage sur sa ligne (nom et aide à gauche, contrôle à droite),
// avec le contrôle qui lui va : champ de nombre, liste déroulante, boutons segmentés ou curseur à crans.
import { t } from "../../i18n";
import { numberText } from "../../i18n/dates";
import {
  type ChoiceField,
  type NumberField,
  type SettingField,
  type Settings,
  settingChanged,
} from "../../state/settings";
import "./settings-controls.css";

/** Ce dont chaque champ a besoin : les réglages en cours, et de quoi en appliquer de nouveaux. */
export interface Editing {
  readonly current: () => Settings;
  readonly apply: (next: Settings) => void;
}

/** Un champ que son nom désigne (`label for`) : celui qui prend le focus et porte la valeur. */
type Input = HTMLInputElement | HTMLSelectElement;

function paragraph(id: string, className: string, text: string): HTMLParagraphElement {
  const element = document.createElement("p");
  element.id = id;
  element.className = className;
  element.textContent = text;
  return element;
}

/**
 * Une ligne de l'écran : le nom du réglage et son aide à gauche, `control` à droite, ce qui suit (une erreur) dessous.
 * `input` est le champ que le nom désigne ; sans lui (boutons segmentés), le nom est celui du groupe `control`.
 */
function row(
  field: SettingField,
  control: HTMLElement,
  input: Input | null,
  ...after: HTMLElement[]
): HTMLElement {
  const id = `setting-${field.key}`;
  const help = paragraph(`${id}-help`, "setting-help", field.help);
  const described = [help, ...after].map((e) => e.id).join(" ");
  let name: HTMLElement;
  if (input) {
    const label = document.createElement("label");
    label.htmlFor = id;
    input.id = id;
    input.name = field.key;
    name = label;
  } else {
    name = document.createElement("span");
    name.id = `${id}-label`;
    name.className = "setting-label";
    control.id = id;
    control.setAttribute("aria-labelledby", name.id);
  }
  name.textContent = field.label;
  (input ?? control).setAttribute("aria-describedby", described);
  const line = document.createElement("div");
  line.className = "setting setting-row";
  line.append(name, control, help, ...after);
  return line;
}

/** Le champ d'un réglage nombre : refusé, il le signale ; quitté, il revient à la dernière valeur valable. */
export function numberField(field: NumberField, { current, apply }: Editing): HTMLElement {
  const input = document.createElement("input");
  input.inputMode = "numeric";
  input.value = String(current()[field.key]);
  const error = paragraph(
    `setting-${field.key}-error`,
    "setting-error",
    t("reglages-vue-nombre-invalide", {
      min: numberText(field.min),
      max: numberText(field.max),
    }),
  );
  const showValid = (valid: boolean) => {
    input.setAttribute("aria-invalid", String(!valid));
    error.hidden = valid;
  };
  showValid(true);
  input.addEventListener("input", () => {
    const next = settingChanged(current(), field, input.value);
    showValid(next !== null);
    if (next) apply(next);
  });
  input.addEventListener("change", () => {
    if (input.getAttribute("aria-invalid") === "false") return;
    input.value = String(current()[field.key]);
    showValid(true);
  });
  return row(field, input, input, error);
}

/** Une liste déroulante, appliquée dès qu'on choisit. */
function listControl(field: ChoiceField, { current, apply }: Editing): HTMLSelectElement {
  const select = document.createElement("select");
  for (const choice of field.choices) select.add(new Option(choice.label, choice.value));
  select.value = current()[field.key];
  select.addEventListener("change", () => {
    const next = settingChanged(current(), field, select.value);
    if (next) apply(next);
  });
  return select;
}

/** Des boutons segmentés : un groupe de boutons radio, un par choix, appliqué au clic ou aux flèches. */
function segmentedControl(field: ChoiceField, { current, apply }: Editing): HTMLElement {
  const group = document.createElement("div");
  group.className = "segmented";
  group.setAttribute("role", "radiogroup");
  group.dataset.field = field.key;
  for (const choice of field.choices) {
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = field.key;
    radio.value = choice.value;
    radio.id = `setting-${field.key}-${choice.value}`;
    radio.checked = current()[field.key] === choice.value;
    radio.addEventListener("change", () => {
      stopAtChecked(group);
      const next = radio.checked ? settingChanged(current(), field, choice.value) : null;
      if (next) apply(next);
    });
    const text = document.createElement("span");
    text.textContent = choice.label;
    const label = document.createElement("label");
    label.className = "segmented-option";
    label.dataset.value = choice.value;
    label.append(radio, text);
    group.append(label);
  }
  stopAtChecked(group);
  return group;
}

/**
 * WebKit ne tabule sur un bouton radio que s'il porte un `tabindex` (réglage « Tabulation pour les éléments », éteint
 * par défaut dans la fenêtre de l'application) : le choix en vigueur est la seule entrée de Tab du groupe, les flèches
 * passent aux autres.
 */
function stopAtChecked(group: HTMLElement): void {
  for (const radio of group.querySelectorAll<HTMLInputElement>("input[type=radio]"))
    radio.tabIndex = radio.checked ? 0 : -1;
}

/** Un curseur à crans : un cran par choix, dans l'ordre ; le nom du cran est dit à côté et lu par les lecteurs d'écran. */
function sliderControl(field: ChoiceField, { current, apply }: Editing) {
  const range = document.createElement("input");
  range.type = "range";
  range.min = "0";
  range.max = String(field.choices.length - 1);
  range.step = "1";
  const chosen = field.choices.findIndex((choice) => choice.value === current()[field.key]);
  range.value = String(Math.max(chosen, 0));
  const value = document.createElement("span");
  value.className = "slider-value";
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
  const wrapper = document.createElement("div");
  wrapper.className = "setting-slider";
  wrapper.append(range, value);
  return { wrapper, range };
}

/** Le réglage à choix, avec le contrôle que dit `field.control`. */
export function choiceField(field: ChoiceField, editing: Editing): HTMLElement {
  if (field.control === "segmented") return row(field, segmentedControl(field, editing), null);
  if (field.control === "slider") {
    const { wrapper, range } = sliderControl(field, editing);
    return row(field, wrapper, range);
  }
  const select = listControl(field, editing);
  return row(field, select, select);
}
