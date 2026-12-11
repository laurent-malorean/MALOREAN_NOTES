// Les gestes sur un élément de l'Inbox (spécification `doc/specs/inbox.md` § 8) : l'ouvrir (un texte dans la fenêtre
// d'action, modifiable et enregistré au fil de la frappe ; une image ou un PDF en grand ; une adresse web dans le
// navigateur), le couper depuis sa fenêtre, et le supprimer (corbeille sans confirmation, bandeau « Annuler » qui le remet). Une réponse de Rust
// arrivée après la fermeture de l'écran, un autre élément ouvert ou un changement d'espace de travail est ignorée.
import type * as Bridge from "../bridge";
import type { InboxItemItem } from "../bridge";
import { t } from "../i18n";
import { createPdfReader } from "../editor/pdf/pdf-reader";
import { openFullView } from "../screens/inbox-full-view";
import { openInboxTextWindow } from "../screens/inbox-text-window";
import { pdfFirstPage } from "../screens/inbox-thumbnail";
import { addedText, itemName } from "../state/inbox";
import type { MessageAction } from "./messages";

/** Les octets d'un fichier que la fenêtre peut charger. */
async function loadedBytes(address: string): Promise<Uint8Array> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Ce que les gestes demandent à l'application. */
export interface InboxItemsDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "readInboxItem"
    | "changeInboxText"
    | "deleteInboxItem"
    | "restoreNote"
    | "fileAddress"
    | "openWebAddress"
    | "openLinkTarget"
  >;
  /** Le dossier de l'espace de travail ouvert. */
  workspacePath(): string;
  /** Le moment présent : « aujourd'hui », « hier »… ; l'horloge du Mac par défaut. */
  readonly now?: () => Date;
  /** Les octets d'un fichier que la fenêtre peut charger (vignette et lecteur de PDF) ; ceux de la fenêtre par défaut. */
  readonly load?: (address: string) => Promise<Uint8Array>;
  show(message: string, kind?: "success", action?: MessageAction): void;
  error(error: unknown): void;
  run(action: Promise<unknown>): void;
}

/** Ce que les gestes demandent à l'écran : le contexte en cours, et de quoi relire. */
export interface InboxContext {
  /** L'espace de travail où l'écran est montré, `null` s'il ne l'est plus. */
  shownIn(): string | null;
  /** Relit le compteur, et l'écran s'il est montré ; une réponse d'un autre espace de travail est ignorée. */
  changed(): Promise<void>;
  /** Coupe l'élément (« Couper » d'une fenêtre d'ouverture). */
  cut(item: InboxItemItem): void;
  /** L'élément a quitté l'Inbox : s'il était coupé, sa marque tombe. */
  gone(path: string): void;
}

/** Une fenêtre ou une vue en grand ouverte sur un élément. */
interface Opened {
  close(): void;
}

/** Enregistre au fil de la frappe : un texte à la fois, le dernier tapé l'emporte ; `done` attend la fin. */
function textSaver(save: (text: string) => Promise<unknown>, failed: (error: unknown) => void) {
  let waiting: string | null = null;
  let running: Promise<void> | null = null;
  const loop = async () => {
    while (waiting !== null) {
      const text = waiting;
      waiting = null;
      await save(text).catch(failed);
    }
    running = null;
  };
  return {
    type(text: string) {
      waiting = text;
      running ??= loop();
    },
    done: () => running ?? Promise.resolve(),
  };
}

/** Le dossier de la note d'un élément, avec sa barre finale (`inbox/`). */
const folderOf = (item: InboxItemItem) => item.path.slice(0, item.path.lastIndexOf("/") + 1);

/** Le chemin d'un fichier de l'élément, écrit depuis la note de l'élément (la cible de son lien). */
const fromNote = (item: InboxItemItem, file: string) =>
  file.startsWith(folderOf(item)) ? file.slice(folderOf(item).length) : file;

/** Une image en grand, nommée par son fichier. */
function picture(address: string, name: string): HTMLImageElement {
  const image = document.createElement("img");
  image.alt = name;
  image.src = address;
  return image;
}

export class InboxItems {
  private opened: Opened | null = null;
  /** Chaque ouverture reçoit un numéro : seule la réponse de la dernière est montrée. */
  private asked = 0;

