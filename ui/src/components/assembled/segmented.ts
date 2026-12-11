// Boutons segmentés (fiche 0164, `doc/developpement/design-system.md` § 4.2) : une rangée de boutons collés, un par
// choix, le choisi marqué. Un groupe de boutons radio (`radiogroup`) : une seule entrée de Tab, sur le choix en
// vigueur ; les flèches passent aux autres et les choisissent ; l'état est lu (`checked`) ; le focus clavier prend
// l'anneau commun. Le seul point de création des boutons segmentés de l'interface (réglages, IN/OUT, agenda 12).
import { radioButton } from "../base/choice-input";
import { setHelp } from "../base/tooltip";
import "./segmented.css";

/** Un choix : sa valeur, ce qu'il montre, et au besoin son nom lu, sa bulle d'aide et sa classe. */
export interface SegmentedChoice<T extends string> {
  readonly value: T;
  readonly content: string | readonly (Node | string)[];
  /** Nom lu quand le texte montré ne suffit pas. */
  readonly label?: string;
  readonly help?: string;
  readonly className?: string;
}

export interface SegmentedOptions<T extends string> {
  /** Nom du groupe ; rendu unique dans la page (deux groupes de même nom restent indépendants). */
  readonly name: string;
  /** Nom lu du groupe ; sans lui, l'appelant le nomme (`aria-labelledby`). */
  readonly label?: string;
  readonly choices: readonly SegmentedChoice<T>[];
  readonly current: T;
  /** Un choix vient d'être fait (clic ou flèches). */
  readonly choose: (value: T) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

export interface Segmented<T extends string> {
  readonly element: HTMLElement;
  /** Montre `value` choisi, sans rien demander. */
  set(value: T): void;
}

let groups = 0;

/** Le choix en vigueur est la seule entrée de Tab du groupe (WebKit ne tabule sur un bouton radio qu'avec `tabindex`). */
function stopAtChecked(radios: readonly HTMLInputElement[]): void {
  for (const radio of radios) radio.tabIndex = radio.checked ? 0 : -1;
}

/** Crée des boutons segmentés. */
export function segmented<T extends string>(options: SegmentedOptions<T>): Segmented<T> {
  const element = document.createElement("div");
  element.className = `segmented ${options.className ?? ""}`.trim();
  element.setAttribute("role", "radiogroup");
  element.dataset.segmented = options.name;
  if (options.label !== undefined) element.setAttribute("aria-label", options.label);
  if (options.disabled === true) element.setAttribute("aria-disabled", "true");
  const name = `${options.name}-${String(++groups)}`;
  const radios = options.choices.map((choice) => {
    const radio = radioButton({
      name,
      value: choice.value,
      checked: choice.value === options.current,
      disabled: options.disabled === true,
      ...(choice.label === undefined ? {} : { label: choice.label }),
    });
    if (choice.help !== undefined) setHelp(radio, choice.help);
    radio.addEventListener("change", () => {
      stopAtChecked(radios);
      if (radio.checked) options.choose(choice.value);
    });
    const face = document.createElement("span");
    face.append(...(typeof choice.content === "string" ? [choice.content] : choice.content));
    const label = document.createElement("label");
    label.className = `segmented-option ${choice.className ?? ""}`.trim();
    label.dataset.value = choice.value;
    label.append(radio, face);
    element.append(label);
    return radio;
  });
  stopAtChecked(radios);
  const set = (value: T) => {
    for (const radio of radios) radio.checked = radio.value === value;
    stopAtChecked(radios);
  };
  return { element, set };
}

/**
 * Redessine `root` par `render` en gardant le focus sur des boutons segmentés : s'il était sur un choix, il passe au
 * choix en vigueur du groupe de même nom dans le nouveau dessin (les flèches continuent d'y choisir).
 */
export function keepSegmentedFocus(root: HTMLElement, render: () => void): void {
  const active = document.activeElement;
  const group =
    active instanceof HTMLInputElement && root.contains(active)
      ? active.closest<HTMLElement>("[data-segmented]")?.dataset.segmented
      : undefined;
  render();
  if (group === undefined) return;
  root
    .querySelector<HTMLInputElement>(`[data-segmented="${CSS.escape(group)}"] input:checked`)
    ?.focus();
}
