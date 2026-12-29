// Zone de saisie multiligne (fiche 0164, `doc/developpement/design-system.md` § 4.2) : un texte libre sur plusieurs
// lignes, qui grandit avec son texte (la feuille de style de l'écran fixe son maximum : au-delà, elle défile). Entrée va
// à la ligne ; ⌘Entrée envoie, jamais pendant la composition d'un caractère (touche morte, méthode de saisie) ; un seul
// envoi à la fois ; Échap annule. Grisée (`disabled`), rien ne part. Le seul point de création d'une zone de texte qui
// envoie par ⌘Entrée : Inbox, cahier de recherche, annotation, fenêtre d'un IN ou d'un OUT. La zone du message de Claude
// Code et de Codex l'emploie aussi, sans `submit` : elle envoie par Entrée.
import { watchComposition } from "../base/composition";
import "./multiline-input.css";

export interface MultilineInputOptions {
  /** Nom lu par les lecteurs d'écran ; sans lui, l'écran la nomme (`label for`). */
  readonly label?: string;
  readonly placeholder?: string;
  readonly value?: string;
  readonly className?: string;
  /** ⌘Entrée (et `send`) : envoie. Une promesse rendue garde la zone fermée aux envois jusqu'à sa fin. */
  readonly submit?: () => unknown;
  /** Échap : annule. Sans lui, Échap va plus loin (la fenêtre qui contient la zone). */
  readonly cancel?: () => void;
  /** Le texte a changé (frappe, collage), après que la zone a repris sa hauteur. */
  readonly input?: () => void;
  /** Entoure chaque prise de hauteur : l'écran y garde son défilement, ou ne la fait pas (hauteur réglée à la main). */
  readonly fitting?: (fit: () => void) => void;
}

export interface MultilineInput {
  readonly field: HTMLTextAreaElement;
  /** Remet la hauteur de la zone à son texte (après un changement fait par programme). */
  fit(): void;
  /** Envoie comme ⌘Entrée (le bouton de l'écran) : rien si la zone est grisée ou si un envoi est en cours. */
  send(): void;
  /** Un envoi est-il en cours ? */
  sending(): boolean;
}

/** Crée une zone de saisie multiligne. */
export function multilineInput(options: MultilineInputOptions): MultilineInput {
  const field = document.createElement("textarea");
  field.className = `multiline-input ${options.className ?? ""}`.trim();
  field.rows = 1;
  field.value = options.value ?? "";
  if (options.placeholder !== undefined) field.placeholder = options.placeholder;
  if (options.label !== undefined) field.setAttribute("aria-label", options.label);
  const composing = watchComposition(field);
  let pending = false;
  const takeHeight = () => {
    field.style.height = "auto";
    if (field.scrollHeight > 0)
      field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
  };
  const fit = () => {
    if (options.fitting === undefined) takeHeight();
    else options.fitting(takeHeight);
  };
  const send = () => {
    if (pending || field.disabled || options.submit === undefined) return;
    const result = options.submit();
    if (!(result instanceof Promise)) return;
    pending = true;
    void result.then(
      () => (pending = false),
      () => (pending = false),
    );
  };
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.metaKey) {
      if (composing(event) || options.submit === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      send();
    } else if (event.key === "Escape" && options.cancel !== undefined && !composing(event)) {
      event.preventDefault();
      event.stopPropagation();
      options.cancel();
    }
  });
  field.addEventListener("input", () => {
    fit();
    options.input?.();
  });
  return { field, fit, send, sending: () => pending };
}
