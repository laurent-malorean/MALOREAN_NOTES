// Confirmation : petite fenêtre qui pose une question avant une action. Échap, « Annuler » ou un clic
// à côté ne fait rien ; Entrée ou le bouton de l'action la lance. Une seule à la fois : demandée
// pendant qu'une autre est ouverte, elle répond aussitôt « annulé » sans rien afficher (fiche 0164).
import type { Agenda12ClosingItem } from "../../bridge";
import { t } from "../../i18n";
import { textButton } from "../base/button";

export interface ConfirmationOptions {
  readonly question: string;
  /** Le nom du bouton qui lance l'action. */
  readonly confirm: string;
  /** Le nom du bouton qui ne fait rien ; « Annuler » sans lui. */
  readonly refuse?: string;
  /** Interrompue (son contexte a disparu), la fenêtre se ferme comme « Annuler » et répond faux. */
  readonly signal?: AbortSignal;
}

/** Chaque bouton d'un formulaire « dialog » ferme la fenêtre, comme Échap. */
function button(text: string, className: string): HTMLButtonElement {
  return textButton(text, { className, submit: true });
}

/** La confirmation à l'écran, s'il y en a une. */
let shown: HTMLDialogElement | null = null;

/** Une confirmation est-elle déjà à l'écran (ouverte et dans la page) ? Elle garde alors la main et sa réponse. */
const busy = (): boolean => shown !== null && shown.open && shown.isConnected;

/**
 * Montre la fenêtre avec son formulaire, donne le focus à `focused` et rend la réponse lue par `answer` à la
 * fermeture. Un clic à côté de la fenêtre (sur son fond) la ferme comme « Annuler ».
 */
function show<T>(
  dialog: HTMLDialogElement,
  form: HTMLFormElement,
  focused: HTMLElement,
  answer: () => T,
): Promise<T> {
  dialog.className = "confirmation";
  dialog.setAttribute("aria-label", t("notifications-confirmation"));
  dialog.replaceChildren(form);
  dialog.onclick = (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) dialog.close();
  };
  dialog.showModal();
  shown = dialog;
  focused.focus();
  return new Promise((resolve) => {
    dialog.onclose = () => resolve(answer());
  });
}

/** Ouvre la confirmation ; rend vrai si l'action est acceptée, faux si elle est refusée. */
export function askConfirmation(
  dialog: HTMLDialogElement,
  { question, confirm, refuse, signal }: ConfirmationOptions,
): Promise<boolean> {
  if (busy() || signal?.aborted === true) return Promise.resolve(false);
  const text = document.createElement("p");
  text.className = "confirmation-question";
  text.textContent = question;
  const accept = button(confirm, "danger");
  let accepted = false;
  accept.addEventListener("click", () => (accepted = true));
  const buttons = document.createElement("div");
  buttons.className = "confirmation-buttons";
  buttons.append(button(refuse ?? t("commun-annuler"), "link"), accept);
  // Chaque bouton d'un formulaire « dialog » ferme la fenêtre, comme Échap.
  const form = document.createElement("form");
  form.method = "dialog";
  form.append(text, buttons);
  const close = () => dialog.close();
  signal?.addEventListener("abort", close, { once: true });
  return show(dialog, form, accept, () => accepted).finally(() =>
    signal?.removeEventListener("abort", close),
  );
}

/** Demande comment clore l'événement `title` d'un agenda 12 (spécification § 7) : seul, avec son suivant, ou pas du tout (`null`). */
export function askClosing(
  dialog: HTMLDialogElement,
  title: string,
): Promise<Agenda12ClosingItem | null> {
  if (busy()) return Promise.resolve(null);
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
  return show(dialog, form, withSuccessor, () => chosen);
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
