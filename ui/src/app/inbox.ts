// L'Inbox (spécification `doc/specs/inbox.md`) : l'entrée « Inbox » de la barre latérale, juste sous Favoris, ouvre
// l'écran sur la zone de contenu, ou les réglages sur la catégorie « Inbox » tant qu'elle n'est pas activée ; son
// compteur dit le nombre d'éléments (absent à zéro). L'écran se ferme quand une note s'ouvre, ou sur un clic sur
// Favoris, l'IN/OUT, Récentes, un dossier, une étiquette ou la corbeille ; tant qu'il est montré, la liste des notes
// s'efface. Ajouter (écrire, coller, glisser), ouvrir, supprimer et coller dans une note passent par Rust, qui garde les
// règles ; l'écran relit ensuite. Couper marque un élément (`InboxCut`, fiche 0187) : la marque tombe à une copie faite
// dans l'application, ou au retour dans l'application si le presse-papiers a changé ; ⌘V sur l'écran ne rajoute pas
// l'élément coupé. Une réponse arrivée après un autre choix, une fermeture ou un changement d'espace de travail est
// ignorée.
import type * as Bridge from "../bridge";
import type { AttachmentOrigin, InboxItemItem } from "../bridge";
import { t } from "../i18n";
import type { InboxPasteTarget } from "../editor/inbox-paste";
import { createInboxView, type InboxView } from "../screens/inbox-view";
import { loadingInboxGroup } from "../screens/inbox-setting";
import { type Columns, shownNote } from "../state/columns";
import { fileOrigin } from "../state/inbox";
import { INBOX_CATEGORY } from "../state/settings-categories";
import type { CurrentScreen } from "./current-screen";
import { InboxCut } from "./inbox-cut";
import { InboxItems, type InboxItemsDeps } from "./inbox-items";
import type { MessageAction, MessageKind } from "./messages";
import type { AppSettings } from "./settings";

export interface InboxDeps extends Omit<InboxItemsDeps, "backend" | "show"> {
  readonly backend: InboxItemsDeps["backend"] &
    Pick<
      typeof Bridge,
      | "inboxSettings"
      | "setInboxSettings"
      | "readInbox"
      | "countInbox"
      | "addTextToInbox"
      | "addFileToInbox"
      | "errorMessage"
      | "copyPlainText"
      | "clipboardPlainText"
      | "pasteInboxItem"
    >;
  readonly screen: Pick<CurrentScreen, "get">;
  readonly settings: Pick<AppSettings, "openCategory">;
  readonly columns: { current(): Columns };
  /** La zone principale : l'écran montré, elle efface la liste des notes et ses mises en évidence. */
  readonly area: HTMLElement;
  /** La barre latérale, dont certains clics ferment l'écran. */
  readonly folders: HTMLElement;
  /** La zone de contenu, où l'écran se pose au-dessus des colonnes. */
  readonly editor: HTMLElement;
  /** L'entrée « Inbox » de la barre latérale, marquée tant que l'écran est montré, avec son compteur. */
  readonly entry: HTMLElement;
  /** Ouvre une note dans la colonne active (un élément illisible, pour le corriger). */
  open(path: string): void;
  show(message: string, kind?: MessageKind, action?: MessageAction): void;
}

export interface Inbox {
  /** Un clic sur l'entrée « Inbox » : l'écran, ou les réglages si elle n'est pas activée. */
  open(): Promise<void>;
  /** Les colonnes ont changé : une autre note montrée ferme l'écran ; un autre espace de travail relit le compteur. */
  follow(columns: Columns): void;
  /** Une note est demandée, même celle déjà montrée sous l'écran : l'écran se ferme. */
  noteOpened(): void;
  /** La catégorie « Inbox » des réglages ; rien sans espace de travail ouvert. */
  settingsGroups(): HTMLElement[];
  /** Relit le compteur de la barre latérale. */
  refreshCount(): Promise<void>;
  /** L'élément coupé, que ⌘V colle dans la note d'une colonne. */
  readonly pasteTarget: InboxPasteTarget;
}

/** Les clics de la barre latérale qui montrent autre chose que l'Inbox : ils ferment l'écran. */
const CLOSING_CLICKS =
  "[data-favorites], [data-in-out], [data-recent], [data-trash], .folders-list, .tags-list";

