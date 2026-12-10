// L'IN/OUT (spécification `doc/specs/in-out.md`) : l'entrée « IN/OUT » de la barre latérale ouvre l'écran sur la zone de
// contenu, ou les réglages sur la catégorie « IN/OUT » tant qu'il n'est pas activé ; l'écran se ferme quand une note
// s'ouvre. Ajouter, modifier et supprimer passent par Rust, qui garde les règles ; l'écran relit ensuite. Une réponse
// arrivée après un autre choix, une fermeture ou un changement d'espace de travail est ignorée.
import type * as Bridge from "../bridge";
import type { InOrOutDraftItem, InOrOutItem, InOrOutKindItem, InOutItem } from "../bridge";
import { t } from "../i18n";
import { renderInOut, type InOutViewActions } from "../screens/in-out-view";
import { openInOrOutWindow } from "../screens/in-out-window";
import { loadingInOutGroup } from "../screens/in-out-setting";
import {
  type ListFilter,
  loadPeriod,
  type PeriodChoice,
  periodItem,
  savePeriod,
} from "../state/in-out";
import { IN_OUT_CATEGORY } from "../state/settings-categories";
import type { PreferenceStorage } from "../state/focus-preference";
import type { ActionWindow } from "../components/assembled/action-window";
import type { CurrentScreen } from "./current-screen";
import { chooseLinkable } from "./link-picker";
import type { MessageAction } from "./messages";
import type { AppSettings } from "./settings";

export interface InOutDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "inOutSettings"
    | "setInOutSettings"
    | "readInOut"
    | "addInOrOut"
    | "changeInOrOut"
    | "deleteInOrOut"
    | "restoreNote"
    | "listLinkable"
  >;
  readonly screen: Pick<CurrentScreen, "get">;
  readonly settings: Pick<AppSettings, "openCategory">;
  /** La zone de contenu, où l'écran se pose au-dessus des colonnes. */
  readonly editor: HTMLElement;
  /** L'entrée « IN/OUT » de la barre latérale, marquée tant que l'écran est montré. */
  readonly entry: HTMLElement;
  /** La fenêtre de choix au clavier, où l'on choisit la note liée. */
  readonly picker: HTMLDialogElement;
  readonly storage: PreferenceStorage;
  /** Ouvre une note dans la colonne active, comme un clic sur la liste des notes. */
  open(path: string): void;
  show(message: string, kind?: "success", action?: MessageAction): void;
  error(error: unknown): void;
  run(action: Promise<unknown>): void;
}

export interface InOut {
  /** Un clic sur l'entrée « IN/OUT » : l'écran, ou les réglages s'il n'est pas activé. */
  open(): Promise<void>;
  /** Les colonnes ont changé (une note s'ouvre) : l'écran se ferme, une ouverture en route est abandonnée. */
  follow(): void;
  /** La catégorie « IN/OUT » des réglages ; rien sans espace de travail ouvert. */
  settingsGroups(): HTMLElement[];
}

/** Le nom de l'espace de travail ouvert, `null` sans espace. */
function workspaceOf(screen: Pick<CurrentScreen, "get">): string | null {
  const now = screen.get();
  return now.kind === "workspace" ? now.workspace.name : null;
}

class InOutScreen implements InOut {
  private element: HTMLElement | null = null;
  private item: InOutItem | null = null;
  private period: PeriodChoice;
  private filter: ListFilter = "all";
  /** Chaque lecture et chaque ouverture reçoit un numéro : seule la réponse de la dernière est montrée. */
  private asked = 0;
  private shownIn: string | null = null;
  private window: ActionWindow | null = null;

  constructor(private readonly deps: InOutDeps) {
    this.period = loadPeriod(deps.storage);
  }

  async open(): Promise<void> {
    const workspace = workspaceOf(this.deps.screen);
    if (workspace === null) return;
    const asked = ++this.asked;
    const settings = await this.deps.backend.inOutSettings();
    if (asked !== this.asked || workspaceOf(this.deps.screen) !== workspace) return;
    if (!settings.active) return this.deps.settings.openCategory(IN_OUT_CATEGORY.id);
    this.shownIn = workspace;
    await this.reload();
  }

  follow(): void {
    // Une ouverture encore en route est abandonnée aussi : sa réponse ne doit pas recouvrir la note qui s'ouvre.
    this.close();
  }

