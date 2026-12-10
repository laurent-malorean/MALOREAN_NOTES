// Colonnes et onglets : leur état, l'éditeur de chaque colonne, et ce qui suit chaque changement.
import { type ColumnParts, type ColumnsHandlers, createColumnsView } from "../screens/columns-view";
import type { NoteRenaming } from "../screens/note-menu";
import type { Pane } from "../screens/note-pane";
import {
  activeNote,
  columnActivated,
  type Columns,
  columnSplit,
  columnTabsClosed,
  columnsResized,
  columnsStarted,
  columnWalked,
  noteFollowed,
  noteOpened,
  noteShown,
  otherTabsClosed,
  shownNote,
  tabActivated,
  tabClosed,
  tabDropped,
  tabPlaced,
  titlesKnown,
} from "../state/columns";
import type { CommandId } from "../state/commands";
import { noteSelected, type Screen, selectedNote } from "../state/screen";
import { type NotePosition, type TrailStep, trailTarget } from "../state/trail";
import type { CurrentScreen } from "./current-screen";

export interface ColumnsDeps {
  /** La zone des colonnes d'édition. */
  readonly container: HTMLElement;
  /** La place du plan, que seul l'éditeur de la colonne active dessine. */
  readonly outline: HTMLElement;
  readonly screen: CurrentScreen;
  /** L'éditeur d'une colonne qui vient d'apparaître. */
  newPane(parts: ColumnParts): Pane;
  /** Les colonnes ont changé : la colonne active est peut-être une autre ; voici leur état. */
  changed(columns: Columns): void;
  /** Une note est demandée (liste, recherche, lien, favoris), même si elle est déjà montrée. */
  opened?(path: string): void;
  /** Ouvrir la fenêtre d'impression sur une note (menu d'un onglet). */
  printNote(path: string): void;
  /** Copier une note en texte mis en forme (menu d'un onglet). */
  copyNote(path: string): void;
  /** Copier le texte Markdown d'une note (menu d'un onglet). */
  copyMarkdown(path: string): void;
  /** Ouvrir l'historique d'une note (menu d'un onglet). */
  showHistory(path: string): void;
  /** Renommer une note par le menu de son onglet ; sans lui, le menu n'a pas « Renommer… ». */
  readonly renaming?: NoteRenaming;
  /** Lance une commande (celle d'un bouton de la barre de mise en forme d'une colonne). */
  command(command: CommandId): void;
  run(action: Promise<unknown>): void;
}

export interface OpenColumns {
  /** L'état des colonnes tel qu'il est maintenant. */
  current(): Columns;
  /** Les colonnes passent à cet état : l'écran suit, et chaque colonne montre sa note. */
  change(next: Columns): Promise<void>;
  /** Passe à l'état que `next` tire de l'état présent. */
  update(next: (now: Columns) => Columns): Promise<void>;
  /** Les colonnes changent une fois ce qui est tapé enregistré : une note qui change de colonne s'y lit à jour. */
  changeFlushed(next: () => Columns): Promise<void>;
  /** Divise la colonne active, ce qui est tapé étant enregistré. */
  split(): Promise<void>;
  /** Enregistre tout de suite ce qui est tapé, dans toutes les colonnes. */
  flushAll(): Promise<void>;
  /** Enregistre ce qui est tapé ; rend le chemin de la note, que l'enregistrement a pu renommer. */
  flushedPath(path: string): Promise<string>;
  activePane(): Pane;
  /** L'éditeur de chaque colonne, par identifiant de colonne. */
  panes(): ReadonlyMap<number, Pane>;
  /** Les colonnes qui montraient des notes parties à la corbeille n'enregistrent plus rien. */
  forget(gone: (path: string) => boolean): void;
  /** L'onglet actif de la colonne active montre cette note à la place de la sienne. */
  showNote(path: string | null): Promise<void>;
  /** Ouvre une note dans un nouvel onglet de la colonne active, ou retrouve le sien. */
  openNote(path: string): Promise<void>;
  /** Suit un lien : l'onglet actif de la colonne active montre la note, la sienne entre dans son parcours. */
  followNote(path: string): Promise<void>;
  /**
   * L'onglet actif de la colonne revient à la note précédente de son parcours (`-1`) ou repart
   * vers la suivante (`1`), montrée à la position où on l'avait quittée, prête à la frappe.
   */
  walk(columnId: number, step: TrailStep): Promise<void>;
}

interface ColumnsState {
  columns: Columns;
  /** L'éditeur qui dessine le plan. */
  outlineOwner: Pane | null;
  readonly panes: Map<number, Pane>;
}

/** Le titre d'une note tel que l'écran le connaît déjà : dans la liste ou dans les résultats de la recherche. */
function listedTitle(screen: Screen, path: string): string | undefined {
  if (screen.kind !== "workspace") return undefined;
  const listed = screen.notes.find((note) => note.path === path);
  return (listed ?? screen.search?.results?.find((note) => note.path === path))?.title;
}

