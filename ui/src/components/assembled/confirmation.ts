// Confirmation : petite fenêtre qui pose une question avant une action. Échap ou « Annuler » ne
// fait rien ; Entrée ou le bouton de l'action la lance.
import type { Agenda12ClosingItem } from "../../bridge";
import { t } from "../../i18n";
import { textButton } from "../base/button";

export interface ConfirmationOptions {
  readonly question: string;
  /** Le nom du bouton qui lance l'action. */
  readonly confirm: string;
}

/** Chaque bouton d'un formulaire « dialog » ferme la fenêtre, comme Échap. */
function button(text: string, className: string): HTMLButtonElement {
  return textButton(text, { className, submit: true });
}

/** Ouvre la confirmation ; rend vrai si l'action est acceptée, faux si elle est refusée. */
export function askConfirmation(
  dialog: HTMLDialogElement,
  { question, confirm }: ConfirmationOptions,
): Promise<boolean> {
  const text = document.createElement("p");
  text.className = "confirmation-question";
  text.textContent = question;
  const accept = button(confirm, "danger");
  let accepted = false;
  accept.addEventListener("click", () => (accepted = true));
  const buttons = document.createElement("div");
  buttons.className = "confirmation-buttons";
  buttons.append(button(t("commun-annuler"), "link"), accept);
  // Chaque bouton d'un formulaire « dialog » ferme la fenêtre, comme Échap.
  const form = document.createElement("form");
  form.method = "dialog";
  form.append(text, buttons);
  dialog.className = "confirmation";
  dialog.setAttribute("aria-label", t("notifications-confirmation"));
  dialog.replaceChildren(form);
  dialog.showModal();
  accept.focus();
  return new Promise((resolve) => {
    dialog.onclose = () => resolve(accepted);
  });
}

/** Demande comment clore l'événement `title` d'un agenda 12 (spécification § 7) : seul, avec son suivant, ou pas du tout (`null`). */
export function askClosing(
  dialog: HTMLDialogElement,
  title: string,
): Promise<Agenda12ClosingItem | null> {
  const text = document.createElement("p");
  text.className = "confirmation-question";
  text.textContent = t("notifications-clore-question", { titre: title });
  let chosen: Agenda12ClosingItem | null = null;
  const alone = button(t("commun-clore"), "agenda-closing-choice agenda-closing-alone");
  const withSuccessor = button(
    t("notifications-clore-suivant"),
    "agenda-closing-choice agenda-closing-successor",
  );
  alone.addEventListener("click", () => (chosen = "alone"));
  withSuccessor.addEventListener("click", () => (chosen = "withSuccessor"));
  const buttons = document.createElement("div");
  buttons.className = "confirmation-buttons agenda-closing-buttons";
  buttons.append(button(t("commun-annuler"), "link"), alone, withSuccessor);
  const form = document.createElement("form");
  form.method = "dialog";
  form.append(text, buttons);
  dialog.className = "confirmation";
  dialog.setAttribute("aria-label", t("notifications-confirmation"));
  dialog.replaceChildren(form);
  dialog.showModal();
  withSuccessor.focus();
  return new Promise((resolve) => {
    dialog.onclose = () => resolve(chosen);
  });
}

/** Demande avant de placer une note ou un dossier, nommé par `name`, dans la corbeille ; un CRM dit combien de `fiches` partent avec lui. */
export const askTrash = (dialog: HTMLDialogElement, name: string, fiches = 0) =>
  askConfirmation(dialog, {
    question: t("notifications-corbeille-question", { nom: name, fiches }),
    confirm: t("commun-placer-dans-la-corbeille"),
  });

/** Demande avant de retirer l'espace de travail `name` de la liste ; ses fichiers restent. */
export const askWorkspaceRemoval = (dialog: HTMLDialogElement, name: string) =>
  askConfirmation(dialog, {
    question: t("notifications-retrait-question", { nom: name }),
    confirm: t("commun-retirer"),
  });

/** Demande avant de supprimer du Mac le modèle de sens `name` : il faudrait le télécharger de nouveau. */
export const askModelRemoval = (dialog: HTMLDialogElement, name: string) =>
  askConfirmation(dialog, {
    question: t("notifications-modele-question", { nom: name }),
    confirm: t("commun-supprimer"),
  });
