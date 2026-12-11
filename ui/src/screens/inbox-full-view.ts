// La vue en grand (spécification `doc/specs/inbox.md` § 8.1 et § 9, maquette validée le 10/12/2026) : une image ou un PDF
// de l'Inbox ouvert en grand sur fond noir, au-dessus de toute la fenêtre (couche des fenêtres). En haut : son nom, son
// moment d'ajout, « Couper », « Supprimer » et la croix « Fermer ». Échap, la croix ou un clic sur le fond noir ferment ; le focus va
// à la croix à l'ouverture et revient à l'élément d'origine à la fermeture (couche modale, `components/base/modal-layer`).
import { t } from "../i18n";
import { iconButton, textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { appIcon } from "../components/base/icon";
import { openModalLayer } from "../components/base/modal-layer";
import "./inbox-full-view.css";

export interface FullViewOptions {
  /** Le nom du fichier, en haut, et le nom de la vue pour un lecteur d'écran. */
  readonly name: string;
  /** Le moment d'ajout, déjà écrit. */
  readonly added: string;
  /** Ce qui se montre en grand : l'image, ou le lecteur de PDF. */
  readonly content: HTMLElement;
  /** « Supprimer » : la vue se ferme, puis l'élément va à la corbeille. */
  remove(): void;
  /** « Couper » : la vue se ferme, puis l'élément est coupé. */
  cut(): void;
  /** La vue vient de se fermer (pour libérer le lecteur de PDF). */
  readonly closed?: () => void;
}

export interface FullView {
  isOpen(): boolean;
  /** Ferme la vue ; le focus revient à l'élément d'origine. Sans effet si elle est déjà fermée. */
  close(): void;
}

/** Ouvre la vue en grand au-dessus de la fenêtre. */
export function openFullView(options: FullViewOptions): FullView {
  const root = h("div", "inbox-full-view");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", t("inbox-vue-en-grand", { nom: options.name }));
  const remove = textButton([appIcon("trash"), t("commun-supprimer")], {
    className: "inbox-full-view-button",
  });
  const cut = textButton([appIcon("cut"), t("commun-couper")], {
    className: "inbox-full-view-button",
    help: t("inbox-couper-aide"),
  });
  const cross = iconButton(appIcon("close"), t("commun-fermer"), {
    look: "icon",
    className: "inbox-full-view-close",
  });
  const head = h(
    "header",
    "inbox-full-view-head",
    h("span", "inbox-full-view-name", options.name),
    h("span", "inbox-full-view-added", options.added),
    cut,
    remove,
    cross,
  );
  const body = h("div", "inbox-full-view-body", options.content);
  root.append(head, body);

  const layer = openModalLayer(root, { focus: cross, closed: options.closed });
  cross.addEventListener("click", layer.close);
  remove.addEventListener("click", () => {
    layer.close();
    options.remove();
  });
  cut.addEventListener("click", () => {
    layer.close();
    options.cut();
  });
  body.addEventListener("click", (event) => {
    if (event.target === body) layer.close();
  });
  return layer;
}
