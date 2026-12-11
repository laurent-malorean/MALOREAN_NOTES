// L'écran de l'Inbox (spécification `doc/specs/inbox.md` § 6 et § 9.1, maquette validée le 10/12/2026) : posé sur la zone
// de contenu, le titre « Inbox » et le nombre d'éléments, puis, dans une colonne centrée de 860 points au plus, le champ
// « Écrire » (il grandit avec le texte ; « Ajouter » ou ⌘ Entrée) et la liste. Coller (⌘V) n'importe où dans l'écran
// ajoute ce qui est collé ; glisser des fichiers du Finder montre le cadre de dépôt, puis les ajoute. Le champ et sa
// saisie restent d'une relecture à l'autre : seule la liste est redessinée.
import type { InboxViewItem } from "../bridge";
import { t } from "../i18n";
import { multilineInput } from "../components/assembled/multiline-input";
import { textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { appIcon } from "../components/base/icon";
import { countText, inboxList, type InboxListActions, markCut } from "./inbox-list";
import "./inbox.css";

/** Les gestes de l'écran. */
export interface InboxViewActions extends InboxListActions {
  /** Ajoute le texte écrit ; rend vrai s'il est gardé (le champ se vide). */
  write(text: string): Promise<boolean>;
  /** Ajoute un texte collé hors du champ (une adresse web s'il n'est qu'une adresse). */
  paste(text: string): void;
  /** Ajoute des fichiers collés (`pasted`) ou glissés. */
  addFiles(files: readonly File[], pasted: boolean): void;
}

export interface InboxView {
  /** L'écran, à poser sur la zone de contenu. */
  readonly element: HTMLElement;
  /** Montre l'Inbox lue, `now` étant le moment de la lecture ; la carte de `cut` est marquée coupée. */
  show(view: InboxViewItem, now: Date, cut: string | null): void;
  /** Marque la carte de l'élément `path` comme coupée (`null` : aucune). */
  markCut(path: string | null): void;
  /** Met le curseur dans le champ « Écrire ». */
  focusField(): void;
  /** Le collage `event` revient-il à l'écran ? Oui si le focus est dans l'écran ou nulle part ailleurs. */
  receives(target: EventTarget | null): boolean;
  /** Traite un collage reçu par la fenêtre ; rend vrai s'il a ajouté quelque chose. */
  paste(event: ClipboardEvent): boolean;
}

const FILES = "Files";
const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes(FILES) === true;

/** Le champ « Écrire » : une zone de texte qui grandit, l'aide, « Ajouter » (grisé tant que le champ est vide). */
function writeField(actions: InboxViewActions) {
  const element = h("div", "inbox-write");
  const add = textButton([t("commun-ajouter"), h("kbd", "inbox-write-shortcut", "⌘↩")], {
    look: "primary",
    className: "inbox-write-add",
    help: t("inbox-ajouter-aide"),
  });
  // Un ajout à la fois (la zone écarte un second ⌘ Entrée pendant l'ajout) ; une frappe pendant l'ajout reste dans le
  // champ : seul le texte envoyé s'efface.
  const write = () => {
    const text = field.value;
    if (text.trim() === "") return undefined;
    return actions.write(text).then((kept) => {
      if (kept && field.value === text) {
        field.value = "";
        fit();
      }
    });
  };
  const input = multilineInput({
    className: "inbox-write-field",
    label: t("inbox-ecrire-nom"),
    placeholder: t("inbox-ecrire"),
    submit: write,
    input: () => (add.disabled = field.value.trim() === ""),
  });
  const field = input.field;
  const fit = () => {
    add.disabled = field.value.trim() === "";
    input.fit();
  };
  add.addEventListener("click", () => input.send());
  const bar = h("div", "inbox-write-bar");
  bar.append(h("span", "inbox-write-help", t("inbox-ecrire-aide")), add);
  element.append(field, bar);
  fit();
  return { element, field };
}

/** Le cadre de dépôt, montré pendant qu'on glisse des fichiers sur l'écran. */
function dropFrame(): { element: HTMLElement; detail: HTMLElement } {
  const element = h("div", "inbox-drop");
  element.hidden = true;
  element.setAttribute("aria-hidden", "true");
  const detail = h("span", "inbox-drop-detail", "");
  element.append(appIcon("inbox"), h("span", "inbox-drop-title", t("inbox-deposer")), detail);
  return { element, detail };
}

/** Le glisser de fichiers : le cadre pendant le survol, puis l'ajout au lâcher. */
function connectDrop(root: HTMLElement, actions: InboxViewActions): HTMLElement {
  const frame = dropFrame();
  const hide = () => (frame.element.hidden = true);
  const over = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    const files = event.dataTransfer?.items.length ?? 0;
    frame.detail.textContent = t("inbox-deposer-detail", { nombre: files });
    frame.element.hidden = false;
  };
  root.addEventListener("dragenter", over);
  root.addEventListener("dragover", over);
  root.addEventListener("dragleave", (event) => {
    if (!(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) hide();
  });
  root.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    hide();
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length > 0) actions.addFiles(files, false);
  });
  return frame.element;
}