  settingsGroups(): HTMLElement[] {
    if (workspaceOf(this.deps.screen) === null) return [];
    const { backend } = this.deps;
    const current = backend.inOutSettings();
    this.deps.run(current);
    return [
      loadingInOutGroup(current, async (next) => {
        try {
          await backend.setInOutSettings(next);
        } catch {
          return false;
        }
        if (this.isShown())
          this.deps.run(next.active ? this.reload() : Promise.resolve(this.close()));
        return true;
      }),
    ];
  }

  private isShown(): boolean {
    return this.element !== null && !this.element.hidden;
  }

  private close(): void {
    this.asked++;
    this.shownIn = null;
    this.window?.close();
    if (this.element !== null) this.element.hidden = true;
    this.deps.entry.removeAttribute("aria-current");
  }

  /** Relit l'IN/OUT de la période choisie et le montre, si rien n'a changé entre-temps. */
  private async reload(): Promise<void> {
    const workspace = this.shownIn;
    if (workspace === null) return;
    const asked = ++this.asked;
    const item = await this.deps.backend.readInOut(periodItem(this.period));
    if (asked !== this.asked || this.shownIn !== workspace) return;
    if (workspaceOf(this.deps.screen) !== workspace) return this.close();
    this.item = item;
    this.render();
  }

  private render(): void {
    if (this.item === null) return;
    if (this.element === null) {
      this.element = document.createElement("section");
      this.element.className = "in-out-screen";
      this.element.setAttribute("aria-label", t("commun-type-in-out"));
      this.deps.editor.append(this.element);
    }
    this.element.hidden = false;
    this.deps.entry.setAttribute("aria-current", "page");
    renderInOut(
      this.element,
      { item: this.item, period: this.period, filter: this.filter },
      this.actions,
    );
  }

  private readonly actions: InOutViewActions = {
    choosePeriod: (choice) => {
      this.period = choice;
      savePeriod(this.deps.storage, choice);
      this.deps.run(this.reload());
    },
    chooseFilter: (filter) => {
      this.filter = filter;
      this.render();
    },
    add: (kind) => this.edit(kind, null),
    edit: (entry) => this.edit(entry.kind, entry),
    openFile: (path) => this.deps.open(path),
  };

  /** Ouvre la fenêtre d'ajout (`entry` vide) ou de modification. */
  private edit(kind: InOrOutKindItem, entry: InOrOutItem | null): void {
    const item = this.item;
    const workspace = this.shownIn;
    if (item === null || workspace === null) return;
    this.window?.close();
    this.window = openInOrOutWindow(
      {
        kind,
        entry,
        currentYear: item.currentYear,
        currentMonth: item.currentMonth,
        weights: item.weights,
      },
      {
        save: (draft) => this.save(workspace, entry, draft),
        remove: () => {
          if (entry !== null) this.deps.run(this.remove(workspace, entry));
        },
        chooseNote: async () =>
          (await chooseLinkable(this.deps.backend, this.deps.picker))?.link ?? null,
        closed: () => (this.window = null),
      },
    );
  }

  /** Écrit l'IN ou l'OUT ; une erreur est montrée et la fenêtre reste ouverte. */
  private async save(workspace: string, entry: InOrOutItem | null, draft: InOrOutDraftItem) {
    try {
      if (entry === null) await this.deps.backend.addInOrOut(draft);
      else await this.deps.backend.changeInOrOut(entry.path, draft);
    } catch (error) {
      if (this.shownIn === workspace) this.deps.error(error);
      return false;
    }
    if (this.shownIn === workspace) this.deps.run(this.reload());
    return true;
  }

  /** Met l'IN ou l'OUT à la corbeille ; le bandeau « Annuler » le remet. */
  private async remove(workspace: string, entry: InOrOutItem): Promise<void> {
    const trashed = await this.deps.backend.deleteInOrOut(entry.path);
    if (this.shownIn !== workspace) return;
    this.deps.show(t("in-out-supprime", { titre: entry.title }), "success", {
      label: t("commun-annuler"),
      run: async () => {
        await this.deps.backend.restoreNote(trashed);
        if (this.shownIn === workspace) await this.reload();
      },
    });
    await this.reload();
  }
}

/** L'IN/OUT de l'application. */
export function createInOut(deps: InOutDeps): InOut {
  return new InOutScreen(deps);
}
