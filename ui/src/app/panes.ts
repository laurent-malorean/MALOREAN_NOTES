// L'éditeur de chaque colonne : branché sur les notes partagées, réglé comme les autres colonnes.
import type { Editor } from "../editor/editor";
import type { InboxPasteTarget } from "../editor/inbox-paste";
import { type Agenda12HostBackend, createAgenda12Host, hasAgenda12Backend } from "./agenda-12-host";
import { type CanvasHostBackend, createCanvasHost, hasCanvasBackend } from "./canvas-host";
import { type CrmHostBackend, createCrmHost, hasCrmBackend } from "./crm-host";
import { linkChooser } from "./link-chooser";
import type { LinkPickerBackend } from "./link-picker";
import { imageAddress } from "../editor/image-address";
import { linkEntry } from "../screens/link-entry";
import type { ColumnParts } from "../screens/columns-view";
import {
  createPane,
  type NotebookActions,
  type Pane,
  type PaneBackend,
  type PaneEvents,
  type PaneFavorites,
  type PaneTags,
  type RelatedNotes,
} from "../screens/note-pane";
import type { Layout } from "../screens/layout";
import type { SharedNotes } from "../screens/shared-notes";
import type { AnnotationsBackend, AnnotationsView } from "../screens/note-annotations";
import { askConfirmation } from "../components/assembled/confirmation";
import { t } from "../i18n";
import { folderOf } from "../state/folders";
import type * as Bridge from "../bridge";
import type { OpenColumns } from "./columns";
import type { Trash } from "./trash";
import type { Workspace } from "./workspace";

/** Ce que le champ d'étiquettes d'une colonne demande à Rust. */
type TagsBackend = Pick<typeof Bridge, "noteTags" | "changeNoteTags" | "listTags">;

/** Ce que la colonne demande à Rust pour souligner les liens ambigus. */
type LinkStatusBackend = Pick<typeof Bridge, "resolveLinks">;

export interface PanesDeps {
  readonly backend: PaneBackend &
    Partial<CanvasHostBackend> &
    Partial<CrmHostBackend> &
    Partial<Agenda12HostBackend> &
    Partial<LinkPickerBackend> &
    Partial<LinkStatusBackend> &
    Partial<TagsBackend> &
    Partial<AnnotationsBackend> & { readonly fileAddress: (path: string) => string };
  readonly shared: SharedNotes;
  readonly events: PaneEvents;
  /** Ce que fait une colonne d'un cahier de recherche : son « + », ses liens vers une entrée. */
  readonly notebook: NotebookActions;
  /** Les fenêtres de l'écran, dont se sert le canvas d'une colonne pour choisir et demander (fiche 0052). */
  readonly layout?: Pick<Layout, "picker" | "confirmation">;
  /** Les notes proches de chaque colonne : demandées ou non, et lues par Rust. */
  readonly related?: RelatedNotes;
  /** L'étoile de chaque colonne : son état, et ce que fait un clic. */
  readonly favorites?: PaneFavorites;
  /** Les colonnes et la corbeille, dont se sert l'agenda 12 d'une colonne pour ouvrir une note et placer un événement dans la corbeille (fiche 0104). */
  readonly columns?: Pick<OpenColumns, "openNote" | "activePane">;
  readonly trash?: Pick<Trash, "trashEvent">;
  /** L'espace de travail ouvert : son dossier, et ce qui se relit quand les étiquettes d'un contenu changent. */
  readonly workspace: Pick<Workspace, "path" | "refreshTags" | "refreshList">;
  /** L'élément coupé de l'Inbox, que ⌘V colle dans la note d'une colonne ; sans lui, coller ne prend rien dans l'Inbox. */
  readonly inbox?: InboxPasteTarget;
  /** L'affichage du panneau des annotations, pour toutes les notes ; sans lui, le panneau ne se masque pas. */
  readonly annotationsDisplay?: AnnotationsView["display"];
  /** Règle l'éditeur d'une nouvelle colonne comme ceux des autres : mode focus, caractères par page. */
  configure(editor: Editor): void;
}

/** L'adresse d'une image écrite dans la note `note` : une image relative est cherchée dans son dossier. */
export function imageIn(
  workspacePath: string,
  note: string | null,
  src: string,
  fileAddress: (path: string) => string,
): string {
  const folder = note === null ? "" : folderOf(note);
  return imageAddress(src, folder ? `${workspacePath}/${folder}` : workspacePath, fileAddress);
}

/** Ce que le canvas d'une colonne demande à l'application ; rien si les fenêtres ou le pont manquent. */
function canvasOf(deps: PanesDeps) {
  const { backend, layout } = deps;
  if (layout === undefined || !hasCanvasBackend(backend)) return {};
  return {
    canvas: createCanvasHost({ backend, picker: layout.picker, dialog: layout.confirmation }),
  };
}

