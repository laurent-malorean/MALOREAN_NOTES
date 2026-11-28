// Insertion de la date du jour, en toutes lettres : « 16 novembre 2026 », « 1er mars 2027 ».
import { EditorSelection } from "@codemirror/state";
import { type Command, keymap } from "@codemirror/view";
import { t } from "../../i18n";
import { commandKeys } from "./command-keys";

const MONTHS: readonly (() => string)[] = [
  () => t("editeur-mois-janvier"),
  () => t("editeur-mois-fevrier"),
  () => t("editeur-mois-mars"),
  () => t("editeur-mois-avril"),
  () => t("editeur-mois-mai"),
  () => t("editeur-mois-juin"),
  () => t("editeur-mois-juillet"),
  () => t("editeur-mois-aout"),
  () => t("editeur-mois-septembre"),
  () => t("editeur-mois-octobre"),
  () => t("editeur-mois-novembre"),
  () => t("editeur-mois-decembre"),
];

/** La date en toutes lettres, comme on l'écrit en français ; le premier du mois s'écrit « 1er ». */
export function frenchLongDate(date: Date): string {
  const month = (MONTHS[date.getMonth()] as () => string)();
  const year = String(date.getFullYear());
  const day = date.getDate();
  return day === 1
    ? t("editeur-date-premier", { mois: month, annee: year })
    : t("editeur-date-longue", { jour: String(day), mois: month, annee: year });
}

/** Donne la date du jour ; remplacée dans les tests par une date fixe. */
export type Today = () => Date;

/** Insère la date du jour à la place de la sélection, curseur après elle. */
export const insertToday =
  (today: Today): Command =>
  (view) => {
    const text = frenchLongDate(today());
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