/** La largeur, en pixels de page, de la vignette d'un PDF (celle de `--inbox-thumb-width`). */
const THUMB_WIDTH = 112;

/** Ce que montrent les colonnes : la colonne active et la note de chaque colonne. */
function shownNotes(columns: Columns): string {
  const notes = columns.list.map((column) => `${column.id}:${shownNote(column) ?? ""}`);
  return JSON.stringify([columns.active, notes]);
}

/** Le nom de l'espace de travail ouvert, `null` sans espace. */
function workspaceOf(screen: Pick<CurrentScreen, "get">): string | null {
  const now = screen.get();
  return now.kind === "workspace" ? now.workspace.name : null;
}

class InboxScreen implements Inbox {
  private view: InboxView | null = null;
  /** Chaque lecture de l'écran et du compteur reçoit un numéro : seule la réponse de la dernière est montrée. */
  private asked = 0;
  private counted = 0;
  private countedFor: string | null = null;
  private shown: string | null = null;
  /** Ce que montraient les colonnes au clic sur l'entrée : l'écran reste tant qu'elles le montrent. */
  private over: string | null = null;
  private readonly items: InboxItems;
  private readonly count: HTMLElement;
  private readonly cutting: InboxCut;

  constructor(private readonly deps: InboxDeps) {
    this.cutting = new InboxCut({
      ...{ backend: deps.backend, show: deps.show, error: deps.error },
      workspace: () => workspaceOf(deps.screen),
      marked: (path) => this.view?.markCut(path),
      changed: () => this.changed(),
    });
    this.items = new InboxItems(deps, {
      shownIn: () => this.shown,
      changed: () => this.changed(),
      cut: (item) => this.deps.run(this.cutting.take(item)),
      gone: (path) => this.cutting.gone(path),
    });
    this.count =
      deps.entry.querySelector<HTMLElement>(".inbox-count") ?? document.createElement("span");
    deps.folders.addEventListener("click", (event) => {
      if ((event.target as Element).closest(CLOSING_CLICKS) !== null) this.close();
    });
    // Coller sans champ qui a le focus : WebKit n'envoie l'évènement que si `beforepaste` l'a accepté.
    document.addEventListener("beforepaste", (event) => {
      if (this.view?.receives(document.activeElement)) event.preventDefault();
    });
    document.addEventListener("paste", (event) => {
      if (!this.view?.receives(document.activeElement)) return;
      // L'élément coupé collé sur l'Inbox même : rien n'est ajouté une seconde fois.
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (this.cutting.claims(text) || this.view.paste(event)) event.preventDefault();
    });
    this.followClipboard();
  }

  get pasteTarget(): InboxPasteTarget {
    return this.cutting;
  }

  /** Copier autre chose retire la marque « coupé » : une copie dans l'application tout de suite, ailleurs au retour. */
  private followClipboard(): void {
    document.addEventListener("copy", () => this.cutting.clear());
    document.addEventListener("cut", () => this.cutting.clear());
    window.addEventListener("focus", () => this.deps.run(this.cutting.check()));
  }

  async open(): Promise<void> {
    const workspace = workspaceOf(this.deps.screen);
    if (workspace === null) return;
    const asked = ++this.asked;
    this.over = shownNotes(this.deps.columns.current());
    const settings = await this.deps.backend.inboxSettings();
    if (asked !== this.asked || workspaceOf(this.deps.screen) !== workspace) return;
    if (!settings.active) return this.deps.settings.openCategory(INBOX_CATEGORY.id);
    this.shown = workspace;
    await this.reload();
    this.view?.focusField();
  }

  follow(columns: Columns): void {
    const workspace = workspaceOf(this.deps.screen);
    if (workspace !== this.countedFor) this.deps.run(this.refreshCount());
    if (shownNotes(columns) === this.over) return;
    // Une ouverture encore en route est abandonnée aussi : sa réponse ne doit pas recouvrir la note qui s'ouvre.
    this.close();
  }

  noteOpened(): void {
    this.close();
  }

  settingsGroups(): HTMLElement[] {
    if (workspaceOf(this.deps.screen) === null) return [];
    const { backend } = this.deps;
    const current = backend.inboxSettings();
    this.deps.run(current);
    return [
      loadingInboxGroup(current, async (next) => {
        try {
          await backend.setInboxSettings(next);
        } catch {
          return false;
        }
        if (!next.active) this.close();
        this.deps.run(this.changed());
        return true;
      }),
    ];
  }