/** Le plan passe à l'éditeur de la colonne active. */
function moveOutline(state: ColumnsState, outline: HTMLElement) {
  const active = state.panes.get(state.columns.active) as Pane;
  if (state.outlineOwner === active) return;
  state.outlineOwner?.editor.setOutline(null);
  active.editor.setOutline(outline);
  state.outlineOwner = active;
}

/** Où l'on en est dans la note que montre la colonne. */
function positionIn(state: ColumnsState, columnId: number): NotePosition {
  return (state.panes.get(columnId) as Pane).editor.position();
}

/** Le pas dans le parcours de l'onglet actif de la colonne : la note montrée à sa position. */
async function walk(state: ColumnsState, open: OpenColumns, columnId: number, step: TrailStep) {
  const column = state.columns.list.find((c) => c.id === columnId);
  const tab = column?.tabs.find((t) => t.id === column.activeTab);
  const target = tab === undefined ? null : trailTarget(tab, step);
  if (target === null) return;
  await open.change(columnWalked(state.columns, columnId, step, positionIn(state, columnId)));
  const { editor } = state.panes.get(columnId) as Pane;
  if (target.position !== null) editor.restore(target.position);
  // Comme avant d'avoir quitté la note : on reprend la frappe là où était le curseur.
  editor.focus();
}

/** Ce que l'écran des colonnes demande, traduit en changements d'état. */
function viewHandlers(state: ColumnsState, deps: ColumnsDeps, open: OpenColumns): ColumnsHandlers {
  const update = (next: (now: Columns) => Columns) => deps.run(open.update(next));
  return {
    created: (id, parts) => state.panes.set(id, deps.newPane(parts)),
    removed: (id) => {
      const pane = state.panes.get(id) as Pane;
      if (state.outlineOwner === pane) state.outlineOwner = null;
      pane.destroy();
      state.panes.delete(id);
    },
    activate: (id) => {
      if (id !== state.columns.active) update((now) => columnActivated(now, id));
    },
    activateTab: (tabId) => update((now) => tabActivated(now, tabId)),
    closeTab: (tabId) => update((now) => tabClosed(now, tabId)),
    closeOtherTabs: (tabId) => update((now) => otherTabsClosed(now, tabId)),
    closeColumnTabs: (tabId) => update((now) => columnTabsClosed(now, tabId)),
    placeTab: (tabId, placement) => update((now) => tabPlaced(now, tabId, placement)),
    printNote: (path) => deps.printNote(path),
    copyNote: (path) => deps.copyNote(path),
    copyMarkdown: (path) => deps.copyMarkdown(path),
    showHistory: (path) => deps.showHistory(path),
    renaming: deps.renaming,
    dropTab: (tabId, drop) =>
      deps.run(open.changeFlushed(() => tabDropped(state.columns, tabId, drop))),
    command: (command) => deps.command(command),
    split: () => deps.run(open.split()),
    resize: (divider, delta) => update((now) => columnsResized(now, divider, delta)),
  };
}

export function createOpenColumns(deps: ColumnsDeps): OpenColumns {
  const state: ColumnsState = { columns: columnsStarted, outlineOwner: null, panes: new Map() };
  const flushAll = async () => {
    await Promise.all([...state.panes.values()].map((pane) => pane.flush()));
  };
  const change = async (next: Columns) => {
    const known = deps.screen.get();
    state.columns = titlesKnown(next, (path) => listedTitle(known, path));
    view.render(state.columns);
    deps.changed(state.columns);
    moveOutline(state, deps.outline);
    const screen = deps.screen.get();
    const active = activeNote(state.columns);
    if (selectedNote(screen) !== active) deps.screen.show(noteSelected(screen, active));
    await Promise.all(
      state.columns.list.map((column) =>
        (state.panes.get(column.id) as Pane).load(shownNote(column)),
      ),
    );
  };
  const changeFlushed = async (next: () => Columns) => {
    await flushAll();
    await change(next());
  };
  const open: OpenColumns = {
    current: () => state.columns,
    change,
    update: (next) => change(next(state.columns)),
    changeFlushed,
    split: () => changeFlushed(() => columnSplit(state.columns)),
    flushAll,
    flushedPath: async (path) => {
      const showing = [...state.panes.values()].find((pane) => pane.note() === path);
      await flushAll();
      return showing?.note() ?? path;
    },
    activePane: () => state.panes.get(state.columns.active) as Pane,
    panes: () => state.panes,
    forget: (gone) =>
      state.panes.forEach((pane) => {
        const note = pane.note();
        if (note !== null && gone(note)) pane.forget();
      }),
    showNote: (path) => {
      if (path !== null) deps.opened?.(path);
      return change(noteShown(state.columns, path, positionIn(state, state.columns.active)));
    },
    openNote: (path) => (deps.opened?.(path), change(noteOpened(state.columns, path))),
    followNote: (path) => {
      deps.opened?.(path);
      return change(noteFollowed(state.columns, path, positionIn(state, state.columns.active)));
    },
    walk: (columnId, step) => walk(state, open, columnId, step),
  };
  const view = createColumnsView(deps.container, viewHandlers(state, deps, open));
  return open;
}
