// Boutons de la fenêtre et champ de recherche : chacun lance l'action du module de son domaine.
import type { Layout } from "../screens/layout";
import { connectNewContentMenu } from "../screens/new-content-menu";
import { connectSearchField } from "../components/base/search-field";
import { connectSearchWindow } from "../screens/search-window";
import { connectWorkspaceSwitcher } from "../screens/workspace-switcher";
import { type NewContentMenuDeps, newContentEntries } from "./new-content-menu";
import type { Workspaces } from "./workspaces";

export interface ButtonsDeps {
  readonly screen: NewContentMenuDeps["screen"];
  /** La note depuis un modèle, que le menu de création propose. */
  readonly templates: NewContentMenuDeps["templates"];
  readonly workspaces: Pick<Workspaces, "add" | "menu">;
  readonly search: { type(query: string): void };
  readonly trash: { show(): Promise<void> };
  /** La note des favoris, que l'entrée « Favoris » ouvre. */
  readonly favorites: { open(): Promise<void> };
  /** L'écran de l'IN/OUT, que l'entrée « IN/OUT » ouvre. */
  readonly inOut: { open(): Promise<void> };
  /** L'écran de l'Inbox, que l'entrée « Inbox » ouvre. */
  readonly inbox: { open(): Promise<void> };
  readonly folders: { startCreation(): void };
  /** La fenêtre de recherche se ferme par ce qu'on lui demande ici ; le menu de création crée par là. */
  readonly actions: { closeSearch(): void } & NewContentMenuDeps["actions"];
  error(error: unknown): void;
  run(action: Promise<unknown>): void;
}

type ButtonsLayout = Pick<
  Layout,
  | "addButton"
  | "workspaceSwitcher"
  | "newContentButton"
  | "searchField"
  | "searchWindow"
  | "searchClose"
  | "trashButton"
  | "favoritesButton"
  | "inOutButton"
  | "inboxButton"
  | "newFolderButton"
>;

/** Branche chaque bouton de la fenêtre sur son action. */
export function connectButtons(layout: ButtonsLayout, deps: ButtonsDeps): void {
  const { workspaces, run } = deps;
  layout.addButton.addEventListener("click", () => run(workspaces.add()));
  connectWorkspaceSwitcher(layout.workspaceSwitcher, workspaces.menu, deps.error);
  connectNewContentMenu(layout.newContentButton, {
    entries: () => newContentEntries(deps),
  });
  connectSearchField(layout.searchField, deps.search.type);
  connectSearchWindow(layout, deps.actions.closeSearch);
  layout.favoritesButton.addEventListener("click", () => run(deps.favorites.open()));
  layout.inOutButton.addEventListener("click", () => run(deps.inOut.open()));
  layout.inboxButton.addEventListener("click", () => run(deps.inbox.open()));
  layout.trashButton.addEventListener("click", () => run(deps.trash.show()));
  layout.newFolderButton.addEventListener("click", deps.folders.startCreation);
}
