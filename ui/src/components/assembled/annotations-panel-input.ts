// La saisie d'une carte d'annotation en modification (panneau des annotations, `doc/specs/annotations.md`, § 2.3) : la
// zone de texte, qui grandit avec son texte jusqu'à 8 lignes puis défile, et sous elle l'aide « ⌘↩ enregistre » (ou la
// raison d'un refus), « Annuler » (discret) et « Enregistrer » (bouton principal, grisé tant que la zone est vide).
// Entrée va à la ligne, Cmd+Entrée enregistre, Échap annule. Les boutons ne prennent pas le focus au clic : la zone le
// garde, et un clic sur eux n'est jamais pris pour un clic ailleurs. Ce module ne décide de rien : il rend la main.
import { t } from "../../i18n";
import { quote } from "../../state/annotations";
import { textButton } from "../base/button";
import { h } from "../base/element";
import { multilineInput } from "./multiline-input";

/** Ce que la saisie demande à qui l'emploie. */
export interface AnnotationInputCallbacks {
  /** Enregistrer (bouton, Cmd+Entrée). */
  readonly save: () => void;
  /** Annuler (bouton, Échap). */
  readonly cancel: () => void;
  /** Le texte a changé (frappe, collage). */
  readonly input: () => void;
}

export interface AnnotationInput {
  readonly field: HTMLTextAreaElement;
  /** L'aide, puis « Annuler » et « Enregistrer », sous la zone de texte. */
  readonly footer: HTMLElement;
  /** La ligne d'aide, qui dit aussi la raison d'un refus. */
  readonly help: HTMLElement;
  readonly saveButton: HTMLButtonElement;
  readonly cancelButton: HTMLButtonElement;
  /** Remet la hauteur de la zone à son texte (8 lignes au plus) et l'état d'« Enregistrer ». */
  fit(): void;
}

/** Un bouton qui agit au clic sans prendre le focus : la zone de texte le garde. */
function keepingFocus(button: HTMLButtonElement, run: () => void): HTMLButtonElement {
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    run();
  });
  return button;
}

/** La saisie du texte de l'annotation sur `passage`, remplie de `initial` ; `helpId` nomme sa ligne d'aide. */
export function annotationInput(
  initial: string,
  passage: string,
  helpId: string,
  callbacks: AnnotationInputCallbacks,
): AnnotationInput {
  const input = multilineInput({
    className: "annotation-input",
    label: t("annotations-texte", { passage: quote(passage) }),
    placeholder: t("annotations-texte-vide"),
    value: initial,
    submit: callbacks.save,
    cancel: callbacks.cancel,
    input: () => {
      saveButton.disabled = field.value.trim() === "";
      callbacks.input();
    },
  });
  const field = input.field;
  const help = h("p", "annotation-help", t("annotations-aide-edition"));
  help.id = helpId;
  field.setAttribute("aria-describedby", help.id);
  const cancelButton = keepingFocus(
    textButton(t("commun-annuler"), { look: "link", className: "annotation-cancel" }),
    callbacks.cancel,
  );
  const saveButton = keepingFocus(
    textButton(t("commun-enregistrer"), { look: "primary", className: "annotation-save" }),
    callbacks.save,
  );
  const footer = h("div", "annotation-actions");
  footer.append(help, cancelButton, saveButton);
  const fit = () => {
    input.fit();
    saveButton.disabled = field.value.trim() === "";
  };
  fit();
  return { field, footer, help, saveButton, cancelButton, fit };
}