/** Crée l'écran de l'Inbox, vide jusqu'au premier `show`. */
export function createInboxView(actions: InboxViewActions): InboxView {
  const element = h("section", "inbox-screen");
  element.setAttribute("aria-label", t("commun-type-inbox"));
  element.tabIndex = -1;
  const head = h("header", "inbox-head");
  const count = h("span", "inbox-count-text", "");
  head.append(h("h2", "inbox-title", t("commun-type-inbox")), count);
  const write = writeField(actions);
  const inner = h("div", "inbox-inner");
  let list: HTMLElement = h("div", "inbox-list");
  inner.append(write.element, list);
  const body = h("div", "inbox-body");
  body.append(inner);
  element.append(head, body, connectDrop(element, actions));

  const show = (view: InboxViewItem, now: Date, cut: string | null) => {
    count.textContent = countText(view);
    const focused = list.contains(document.activeElement) ? focusedCard(list) : null;
    const next = inboxList(view, now, actions);
    markCut(next, cut);
    list.replaceWith(next);
    list = next;
    if (focused !== null) refocus(list, focused, write.field);
  };
  const paste = (event: ClipboardEvent): boolean => {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length > 0) {
      actions.addFiles(files, true);
      return true;
    }
    // Un texte collé dans le champ « Écrire » s'y écrit, comme dans tout champ.
    if (event.target === write.field) return false;
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (text.trim() === "") return false;
    actions.paste(text);
    return true;
  };
  const receives = (target: EventTarget | null) =>
    !element.hidden &&
    element.isConnected &&
    (target === document.body || (target instanceof Node && element.contains(target)));
  return {
    ...{ element, show, focusField: () => write.field.focus(), receives, paste },
    markCut: (path) => markCut(list, path),
  };
}

/** La place de la carte qui a le focus : son chemin et son rang. */
function focusedCard(list: HTMLElement): { path: string; index: number } | null {
  const cards = [...list.querySelectorAll<HTMLElement>(".inbox-item")];
  const index = cards.findIndex((card) => card.contains(document.activeElement));
  const card = cards[index];
  return card === undefined ? null : { path: card.dataset.path ?? "", index };
}

/** Après une relecture, le focus revient à la même carte, sinon à celle qui a pris sa place, sinon au champ. */
function refocus(list: HTMLElement, was: { path: string; index: number }, field: HTMLElement) {
  const cards = [...list.querySelectorAll<HTMLElement>(".inbox-item")];
  const card =
    cards.find((c) => c.dataset.path === was.path) ?? cards[Math.min(was.index, cards.length - 1)];
  const open = card?.querySelector<HTMLElement>(".inbox-item-open");
  (open ?? field).focus();
}
