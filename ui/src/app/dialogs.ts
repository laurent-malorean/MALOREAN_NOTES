// Les questions que l'application pose dans la fenêtre des confirmations : placer dans la corbeille,
// nommer, retirer un espace de travail ; chacune est liée à la fenêtre, que les modules qui demandent ne connaissent pas.
import { askTrash, askWorkspaceRemoval } from "../components/assembled/confirmation";
import { askName, type NamePromptOptions } from "../screens/name-prompt";

export interface Dialogs {
  /** Demande avant de placer `name` dans la corbeille ; `fiches` : les fiches CRM qui partent avec. */
  trash(name: string, fiches?: number): Promise<boolean>;
  /** Demande un nom ; `null` si l'on renonce. */
  name(options: NamePromptOptions): Promise<string | null>;
  /** Demande avant de retirer l'espace de travail `name` de la liste. */
  removal(name: string): Promise<boolean>;
}

/** Les questions de l'application, posées dans la fenêtre `dialog`. */
export function createDialogs(dialog: HTMLDialogElement): Dialogs {
  return {
    trash: (name, fiches) => askTrash(dialog, name, fiches),
    name: (options) => askName(dialog, options),
    removal: (name) => askWorkspaceRemoval(dialog, name),
  };
}
