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
import type { Columns } from "../state/columns";
import { fileOrigin } from "../state/inbox";
import { INBOX_CATEGORY } from "../state/settings-categories";
import { ContentScreen, type ContentScreenDeps, workspaceOf } from "./content-screen";
import { InboxCut } from "./inbox-cut";
import { InboxItems, type InboxItemsDeps } from "./inbox-items";
import type { MessageAction, MessageKind } from "./messages";

export interface InboxDeps extends Omit<InboxItemsDeps, "backend" | "show">, ContentScreenDeps {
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

/** La largeur, en pixels de page, de la vignette d'un PDF (celle de `--inbox-thumb-width`). */
const THUMB_WIDTH = 112;

class InboxScreen implements Inbox {
  private view: InboxView | null = null;
  /** Chaque lecture du compteur reçoit un numéro : seule la réponse de la dernière est montrée. */
  private counted = 0;
  private countedFor: string | null = null;
  private readonly contentScreen: ContentScreen;
  private readonly items: InboxItems;
  private readonly count: HTMLElement;
  private readonly cutting: InboxCut;

  constructor(private readonly deps: InboxDeps) {
    this.contentScreen = new ContentScreen(deps, {
      category: INBOX_CATEGORY.id,
      active: async () => (await deps.backend.inboxSettings()).active,
      reload: () => this.reload(),
      closed: () => this.items.close(),
    });
    this.cutting = new InboxCut({
      ...{ backend: deps.backend, show: deps.show, error: deps.error },
      workspace: () => workspaceOf(deps.screen),
      marked: (path) => this.view?.markCut(path),
      changed: () => this.changed(),
    });
    this.items = new InboxItems(deps, {
      shownIn: () => this.contentScreen.shownIn(),
      changed: () => this.changed(),
      cut: (item) => this.deps.run(this.cutting.take(item)),
      gone: (path) => this.cutting.gone(path),
    });
    this.count =
      deps.entry.querySelector<HTMLElement>(".inbox-count") ?? document.createElement("span");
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
    if (await this.contentScreen.open()) this.view?.focusField();
  }

  follow(columns: Columns): void {
    const workspace = workspaceOf(this.deps.screen);
    if (workspace !== this.countedFor) this.deps.run(this.refreshCount());
    this.contentScreen.follow(columns);
  }

  noteOpened(): void {
    this.contentScreen.close();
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
        if (!next.active) this.contentScreen.close();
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
    if (this.contentScreen.shownIn() !== null) await this.reload();
    else await this.refreshCount();
  }

  /** Relit l'Inbox et la montre, si rien n'a changé entre-temps ; le compteur suit. */
  private async reload(): Promise<void> {
    const read = await this.contentScreen.read(() => this.deps.backend.readInbox());
    if (read === null) return;
    const view = this.view ?? this.createView();
    this.contentScreen.show(view.element);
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
