// Les écrans qui prennent la zone de contenu à la place de la liste des notes : l'IN/OUT et l'Inbox, ouverts par leur
// entrée de la barre latérale. Ils reçoivent la même fenêtre ; l'un ferme l'autre (un clic sur l'autre entrée).
import type { Layout } from "../screens/layout";
import { createInOut, type InOut, type InOutDeps } from "./in-out";
import { createInbox, type Inbox, type InboxDeps } from "./inbox";

type Placed = "area" | "folders" | "editor" | "entry" | "picker";

export interface ContentScreensDeps
  extends Omit<InOutDeps, Placed | "backend">, Omit<InboxDeps, Placed | "backend" | "columns"> {
  readonly backend: InOutDeps["backend"] & InboxDeps["backend"];
  readonly layout: Pick<
    Layout,
    "mainArea" | "folders" | "editor" | "inOutButton" | "inboxButton" | "picker"
  >;
}

/** L'IN/OUT et l'Inbox, posés sur la fenêtre. */
export function createContentScreens(deps: ContentScreensDeps): { inOut: InOut; inbox: Inbox } {
  const { layout } = deps;
  const placed = { area: layout.mainArea, folders: layout.folders, editor: layout.editor };
  return {
    inOut: createInOut({ ...deps, ...placed, entry: layout.inOutButton, picker: layout.picker }),
    inbox: createInbox({ ...deps, ...placed, entry: layout.inboxButton }),
  };
}
