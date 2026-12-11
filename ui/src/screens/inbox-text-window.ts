// La fenêtre d'un texte de l'Inbox (spécification `doc/specs/inbox.md` § 8.1 et § 9, maquette validée le 10/12/2026) :
// la fenêtre d'action du design system, titrée « Texte » avec le moment d'ajout ; le texte mis en forme comme dans une
// note (l'éditeur de l'application, aperçu en direct), modifiable sur place ; chaque frappe est remise à `change`, qui
// enregistre au fil de la frappe. « Supprimer » en pied ; Échap ou la croix ferment.
import { t } from "../i18n";
import { textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { type ActionWindow, openActionWindow } from "../components/assembled/action-window";
import { createEditor, type EditorOptions } from "../editor/editor";
import "./inbox.css";

export interface InboxTextWindowOptions {
  /** Le texte Markdown de l'élément. */
  readonly text: string;
  /** Son moment d'ajout, déjà écrit. */
  readonly added: string;
  /** Traduit l'adresse d'une image écrite dans le texte. */
  readonly resolveImage?: EditorOptions["resolveImage"];
  /** Le texte tapé, à enregistrer. */
  change(text: string): void;
  /** « Supprimer » : la fenêtre se ferme, puis l'élément va à la corbeille. */
  remove(): void;
  /** La fenêtre vient de se fermer. */
  closed(): void;
}

/** Ouvre la fenêtre d'un texte, le curseur dans le texte. */
export function openInboxTextWindow(options: InboxTextWindowOptions): ActionWindow {
  const area = h("div", "inbox-text-editor");
  const editor = createEditor(area, (content) => options.change(content), {
    ...(options.resolveImage === undefined ? {} : { resolveImage: options.resolveImage }),
  });
  editor.show(options.text);
  const remove = textButton(t("commun-supprimer"), { look: "danger" });
  const window = openActionWindow({
    title: t("inbox-sorte-texte"),
    detail: options.added,
    body: [area],
    footStart: [remove],
    footEnd: [],
    closed: () => {
      editor.destroy();
      options.closed();
    },
  });
  remove.addEventListener("click", () => {
    window.close();
    options.remove();
  });
  editor.focus();
  return window;
}
