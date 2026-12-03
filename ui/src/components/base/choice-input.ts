// Contrôles de choix (fiche 0166) : le seul point de création d'une case à cocher, d'un bouton radio et d'un curseur
// à crans. Chacun entre dans l'ordre de Tab dès sa création (`reachable`), ce que WebKit ne fait pas seul. Le libellé
// visible (`label` relié par `htmlFor`) et l'aide restent à l'écran, qui les dispose. Hors de ce module et des tests,
// `scripts/controle-tabulation.sh` refuse de donner à un champ le type `checkbox`, `radio` ou `range`.
import { reachable } from "./reachable";

interface ChoiceInputOptions {
  readonly id?: string;
  readonly name?: string;
  readonly className?: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  /** Nom pour lecteur d'écran, quand aucun libellé visible n'est relié au contrôle. */
  readonly label?: string;
}

function choiceInput(type: "checkbox" | "radio", options: ChoiceInputOptions): HTMLInputElement {
  const input = document.createElement("input");
  input.type = type;
  if (options.id !== undefined) input.id = options.id;
  if (options.name !== undefined) input.name = options.name;
  if (options.className !== undefined) input.className = options.className;
  input.checked = options.checked === true;
  input.disabled = options.disabled === true;
  if (options.label !== undefined) input.setAttribute("aria-label", options.label);
  return reachable(input);
}

/** Une case à cocher. */
export function checkbox(options: ChoiceInputOptions = {}): HTMLInputElement {
  return choiceInput("checkbox", options);
}

/** Un bouton radio de son groupe (`name`), avec sa valeur. */
export function radioButton(
  options: ChoiceInputOptions & { readonly name: string; readonly value?: string },
): HTMLInputElement {
  const radio = choiceInput("radio", options);
  if (options.value !== undefined) radio.value = options.value;
  return radio;
}

/** Un curseur à crans : de 0 à `max`, un cran à la fois, placé sur `value`. */
export function slider(options: {
  readonly max: number;
  readonly value: number;
}): HTMLInputElement {
  const range = document.createElement("input");
  range.type = "range";
  range.min = "0";
  range.max = String(options.max);
  range.step = "1";
  range.value = String(options.value);
  return reachable(range);
}
