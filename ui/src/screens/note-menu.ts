// Ouvrir une note depuis une liste : le clic, le Cmd+clic, et le menu du clic droit (où l'ouvrir,
// ou la fermer), dans la liste ou sur un onglet.
import { t } from "../i18n";
import type { Placement } from "../state/columns";
import type { MenuEntry } from "../components/assembled/context-menu";

/** Ce que le menu d'un onglet ajoute à « Fermer » : fermer les autres onglets de la colonne, ou tous. */
export interface TabClosing {
  /** Fermer les autres onglets de la colonne. */
  others(): void;
  /** Fermer tous les onglets de la colonne. */
  all(): void;
  /** L'onglet est seul dans sa colonne : « Fermer les autres » est grisé. */
  readonly alone: boolean;
}

/** Ce que le menu d'une note peut demander. */
export interface NoteMenuActions {
  /** Ouvrir la note à cet emplacement. */
  place(placement: Placement): void;
  /** Fermer l'onglet de la note. */
  close(): void;
  /** « Fermer les autres » et « Fermer tout » ; absent hors d'un onglet (liste des notes, résultats de recherche). */
  closing?: TabClosing;
  /** Renommer la note ; absent quand elle ne se renomme pas par son menu (une fiche de CRM). */
  rename?(): void;
}

/** Le choix « Copier en texte mis en forme », dans le menu d'une note et celui d'un onglet. */
export const copyLabel = () => t("commun-copier-en-texte-mis-en-forme");
/** Le choix « Copier en Markdown », juste après. */
export const markdownCopyLabel = () => t("commun-copier-en-markdown");
/** Le choix « Historique… », qui ouvre l'historique des versions de la note. */
export const historyLabel = () => t("commun-historique-ellipse");

/** Le choix « Renommer… », qui ouvre la fenêtre du nouveau titre de la note. */
export const renameLabel = () => t("menus-note-renommer");

/** Ce que demande « Renommer… » à l'application : la note s'y prête-t-elle, puis la renommer. */
export interface NoteRenaming {
  available(path: string): Promise<boolean>;
  start(path: string): void;
}

/**
 * Ouvre le menu de la note `path` : `show` reçoit de quoi la renommer si l'application le permet (une
 * fiche de CRM n'a pas ce choix), sinon rien. Sans `renaming`, `show` est appelé tout de suite.
 */
export function withRename(
  path: string,
  renaming: NoteRenaming | undefined,
  show: (rename: (() => void) | undefined) => void,
): void {
  if (renaming === undefined) return show(undefined);
  renaming
    .available(path)
    .catch(() => false)
    .then((offered) => show(offered ? () => renaming.start(path) : undefined));
}

/** « Fermer les autres » (grisé pour un onglet seul) et « Fermer tout », juste sous « Fermer ». */
function tabClosingEntries(closing: TabClosing): MenuEntry[] {
  return [
    {
      label: t("menus-note-fermer-les-autres"),
      icon: "close",
      disabled: closing.alone,
      run: () => closing.others(),
    },
    { label: t("menus-note-fermer-tout"), icon: "close", run: () => closing.all() },
  ];
}

/** Les choix du menu d'une note, dans l'ordre. */
export function noteMenu(actions: NoteMenuActions): MenuEntry[] {
  return [
    {
      label: t("menus-note-ouvrir-dans-un-nouvel-onglet"),
      icon: "new-tab",
      run: () => actions.place("newTab"),
    },
    { label: t("menus-note-ouvrir-a-gauche"), icon: "open-left", run: () => actions.place("left") },
    {
      label: t("menus-note-ouvrir-a-droite"),
      icon: "open-right",
      run: () => actions.place("right"),
    },
    { label: t("commun-fermer"), icon: "close", run: () => actions.close() },
    ...(actions.closing ? tabClosingEntries(actions.closing) : []),
    ...(actions.rename
      ? [{ label: renameLabel(), icon: "edit" as const, run: () => actions.rename?.() }]
      : []),
  ];
}

/** Ce qu'un clic sur une note peut demander. */
export interface NoteOpening {
  /** Ouvre la note ; `node`, pour une carte mentale, est le chemin du nœud à y choisir. */
  readonly open: (path: string, node?: string | null) => void;
  readonly place: (path: string, placement: Placement) => void;
}

/** Un clic sur l'élément ouvre la note ; un Cmd+clic l'ouvre dans un nouvel onglet. */
export function openOnClick(
  element: HTMLElement,
  path: string,
  actions: NoteOpening,
  node: string | null = null,
): void {
  element.addEventListener("click", (event) => {
    if (event.metaKey) actions.place(path, "newTab");
    else actions.open(path, node);
  });
}
