// Insertion de la date du jour, en toutes lettres : « 16 novembre 2026 », « 1er mars 2027 » en français.
import { EditorSelection } from "@codemirror/state";
import { type Command, keymap } from "@codemirror/view";
import { longDateText } from "../../i18n/dates";
import { commandKeys } from "./command-keys";

/** La date en toutes lettres, dans la langue de l'interface (« 16 novembre 2026 ») ; le premier du mois s'écrit « 1er » en français. */
export const longDate = (date: Date): string =>
  longDateText(date, { day: "numeric", month: "long", year: "numeric" });

/** Donne la date du jour ; remplacée dans les tests par une date fixe. */
export type Today = () => Date;

/** Insère la date du jour à la place de la sélection, curseur après elle. */
export const insertToday =
  (today: Today): Command =>
  (view) => {
    const text = longDate(today());
    view.dispatch(
      view.state.changeByRange((range) => ({
        changes: { from: range.from, to: range.to, insert: text },
        range: EditorSelection.cursor(range.from + text.length),
      })),
      { scrollIntoView: true },
    );
    return true;
  };

/** Cmd+Maj+D (la touche de la liste des commandes) insère la date du jour. */
export const todayShortcut = (today: Today) =>
  keymap.of(commandKeys({ "insert-date": insertToday(today) }));
