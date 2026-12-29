// Assemblage (chargé par entry.ts, après le choix de la langue) : crée chaque partie de l'interface et les relie, sans logique (le fonctionnement vit sous app/, doc/developpement/code.md).
import * as bridge from "./bridge";
import { createClaudeParts } from "./app/claude-parts";
import { createOpenColumns } from "./app/columns";
import { connectAppMenu } from "./app/app-menu";
import { connectButtons } from "./app/buttons";
import { connectCommands } from "./app/commands";
import { connectColumnBars } from "./app/column-bars";
import { createCurrentScreen } from "./app/current-screen";
import { createDialogs } from "./app/dialogs";
import { createFoldMemory } from "./app/fold-memory";
import { createFavorites } from "./app/favorites";
import { createFolders } from "./app/folders";
import { createContentScreens } from "./app/content-screens";
import { followColumns } from "./app/follow-columns";
import { createLayoutMemory } from "./app/layout-memory";
import { createWorkspace } from "./app/workspace";
import { createWorkspaceContents } from "./app/workspace-contents";
import { createWorkspaces } from "./app/workspaces";
import { createMessages } from "./app/messages";
import { createNewContents } from "./app/new-contents";
import { createNoteActions } from "./app/note-actions";
import { paneMaker } from "./app/panes";
import { createAnnotationsDisplay } from "./app/annotations-display";
import { createRecentNotes } from "./app/recent-notes";
import { savingEvents } from "./app/saving";
import { start } from "./app/start";
import { screenActions } from "./app/screen-actions";
import { createSearch } from "./app/search";
import { connectSettings } from "./app/settings";
import { createTags } from "./app/tags";
import { createTrash } from "./app/trash";
import { createVoiceInput } from "./app/voice-input";
import { selectionMenu } from "./app/selection-menu";
import { connectWritingModes } from "./app/writing-modes";
import { createLayout } from "./screens/layout";
import { renderScreen, type ScreenActions } from "./screens/screen-view";
import { createSharedNotes } from "./screens/shared-notes";
import { connectWindowDisplay } from "./screens/window-display";
const layout = createLayout(document.querySelector<HTMLElement>("#app") as HTMLElement);
const messages = createMessages(layout.status, bridge.errorMessage);
const dialogs = createDialogs(layout.confirmation);
const { run } = messages;
const foldMemory = createFoldMemory(localStorage);
const screen = createCurrentScreen((s) => (renderScreen(layout, s, actions), foldMemory.save(s)));
const columns = createOpenColumns({
  ...{ container: layout.columns, outline: layout.outline, screen, newPane: (p) => newPane(p) },
  opened: () => (inOut.noteOpened(), inbox.noteOpened()),
  changed: (now) =>
    followColumns(now, {
      ...{ writing, layoutMemory, recent, menu, columnBars, claude, codex, voice, inOut, inbox },
    }),
  ...{ printNote: (path) => exporting.printNote(path), copyNote: (p) => exporting.copyNote(p) },
  ...{ copyMarkdown: (p) => exporting.copyMarkdown(p), showHistory: (p) => history.show(p) },
  renaming: { available: (p) => renaming.available(p), start: (p) => renaming.start(p) },
  ...{ run, command: (command) => commands[command]() },
});
const layoutMemory = createLayoutMemory({ backend: bridge, storage: localStorage });
const recent = createRecentNotes({ backend: bridge, screen, columns, storage: localStorage });
const search = createSearch({ ...messages, backend: bridge, screen, layout, columns });
const { meaning } = search;
const workspace = createWorkspace({
  ...{ backend: bridge, screen, columns, layout: layoutMemory, folds: foldMemory, recent },
  ...{ storage: localStorage, show: messages.show, run, search: search.search },
});
const folders = createFolders({
  ...{ backend: bridge, screen, columns },
  ...{ refreshList: workspace.refreshList, recent, list: layout.foldersList, run },
});
const trash = createTrash({
  ...{ backend: bridge, screen, columns, ask: dialogs.trash },
  ...{ refreshList: workspace.refreshList, refreshTags: workspace.refreshTags },
});
const tags = createTags({ backend: bridge, screen, columns, run });
const shared = createSharedNotes({
  ...{ backend: bridge, activity: (busy) => columnBars.saving(busy) },
  events: savingEvents({ columns, messages, workspace, recent }),
});
const voice = createVoiceInput({ ...messages, backend: bridge, columns, bar: layout.mainArea });
const writing = connectWritingModes(layout, { columns, storage: localStorage });
const settings = connectSettings(
  { documentElement: document.documentElement, ...layout },
  {
    ...{ ...messages, backend: bridge, columns, storage: localStorage },
    groups: () => [
      ...[templates, journal, reporting, workspace, meaning, voice, favorites, inOut, inbox],
      ...[mcp, ai],
    ],
  },
);
const base = { backend: bridge, screen, columns, workspace };
const { templates, journal, reporting } = createWorkspaceContents({
  ...{ ...base, storage: localStorage, picker: layout.picker, show: messages.show, run },
});
const notebooks = createNewContents({
  ...{ ...messages, ...base, dialog: layout.confirmation, storage: localStorage },
});
const { exporting, history, renaming } = createNoteActions({
  ...{ ...messages, backend: bridge, columns, recent, workspace, layout, storage: localStorage },
});
const { assistant, annotating } = selectionMenu({ ...messages, backend: bridge, columns, layout });
const { claude, codex, mcp, ai } = createClaudeParts({
  ...{ ...messages, backend: bridge, layout, workspace, columns, storage: localStorage },
  ...{ openNote: (path) => actions.open(path), dialog: layout.confirmation },
});
const workspaces = createWorkspaces({
  ...{ backend: bridge, screen, columns, workspace, picker: layout.picker, run },
  askName: dialogs.name,
  askRemoval: dialogs.removal,
});
const favorites = createFavorites({
  ...{ backend: bridge, screen, columns, workspace, settings, picker: layout.picker, run },
  ...{ open: (path) => actions.open(path), show: messages.show },
});
const { inOut, inbox } = createContentScreens({
  ...{ ...messages, backend: bridge, screen, settings, columns, layout, storage: localStorage },
  ...{ workspacePath: () => workspace.path(), open: (path) => actions.open(path) },
});
const annotationsDisplay = createAnnotationsDisplay({ backend: bridge, error: messages.error });
const newPane = paneMaker({
  ...{ backend: bridge, shared, workspace, related: meaning, layout, columns, trash },
  ...{ annotationsDisplay, inbox: inbox.pasteTarget },
  favorites: favorites.star,
  events: {
    ...{ openNote: (path) => actions.open(path), error: messages.error, show: messages.show },
    displayed: () => voice.refresh(),
    openLink: (title, inNewTab, from) => run(workspace.followLink(title, inNewTab, from)),
  },
  notebook: { ...notebooks, entries: bridge.listEntries, entriesIn: bridge.entriesInText },
  configure: (editor) => (writing.configure(editor), settings.configure(editor)),
});
const actions: ScreenActions = screenActions({
  ...{ backend: bridge, screen, columns, folders, workspace, trash, tags, recent },
  ...{ exporting, history, renaming, notebooks, settings, run },
});
connectButtons(layout, {
  ...{ ...messages, workspaces, search, trash, folders, actions, templates, screen, favorites },
  ...{ inOut, inbox },
});
const win = connectWindowDisplay(layout, { ...messages, window: bridge, storage: localStorage });
const commands = connectCommands({
  ...{ backend: bridge, screen, columns, writing, window: win, run },
  ...{ picker: layout.picker, searchField: layout.searchField, exporting, assistant, annotating },
  ...{ annotationsDisplay, claude, codex, notebooks, reporting, meaning, voice },
  ...{ workspace, workspaces, templates, journal, folders, trash, settings, tags, recent, history },
});
const columnBars = connectColumnBars(layout, { columns, run });
const menu = connectAppMenu({ backend: bridge, actions: commands, assistant, ...messages });
void start({ messages, bridge, screen, columns, templates, workspace, journal, settings });
if (__ESSAI__) void import("./essai").then((e) => e.start({ bridge, actions, workspace, columns }));
