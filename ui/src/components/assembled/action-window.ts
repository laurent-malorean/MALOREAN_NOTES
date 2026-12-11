// Fenêtre d'action (design system § 5.3, fiche 0084) : un panneau pleine hauteur collé au bord droit, large de 600 points
// au plus, sur un fond assombri, dans la couche des fenêtres. Un titre et sa croix en tête, le contenu qui défile, une
// rangée de boutons en pied (à gauche : un geste à part, comme « Supprimer » ; à droite : « Annuler » et l'action).
// Échap, la croix ou un clic sur le fond ferment sans rien faire ; ⌘ Entrée lance l'action ; le focus va au champ
// demandé à l'ouverture et revient à l'élément d'origine à la fermeture (couche modale, `../base/modal-layer`). Sert à
// la fenêtre d'un IN ou d'un OUT, à celle d'un texte de l'Inbox, à la fenêtre d'une action du CRM et au panneau d'une
// fiche du CRM.
import { t } from "../../i18n";
import { iconButton } from "../base/button";
import { h } from "../base/element";
import { appIcon } from "../base/icon";
import { openModalLayer } from "../base/modal-layer";
import "./action-window.css";

let opened = 0;

export interface ActionWindowOptions {
  /** Le titre de la fenêtre, aussi son nom pour un lecteur d'écran. */
  readonly title: string;
  /** Un détail écrit en petit après le titre (le moment d'ajout d'un élément de l'Inbox). */
  readonly detail?: string;
  /** Classe propre à l'écran, sur la fenêtre entière (`crm-aw` : la fenêtre d'une action du CRM). */
  readonly className?: string;
  /** Des outils de l'en-tête, avant la croix (le micro de la saisie vocale). */
  readonly headTools?: readonly HTMLElement[];
  /** Le contenu, de haut en bas. */
  readonly body: readonly HTMLElement[];
  /** Les boutons à gauche du pied (un geste à part : « Supprimer »). */
  readonly footStart?: readonly HTMLElement[];
  /** Les boutons à droite du pied : « Annuler », puis l'action ; sans aucun bouton, pas de pied. */
  readonly footEnd: readonly HTMLElement[];
  /** Le champ qui prend le focus à l'ouverture ; le panneau sinon. */
  readonly focus?: HTMLElement;
  /** ⌘ Entrée : l'action de la fenêtre. */
  readonly submit?: () => void;
  /** La fenêtre va se fermer, encore dans la page : dernier moment pour lire ses champs. */
  readonly closing?: () => void;
  /** La fenêtre vient de se fermer, par la croix, Échap, le fond ou `close`. */
  readonly closed?: () => void;
}

export interface ActionWindow {
  /** Le panneau, pour y chercher un champ. */
  readonly panel: HTMLElement;
  /** Le corps qui défile, pour un écran qui le redessine. */
  readonly body: HTMLElement;
  /** La fenêtre est-elle encore ouverte ? */
  isOpen(): boolean;
  /** Ferme la fenêtre ; le focus revient à l'élément d'origine. Sans effet si elle est déjà fermée. */
  close(): void;
}

/** Ouvre une fenêtre d'action au-dessus de la page. */
export function openActionWindow(options: ActionWindowOptions): ActionWindow {
  const root = h("div", ["action-window", options.className].filter(Boolean).join(" "));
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
  const head = h("header", "action-window-head", heading);
  if (options.detail !== undefined) head.append(h("small", "action-window-detail", options.detail));
  head.append(...(options.headTools ?? []), cross);
  const body = h("div", "action-window-body", ...options.body);
  panel.append(head, body);
  const footStart = options.footStart ?? [];
  if (footStart.length + options.footEnd.length > 0) {
    const start = h("div", "action-window-foot-start", ...footStart);
    const end = h("div", "action-window-foot-end", ...options.footEnd);
    panel.append(h("footer", "action-window-foot", start, end));
  }
  root.append(backdrop, panel);

  const layer = openModalLayer(root, {
    focus: options.focus ?? panel,
    ...{ submit: options.submit, closing: options.closing, closed: options.closed },
  });
  cross.addEventListener("click", layer.close);
  backdrop.addEventListener("click", layer.close);
  return { panel, body, isOpen: layer.isOpen, close: layer.close };
}
