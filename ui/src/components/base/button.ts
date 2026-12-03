// Bouton (fiche 0164) : le seul point de création d'un bouton de l'interface. Il pose le type (aucun formulaire
// envoyé, sauf demande), la classe du thème de sa variante, le nom pour lecteur d'écran, la place dans l'ordre de
// Tab et, pour un bouton sans texte à lire, la bulle d'aide (`setHelp`, avec le raccourci venu de la liste des
// commandes). Les styles des variantes sont dans `ui/src/style.css` (`.tool`, `.link`, `.primary`, `.danger`,
// `.icon`) ; leur état grisé, commun, dans `button.css`. Hors de ce module et des tests, `scripts/controle-boutons.sh`
// refuse toute création directe.
import "./button.css";
import { reachable } from "./reachable";
import { setHelp } from "./tooltip";

/**
 * La classe du thème d'un bouton : `tool` (bouton encadré des réglages et des barres), `link` (texte discret),
 * `primary` (action principale, couleur d'accent), `danger` (action dangereuse : `--danger`/`--on-danger`, jamais
 * une couleur de la palette), `icon` (glyphe seul, discret). Absente : le bouton ne prend que la classe de son écran.
 */
export type ButtonLook = "tool" | "link" | "primary" | "danger" | "icon";

interface ButtonOptions {
  readonly look?: ButtonLook;
  /** Classes propres à l'écran, après celle du thème. */
  readonly className?: string;
  /** Envoie le formulaire qui le contient (bouton de l'action d'une fenêtre « dialog ») ; sinon il n'envoie rien. */
  readonly submit?: boolean;
  readonly disabled?: boolean;
}

export interface TextButtonOptions extends ButtonOptions {
  /** Nom pour lecteur d'écran plus précis que le texte visible (« Retirer « Dupont » »). */
  readonly label?: string;
  /** Bulle d'aide qui en dit plus que le texte visible. */
  readonly help?: string;
}

export interface IconButtonOptions extends ButtonOptions {
  /** Le raccourci de la commande, en symboles du Mac (`commandShortcut`), montré dans la bulle d'aide. */
  readonly shortcut?: string | null;
  /** Bulle d'aide qui en dit plus que le nom (sinon la bulle dit le nom). */
  readonly help?: string;
}

function create(options: ButtonOptions): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = options.submit === true ? "submit" : "button";
  button.className = [options.look, options.className].filter(Boolean).join(" ");
  if (options.disabled === true) button.disabled = true;
  // WebKit ne tabule sur un bouton que s'il porte un `tabindex` (fiche 0166) : sans lui, aucun bouton ne s'atteint au
  // clavier. Un composant qui gère lui-même l'ordre de Tab (barre de contrôles de la vue, jours du calendrier) le
  // change après.
  return reachable(button);
}

/** Un bouton qui a un texte à lire : son texte (ou son contenu, fait de morceaux) est son nom. */
export function textButton(
  content: string | readonly (Node | string)[],
  options: TextButtonOptions = {},
): HTMLButtonElement {
  const button = create(options);
  if (typeof content === "string") button.textContent = content;
  else button.append(...content);
  if (options.label !== undefined) button.setAttribute("aria-label", options.label);
  if (options.help !== undefined) setHelp(button, options.help);
  return button;
}

/**
 * Un bouton-icône : une icône ou un signe seul (« × »), sans texte à lire. Son nom, exigé, est son nom pour lecteur
 * d'écran et sa bulle d'aide ; un nom vide est refusé.
 */
export function iconButton(
  icon: Node | string,
  name: string,
  options: IconButtonOptions = {},
): HTMLButtonElement {
  // Le type exige déjà un nom ; ce refus garde aussi d'un nom vide ou venu d'un texte manquant. Message pour le
  // développeur, jamais montré à l'utilisateur : en anglais, comme ceux du catalogue (`i18n/translator.ts`).
  if (typeof name !== "string" || name.trim() === "")
    throw new Error(`icon button without a name: ${JSON.stringify(name)}`);
  const button = create(options);
  button.append(icon);
  button.setAttribute("aria-label", name);
  setHelp(button, options.help ?? name, options.shortcut);
  return button;
}

/**
 * Forme courte, née dans le CRM (fiche 0060) : la classe donnée telle quelle, le texte, et le nom s'il y en a un. Un
 * texte sans lettre ni chiffre (une icône, un signe seul) fait un bouton-icône ; sinon un bouton à texte.
 */
export function actionButton(className: string, text: string, label?: string): HTMLButtonElement {
  if (label !== undefined && !/[\p{L}\p{N}]/u.test(text))
    return iconButton(text, label, { className });
  return textButton(text, { className, ...(label === undefined ? {} : { label }) });
}

/**
 * L'emplacement d'un bouton dans le texte d'un gabarit HTML (`innerHTML`) : le gabarit garde sa structure, et le bouton
 * du composant y prend sa place par `placeButtons`, jamais une balise `<button` écrite dans le gabarit.
 */
export const buttonSlot = (name: string): string => `<span data-button="${name}"></span>`;

/**
 * Pose chaque bouton du composant à la place de son emplacement (`buttonSlot`) dans `root`. Un bouton sans emplacement
 * ou un emplacement resté vide est refusé : le gabarit et l'écran ne s'accordent plus.
 */
export function placeButtons(
  root: ParentNode,
  buttons: Readonly<Record<string, HTMLButtonElement>>,
): void {
  for (const [name, button] of Object.entries(buttons)) {
    const slot = root.querySelector(`[data-button="${name}"]`);
    // Message pour le développeur, jamais montré à l'utilisateur : en anglais, comme ceux du catalogue.
    if (slot === null) throw new Error(`no slot for the button "${name}" in the template`);
    slot.replaceWith(button);
  }
  const left = root.querySelector<HTMLElement>("[data-button]");
  if (left !== null)
    throw new Error(`no button for the slot "${left.dataset.button}" in the template`);
}