  constructor(
    private readonly deps: InboxItemsDeps,
    private readonly context: InboxContext,
  ) {}

  /** Le moment présent. */
  now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  private load(address: string): Promise<Uint8Array> {
    return (this.deps.load ?? loadedBytes)(address);
  }

  /** L'adresse que la fenêtre charge pour un fichier de l'espace de travail. */
  address(path: string): string {
    return this.deps.backend.fileAddress(`${this.deps.workspacePath()}/${path}`);
  }

  /** La première page d'un PDF, pour sa vignette. */
  async pdfPage(path: string, width: number): Promise<HTMLCanvasElement> {
    return pdfFirstPage(await this.load(this.address(path)), width);
  }

  /** Ferme ce qui est ouvert sur un élément ; une ouverture en route est abandonnée. */
  close(): void {
    this.asked++;
    this.opened?.close();
    this.opened = null;
  }

  /** Ouvre l'élément en grand, selon sa sorte. */
  open(item: InboxItemItem): void {
    this.close();
    switch (item.kind) {
      case "text":
        return this.deps.run(this.openText(item));
      case "webAddress":
        return this.deps.run(this.deps.backend.openWebAddress(item.address ?? ""));
      case "image":
      case "pdf":
        return this.openFile(item);
    }
  }

  /** Un texte : relu (il a pu changer depuis la liste), puis ouvert dans la fenêtre d'action. */
  private async openText(item: InboxItemItem): Promise<void> {
    const workspace = this.context.shownIn();
    const asked = ++this.asked;
    const read = await this.deps.backend.readInboxItem(item.path);
    if (asked !== this.asked || workspace === null || this.context.shownIn() !== workspace) return;
    let text = read.text ?? "";
    const saver = textSaver(
      (text) => this.deps.backend.changeInboxText(item.path, text),
      (error) => {
        if (window.isOpen()) this.deps.error(error);
      },
    );
    const window = openInboxTextWindow({
      text: read.text ?? "",
      added: addedText(read.added, this.now()),
      resolveImage: (src) => this.address(`${folderOf(item)}${src}`),
      change: (typed) => ((text = typed), saver.type(typed)),
      remove: () => this.deps.run(saver.done().then(() => this.remove(item))),
      // Le témoin coupé est le texte tel qu'il vient d'être tapé.
      cut: () => this.deps.run(saver.done().then(() => this.context.cut({ ...read, text }))),
      closed: () => {
        if (this.opened === window) this.opened = null;
        this.deps.run(saver.done().then(() => this.context.changed()));
      },
    });
    this.opened = window;
  }

  /** Une image ou un PDF, en grand sur fond noir ; un PDF dans le lecteur de PDF de l'application. */
  private openFile(item: InboxItemItem): void {
    const file = item.file;
    if (file === null) return;
    const name = item.fileName ?? file;
    const address = this.address(file);
    const { content, release } =
      item.kind === "pdf" ? this.pdfReader(item, file, name) : { content: picture(address, name) };
    const view = openFullView({
      ...{ name, added: addedText(item.added, this.now()), content },
      remove: () => this.deps.run(this.remove(item)),
      cut: () => this.context.cut(item),
      closed: () => {
        release?.();
        if (this.opened === view) this.opened = null;
      },
    });
    this.opened = view;
  }

  /** Le lecteur de PDF de l'application sur le fichier d'un PDF, et de quoi le libérer. */
  private pdfReader(item: InboxItemItem, file: string, name: string) {
    const reader = createPdfReader({
      name,
      load: () => this.load(this.address(file)),
      open: () => this.deps.run(this.deps.backend.openLinkTarget(item.path, fromNote(item, file))),
    });
    return { content: reader.element, release: () => reader.destroy() };
  }

  /** Met l'élément à la corbeille ; le bandeau « Annuler » le remet. */
  async remove(item: InboxItemItem): Promise<void> {
    const workspace = this.context.shownIn();
    const trashed = await this.deps.backend.deleteInboxItem(item.path);
    this.context.gone(item.path);
    if (workspace !== null && this.context.shownIn() === workspace)
      this.deps.show(t("inbox-supprime", { nom: itemName(item) }), "success", {
        label: t("commun-annuler"),
        run: async () => {
          await this.deps.backend.restoreNote(trashed);
          await this.context.changed();
        },
      });
    await this.context.changed();
  }
}
