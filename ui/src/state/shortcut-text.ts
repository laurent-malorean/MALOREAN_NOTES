// Un raccourci tel qu'on le lit à l'écran (fiche 0122) : il s'écrit `Cmd+Maj+N` dans les préférences, dans la liste des
// commandes et pour la barre des menus (format gardé, indépendant de la langue) ; seul le nom de la touche Majuscule
// change avec la langue de l'interface (« Maj », « Shift »).
import { t } from "../i18n";

/** Le raccourci écrit `Cmd+Maj+N`, avec la touche Majuscule dite dans la langue de l'interface. */
export function shortcutText(shortcut: string): string {
  return shortcut
    .split("+")
    .map((part) => (part === "Maj" ? t("commun-touche-maj") : part))
    .join("+");
}
