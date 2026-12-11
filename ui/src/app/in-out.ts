// L'IN/OUT (spécification `doc/specs/in-out.md`) : l'entrée « IN/OUT » de la barre latérale ouvre l'écran sur la zone de
// contenu, ou les réglages sur la catégorie « IN/OUT » tant qu'il n'est pas activé ; l'écran se ferme quand une note
// s'ouvre. Tant qu'il est montré, la liste des notes s'efface et seule l'entrée « IN/OUT » est en évidence ; un clic
// sur Favoris, l'Inbox, Récentes, un dossier, une étiquette ou la corbeille le ferme. Des colonnes relues sans qu'une autre note
// soit montrée (le fichier d'un IN écrit, puis relu du disque) le laissent ouvert. Ajouter, modifier et supprimer passent par Rust, qui garde les règles ; l'écran relit ensuite. Une réponse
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
import type { Columns } from "../state/columns";
import { IN_OUT_CATEGORY } from "../state/settings-categories";
import type { PreferenceStorage } from "../state/focus-preference";
import type { ActionWindow } from "../components/assembled/action-window";
import { ContentScreen, type ContentScreenDeps, workspaceOf } from "./content-screen";
import { chooseLinkable } from "./link-picker";
import type { MessageAction, MessageKind } from "./messages";

export interface InOutDeps extends ContentScreenDeps {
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
  /** La fenêtre de choix au clavier, où l'on choisit la note liée. */
  readonly picker: HTMLDialogElement;
  readonly storage: PreferenceStorage;
  /** Ouvre une note dans la colonne active, comme un clic sur la liste des notes. */
  open(path: string): void;
  show(message: string, kind?: MessageKind, action?: MessageAction): void;
  error(error: unknown): void;
  run(action: Promise<unknown>): void;
}

export interface InOut {
  /** Un clic sur l'entrée « IN/OUT » : l'écran, ou les réglages s'il n'est pas activé. */
  open(): Promise<void>;
  /**
   * Les colonnes ont changé : si elles montrent une autre note (une note s'ouvre), l'écran se ferme et une ouverture en
   * route est abandonnée.
   */
  follow(columns: Columns): void;
  /** Une note est demandée, même celle déjà montrée sous l'écran : l'écran se ferme. */
  noteOpened(): void;
  /** La catégorie « IN/OUT » des réglages ; rien sans espace de travail ouvert. */
  settingsGroups(): HTMLElement[];
}

class InOutScreen implements InOut {
  private element: HTMLElement | null = null;
  private item: InOutItem | null = null;
  private period: PeriodChoice;
  private filter: ListFilter = "all";
  private window: ActionWindow | null = null;
  private readonly contentScreen: ContentScreen;

  constructor(private readonly deps: InOutDeps) {
    this.period = loadPeriod(deps.storage);
    this.contentScreen = new ContentScreen(deps, {
      category: IN_OUT_CATEGORY.id,
      active: async () => (await deps.backend.inOutSettings()).active,
      reload: () => this.reload(),
      closed: () => this.window?.close(),
    });
  }

  async open(): Promise<void> {
    await this.contentScreen.open();
  }

  follow(columns: Columns): void {
    this.contentScreen.follow(columns);
  }

  noteOpened(): void {
    this.contentScreen.close();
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
        if (this.contentScreen.isShown())
          this.deps.run(next.active ? this.reload() : Promise.resolve(this.contentScreen.close()));
        return true;
      }),
    ];
  }

  /** Relit l'IN/OUT de la période choisie et le montre, si rien n'a changé entre-temps. */
  private async reload(): Promise<void> {
    const item = await this.contentScreen.read(() =>
      this.deps.backend.readInOut(periodItem(this.period)),
    );
    if (item === null) return;
    this.item = item;
    this.render();
  }

  private render(): void {
    if (this.item === null) return;
    if (this.element === null) {
      this.element = document.createElement("section");
      this.element.className = "in-out-screen";
      this.element.setAttribute("aria-label", t("commun-type-in-out"));
    }
    this.contentScreen.show(this.element);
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
    const workspace = this.contentScreen.shownIn();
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
      if (this.contentScreen.shownIn() === workspace) this.deps.error(error);
      return false;
    }
    if (this.contentScreen.shownIn() === workspace) this.deps.run(this.reload());
    return true;
  }

  /** Met l'IN ou l'OUT à la corbeille ; le bandeau « Annuler » le remet. */
  private async remove(workspace: string, entry: InOrOutItem): Promise<void> {
    const trashed = await this.deps.backend.deleteInOrOut(entry.path);
    if (this.contentScreen.shownIn() !== workspace) return;
    this.deps.show(t("in-out-supprime", { titre: entry.title }), "success", {
      label: t("commun-annuler"),
      run: async () => {
        await this.deps.backend.restoreNote(trashed);
        if (this.contentScreen.shownIn() === workspace) await this.reload();
      },
    });
    await this.reload();
  }
}

/** L'IN/OUT de l'application. */
export function createInOut(deps: InOutDeps): InOut {
  return new InOutScreen(deps);
}
