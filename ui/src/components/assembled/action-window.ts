// Fenêtre d'action (design system § 5.3, fiche 0084) : un panneau pleine hauteur collé au bord droit, large de 600 points
// au plus, sur un fond assombri, dans la couche des fenêtres. Un titre et sa croix en tête, le contenu qui défile, une
// rangée de boutons en pied (à gauche : un geste à part, comme « Supprimer » ; à droite : « Annuler » et l'action).
// Échap, la croix ou un clic sur le fond ferment sans rien faire ; ⌘ Entrée lance l'action ; le focus va au champ
// demandé à l'ouverture et revient à l'élément d'origine à la fermeture. Sert à la fenêtre d'un IN ou d'un OUT et à
// celle d'un texte de l'Inbox ; la fenêtre d'une action du CRM a encore la sienne (`screens/crm-action-window.ts`), à
// rapprocher quand on la touche.
import { watchComposition } from "../base/composition";
import { t } from "../../i18n";
import { iconButton } from "../base/button";
import { h } from "../base/element";
import { appIcon } from "../base/icon";
import "./action-window.css";

let opened = 0;

export interface ActionWindowOptions {
  /** Le titre de la fenêtre, aussi son nom pour un lecteur d'écran. */
  readonly title: string;
  /** Un détail écrit en petit après le titre (le moment d'ajout d'un élément de l'Inbox). */
  readonly detail?: string;
  /** Le contenu, de haut en bas. */
  readonly body: readonly HTMLElement[];
  /** Les boutons à gauche du pied (un geste à part : « Supprimer »). */
  readonly footStart?: readonly HTMLElement[];
  /** Les boutons à droite du pied : « Annuler », puis l'action. */
  readonly footEnd: readonly HTMLElement[];
  /** Le champ qui prend le focus à l'ouverture ; le panneau sinon. */
  readonly focus?: HTMLElement;
  /** ⌘ Entrée : l'action de la fenêtre. */
  readonly submit?: () => void;
  /** La fenêtre vient de se fermer, par la croix, Échap, le fond ou `close`. */
  readonly closed?: () => void;
}

export interface ActionWindow {
  /** Le panneau, pour y chercher un champ. */
  readonly panel: HTMLElement;
  /** La fenêtre est-elle encore ouverte ? */
  isOpen(): boolean;
  /** Ferme la fenêtre ; le focus revient à l'élément d'origine. Sans effet si elle est déjà fermée. */
  close(): void;
}

/** Ouvre une fenêtre d'action au-dessus de la page. */
export function openActionWindow(options: ActionWindowOptions): ActionWindow {
  const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const root = h("div", "action-window");
  const backdrop = h("div", "action-window-backdrop");
  const panel = h("section", "action-window-panel");
  const heading = h("h2", "action-window-title", options.title);
  heading.id = `action-window-title-${++opened}`;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", heading.id);
  panel.tabIndex = -1;
  const cross = iconButton(appIcon("close"), t("commun-fermer"), {
    look: "icon",
    className: "action-window-close",
  });
  const head = h("header", "action-window-head");
  head.append(heading);
  if (options.detail !== undefined) head.append(h("small", "action-window-detail", options.detail));
  head.append(cross);
  const body = h("div", "action-window-body");
  body.append(...options.body);
  const foot = h("footer", "action-window-foot");
  const start = h("div", "action-window-foot-start");
  start.append(...(options.footStart ?? []));
  const end = h("div", "action-window-foot-end");
  end.append(...options.footEnd);
  foot.append(start, end);
  panel.append(head, body, foot);
  root.append(backdrop, panel);

  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    root.remove();
    if (origin?.isConnected === true) origin.focus();
    options.closed?.();
  };
  cross.addEventListener("click", close);
  backdrop.addEventListener("click", close);
  // La touche qui compose un caractère (accent, méthode de saisie) ne ferme ni ne valide la fenêtre.
  const composing = watchComposition(root);
  root.addEventListener("keydown", (event) => {
    if (composing(event)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Enter" && event.metaKey && options.submit !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      options.submit();
    }
  });
  document.body.append(root);
  (options.focus ?? panel).focus();
  return { panel, isOpen: () => open, close };
}