  async refreshCount(): Promise<void> {
    const workspace = workspaceOf(this.deps.screen);
    this.countedFor = workspace;
    const counted = ++this.counted;
    // Pas activée (ou illisible) : pas de compteur ; l'entrée mène alors aux réglages.
    const number = workspace === null ? 0 : await this.deps.backend.countInbox().catch(() => 0);
    if (counted !== this.counted || workspaceOf(this.deps.screen) !== workspace) return;
    this.showCount(number);
  }

  private showCount(number: number): void {
    this.counted++;
    this.count.textContent = String(number);
    this.count.hidden = number === 0;
    this.deps.entry.setAttribute("aria-label", t("inbox-entree-nom", { nombre: number }));
  }

  private async changed(): Promise<void> {
    if (this.shown !== null) await this.reload();
    else await this.refreshCount();
  }

  private close(): void {
    this.asked++;
    this.shown = null;
    this.over = null;
    this.items.close();
    if (this.view !== null) this.view.element.hidden = true;
    this.mark(false);
  }

  /** L'écran montré ou non : l'entrée en évidence, la liste des notes effacée. */
  private mark(shown: boolean): void {
    this.deps.entry.classList.toggle("selected", shown);
    this.deps.area.classList.toggle("inbox-shown", shown);
    if (shown) this.deps.entry.setAttribute("aria-current", "page");
    else this.deps.entry.removeAttribute("aria-current");
  }

  /** Relit l'Inbox et la montre, si rien n'a changé entre-temps ; le compteur suit. */
  private async reload(): Promise<void> {
    const workspace = this.shown;
    if (workspace === null) return;
    const asked = ++this.asked;
    const read = await this.deps.backend.readInbox();
    if (asked !== this.asked || this.shown !== workspace) return;
    if (workspaceOf(this.deps.screen) !== workspace) return this.close();
    const view = this.view ?? this.createView();
    view.element.hidden = false;
    this.mark(true);
    view.show(read, this.items.now(), this.cutting.path());
    this.showCount(read.count);
  }

  private createView(): InboxView {
    const view = createInboxView({
      write: (text) => this.write(text),
      paste: (text) => this.deps.run(this.add(() => this.deps.backend.addTextToInbox(text, true))),
      addFiles: (files, pasted) => this.deps.run(this.addFiles(files, pasted)),
      open: (item: InboxItemItem) => this.items.open(item),
      remove: (item: InboxItemItem) => this.deps.run(this.items.remove(item)),
      cut: (item: InboxItemItem) => this.deps.run(this.cutting.take(item)),
      openFile: (path) => this.deps.open(path),
      address: (path) => this.items.address(path),
      pdfPage: (path) => this.items.pdfPage(path, THUMB_WIDTH),
    });
    this.deps.editor.append(view.element);
    this.view = view;
    return view;
  }

  /** Ajoute un texte écrit ; une erreur est montrée et le texte reste dans le champ. */
  private async write(text: string): Promise<boolean> {
    try {
      await this.add(() => this.deps.backend.addTextToInbox(text, false));
      return true;
    } catch (error) {
      this.deps.error(error);
      return false;
    }
  }

  /** Un ajout, puis la relecture de l'écran et du compteur. */
  private async add(adding: () => Promise<unknown>): Promise<void> {
    await adding();
    await this.changed();
  }

  /** Ajoute chaque fichier ; un fichier refusé est nommé dans une notification orange, les autres sont ajoutés. */
  private async addFiles(files: readonly File[], pasted: boolean): Promise<void> {
    const refused: string[] = [];
    for (const file of files) {
      const origin: AttachmentOrigin = fileOrigin(file, pasted);
      await this.deps.backend
        .addFileToInbox(file, origin)
        .catch((error: unknown) => refused.push(this.deps.backend.errorMessage(error)));
    }
    const added = files.length - refused.length;
    if (added > 0) await this.changed();
    if (refused.length === 0) return;
    const others = added > 0 ? [t("inbox-autres-ajoutes", { nombre: added })] : [];
    this.deps.show([...refused, ...others].join(" "), "warning");
  }
}

/** L'Inbox de l'application. */
export function createInbox(deps: InboxDeps): Inbox {
  return new InboxScreen(deps);
}