/** Ce que le CRM d'une colonne demande à l'application ; rien si les fenêtres ou le pont manquent. */
function crmOf(deps: PanesDeps) {
  const { backend, layout } = deps;
  if (layout === undefined || !hasCrmBackend(backend)) return {};
  return { crm: createCrmHost({ backend, dialog: layout.confirmation, picker: layout.picker }) };
}

/** Ce que l'agenda 12 d'une colonne demande à l'application ; rien si les fenêtres, les colonnes ou le pont manquent. */
function agenda12Of({ backend, layout, columns, trash }: PanesDeps) {
  if (layout === undefined || columns === undefined || trash === undefined) return {};
  if (!hasAgenda12Backend(backend)) return {};
  return {
    agenda12: createAgenda12Host({ backend, dialog: layout.confirmation, columns, trash }),
  };
}

/** Ce que le menu des liens d'une colonne demande à Rust ; rien si le pont ne sait pas lister ce qu'on peut lier. */
function linksOf({ backend, layout, events }: PanesDeps) {
  const { listLinkable, resolveLinks } = backend;
  if (listLinkable === undefined || resolveLinks === undefined) return {};
  const row = linkEntry;
  const choose =
    layout &&
    linkChooser({ backend: { listLinkable }, picker: layout.picker, error: events.error });
  const resolve = (targets: readonly string[], from: string | null) =>
    resolveLinks(targets, from ?? undefined);
  return { links: { contents: listLinkable, row, choose, resolve } };
}

/** Ce que le champ d'étiquettes d'une colonne demande à l'application ; rien si le pont manque. */
function tagsOf(deps: PanesDeps): { tags?: PaneTags } {
  const { backend, workspace, events } = deps;
  const { noteTags, changeNoteTags, listTags } = backend;
  if (noteTags === undefined || changeNoteTags === undefined || listTags === undefined) return {};
  return {
    tags: {
      read: noteTags,
      change: changeNoteTags,
      suggestions: async () => (await listTags()).map(({ name, count }) => ({ name, count })),
      changed: () =>
        void Promise.all([workspace.refreshTags(), workspace.refreshList()]).catch(events.error),
    },
  };
}

/**
 * Ce que les annotations d'une colonne demandent à Rust et à l'application ; rien si le pont ne les a pas (pont partiel
 * des tests). « Abandonner ce texte ? » est une confirmation de la fenêtre, fermée si la carte n'est plus en modification.
 */
function annotationsOf({ backend, layout, annotationsDisplay }: PanesDeps): {
  annotations?: AnnotationsBackend;
  annotationsView?: Omit<AnnotationsView, "button">;
} {
  const { readAnnotations, annotateSelection, changeAnnotation, removeAnnotation } = backend;
  if (!(readAnnotations && annotateSelection && changeAnnotation && removeAnnotation)) return {};
  const dialog = layout?.confirmation;
  return {
    annotations: { readAnnotations, annotateSelection, changeAnnotation, removeAnnotation },
    annotationsView: {
      ...(annotationsDisplay === undefined ? {} : { display: annotationsDisplay }),
      ...(dialog === undefined ? {} : { confirmDiscard: (signal) => askDiscard(dialog, signal) }),
    },
  };
}

/** Demande s'il faut abandonner le texte tapé dans une carte d'annotation : vrai pour l'abandonner. */
function askDiscard(dialog: HTMLDialogElement, signal: AbortSignal): Promise<boolean> {
  return askConfirmation(dialog, {
    question: t("annotations-abandonner-question"),
    confirm: t("annotations-abandonner"),
    refuse: t("annotations-continuer"),
    signal,
  });
}

/** Ce qui pose l'éditeur d'une colonne qui vient d'apparaître. */
export function paneMaker(deps: PanesDeps): (parts: ColumnParts) => Pane {
  return (parts) => {
    const pane = createPane(parts, {
      backend: deps.backend,
      shared: deps.shared,
      events: deps.events,
      notebook: deps.notebook,
      related: deps.related,
      favorites: deps.favorites,
      ...canvasOf(deps),
      ...crmOf(deps),
      ...agenda12Of(deps),
      ...linksOf(deps),
      ...tagsOf(deps),
      ...annotationsOf(deps),
      ...(deps.inbox === undefined ? {} : { inbox: deps.inbox }),
      resolveImage: (src, note) =>
        imageIn(deps.workspace.path(), note, src, deps.backend.fileAddress),
    });
    deps.configure(pane.editor);
    return pane;
  };
}
