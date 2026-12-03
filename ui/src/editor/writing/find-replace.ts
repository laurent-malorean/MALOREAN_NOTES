// Rechercher et remplacer dans la note ouverte : le panneau de CodeMirror, en français.
import { openSearchPanel, search, searchKeymap, searchPanelOpen } from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import { type Command, EditorView, keymap } from "@codemirror/view";
import { reachable } from "../../components/base/reachable";
import { t } from "../../i18n";

/** Les textes du panneau de recherche, traduits : la phrase de CodeMirror (en anglais) et son texte du catalogue. */
const phrases = (): Readonly<Record<string, string>> => ({
  Find: t("editeur-recherche-rechercher"),
  Replace: t("commun-remplacer"),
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

/**
 * Les boutons et les cases du panneau, créés par CodeMirror sans `tabindex` : WebKit les sauterait à Tab (fiche 0166).
 * Après chaque mise à jour où le panneau est ouvert (il vient d'être créé, ou CodeMirror l'a refait), chacun entre dans
 * l'ordre de Tab ; les champs de texte y sont déjà.
 */
const panelReachable = EditorView.updateListener.of((update) => {
  if (!searchPanelOpen(update.state)) return;
  for (const control of update.view.dom.querySelectorAll<HTMLElement>(
    ".cm-search button, .cm-search input",
  ))
    reachable(control);
});

/** Cmd+F rechercher, Cmd+Alt+F remplacer, Cmd+G suivant, Échap fermer. */
export const findReplace = (): Extension[] => [
  search({ top: true }),
  panelReachable,
  EditorState.phrases.of(phrases()),
  keymap.of([{ key: "Mod-Alt-f", run: openReplacePanel }, ...searchKeymap]),
];
