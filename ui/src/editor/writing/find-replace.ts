// Rechercher et remplacer dans la note ouverte : le panneau de CodeMirror, en français.
import { openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import { type Command, keymap } from "@codemirror/view";
import { t } from "../../i18n";

/** Les textes du panneau de recherche, traduits : la phrase de CodeMirror (en anglais) et son texte du catalogue. */
const phrases = (): Readonly<Record<string, string>> => ({
  Find: t("editeur-recherche-rechercher"),
  Replace: t("editeur-recherche-remplacer"),
  next: t("editeur-recherche-suivant"),
  previous: t("editeur-recherche-precedent"),
  all: t("editeur-recherche-tout"),
  "match case": t("editeur-recherche-casse"),
  regexp: t("editeur-recherche-expression"),
  "by word": t("editeur-recherche-mot-entier"),
  replace: t("editeur-recherche-remplacer-un"),
  "replace all": t("editeur-recherche-remplacer-tout"),
  close: t("editeur-recherche-fermer"),
  "current match": t("editeur-recherche-en-cours"),
  "replaced $ matches": t("editeur-recherche-remplacees"),
  "replaced match on line $": t("editeur-recherche-remplacee-ligne"),
  "on line": t("editeur-recherche-a-la-ligne"),
  "Go to line": t("editeur-recherche-aller-ligne"),
  go: t("editeur-recherche-aller"),
});

/** Ouvre le panneau, le curseur dans le champ de remplacement. */
export const openReplacePanel: Command = (view) => {
  openSearchPanel(view);
  // Stryker disable next-line OptionalChaining: le panneau vient d'être ouvert ; TypeScript exige le cas contraire.
  view.dom.querySelector<HTMLInputElement>(".cm-search input[name=replace]")?.focus();
  return true;
};

/** Cmd+F rechercher, Cmd+Alt+F remplacer, Cmd+G suivant, Échap fermer. */
export const findReplace = (): Extension[] => [
  search({ top: true }),
  EditorState.phrases.of(phrases()),
  keymap.of([{ key: "Mod-Alt-f", run: openReplacePanel }, ...searchKeymap]),
];
