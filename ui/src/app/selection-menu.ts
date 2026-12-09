// Le menu de la sélection : le clic droit sur du texte sélectionné dans l'éditeur ouvre un menu unique, les choix de l'aide
// à l'écriture (Corriger, Reformuler, Résumer) puis « Annoter ». Il ne s'ouvre qu'avec une sélection : sans sélection, avec
// Alt ou hors de l'éditeur, le menu du Mac s'ouvre (orthographe, outils d'écriture d'Apple). La raison d'un choix grisé se dit
// en bulle d'aide et au pied du menu, que les flèches et les lecteurs d'écran atteignent. « Annoter » attend la cible que Rust
// donne : le menu ne s'ouvre pas si la note, le texte ou la sélection a changé entre-temps, et un message le dit (fiche de
// l'aide à l'écriture 0031 ; `doc/changes/annotations/ui-plan.md`, § 4.2).
import { showContextMenu } from "../components/assembled/context-menu";
import { t } from "../i18n";
import type { Layout } from "../screens/layout";
import { type Annotating, createAnnotating, sameContext } from "./annotating";
import type { OpenColumns } from "./columns";
import { createWritingAssistant, type WritingAssistance } from "./writing-assistant";

export type SelectionMenuDeps = Omit<
  Parameters<typeof createWritingAssistant>[0],
  "layout" | "columns"
> &
  Parameters<typeof createAnnotating>[0] & {
    /** Les colonnes, dont on connaît chaque éditeur pour savoir où l'on fait un clic droit. */
    readonly columns: Pick<OpenColumns, "activePane" | "panes">;
    /** Les colonnes, où l'on fait un clic droit, et la fenêtre de la proposition de l'aide à l'écriture. */
    readonly layout: Pick<Layout, "columns" | "confirmation">;
  };

export interface SelectionMenu {
  readonly assistant: WritingAssistance;
  readonly annotating: Annotating;
}

/** Branche le menu de la sélection sur les colonnes ; rend l'aide à l'écriture et « Annoter », que lancent aussi les commandes. */
export function selectionMenu(deps: SelectionMenuDeps): SelectionMenu {
  const assistant = createWritingAssistant(deps);
  const annotating = createAnnotating(deps);
  let latest = 0;
  deps.layout.columns.addEventListener("contextmenu", (event) => {
    if (event.altKey) return;
    const pane = [...deps.columns.panes().values()].find((p) => p.editor.owns(event.target));
    if (pane === undefined || pane.editor.selectedText() === "") return;
    event.preventDefault();
    const ticket = ++latest;
    const same = sameContext(pane);
    const { clientX, clientY } = event;
    void annotating.entry(pane).then((annotate) => {
      if (ticket !== latest) return;
      // Le menu du Mac a été retenu : ne rien ouvrir sans le dire perdrait le geste en silence.
      if (!same()) return annotating.changed();
      const { entries, reason } = assistant.menu(pane);
      // Sous les choix : pourquoi certains sont grisés, puis comment retrouver le menu du Mac.
      const notes = [reason, annotate?.disabled === true ? annotate.help : null];
      const hint = t("ecriture-menu-mac");
      showContextMenu(
        clientX,
        clientY,
        annotate ? [...entries, annotate] : entries,
        [...notes, hint].filter((note) => note !== null && note !== undefined).join("\n"),
      );
    });
  });
  return { assistant, annotating };
}
