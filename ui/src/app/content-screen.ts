// L'écran sur la zone de contenu (design system § 5.1, disposition « Écran sur la zone de contenu ») : un écran ouvert
// par son entrée de la barre latérale, posé au-dessus des colonnes d'édition, à la place de la liste des notes (l'IN/OUT,
// l'Inbox). Ce module garde ce qui leur est commun : ouvrir (ou les réglages sur sa catégorie tant qu'il n'est pas
// activé), marquer l'entrée, fermer quand une autre note est montrée ou sur un clic d'une autre entrée de la barre
// latérale, et ignorer une réponse arrivée après une fermeture, une autre lecture ou un changement d'espace de travail.
import { type Columns, shownNote } from "../state/columns";
import type { CurrentScreen } from "./current-screen";
import type { AppSettings } from "./settings";

/** Ce que l'écran reçoit de la fenêtre. */
export interface ContentScreenDeps {
  readonly screen: Pick<CurrentScreen, "get">;
  readonly settings: Pick<AppSettings, "openCategory">;
  readonly columns: { current(): Columns };
  /** La zone principale : l'écran montré, elle efface la liste des notes et ses mises en évidence. */
  readonly area: HTMLElement;
  /** La barre latérale, dont certains clics ferment l'écran. */
  readonly folders: HTMLElement;
  /** La zone de contenu, où l'écran se pose au-dessus des colonnes. */
  readonly editor: HTMLElement;
  /** L'entrée de l'écran dans la barre latérale, marquée tant que l'écran est montré. */
  readonly entry: HTMLElement;
}

/** Ce qui est propre à un écran. */
export interface ContentScreenParts {
  /** La catégorie des réglages ouverte par l'entrée tant que l'écran n'est pas activé. */
  readonly category: string;
  /** Lit si l'écran est activé dans l'espace de travail ouvert. */
  active(): Promise<boolean>;
  /** Relit l'écran et le montre (par `read` puis `show`). */
  reload(): Promise<void>;
  /** Ce qui se ferme avec l'écran (une fenêtre ouverte depuis lui). */
  closed(): void;
}

/** Les clics de la barre latérale qui montrent autre chose : ils ferment l'écran, sauf celui de sa propre entrée. */
const CLOSING_CLICKS =
  "[data-favorites], [data-in-out], [data-inbox], [data-recent], [data-trash], .folders-list, .tags-list";

/** Ce que montrent les colonnes : la colonne active et la note de chaque colonne. */
function shownNotes(columns: Columns): string {
  const notes = columns.list.map((column) => `${column.id}:${shownNote(column) ?? ""}`);
  return JSON.stringify([columns.active, notes]);
}

/** Le nom de l'espace de travail ouvert, `null` sans espace. */
export function workspaceOf(screen: Pick<CurrentScreen, "get">): string | null {
  const now = screen.get();
  return now.kind === "workspace" ? now.workspace.name : null;
}

/** Un écran sur la zone de contenu : ouverture, marque de l'entrée, fermeture et réponses tardives. */
export class ContentScreen {
  private element: HTMLElement | null = null;
  /** Chaque ouverture et chaque lecture reçoit un numéro : seule la réponse de la dernière est montrée. */
  private asked = 0;
  private shown: string | null = null;
  /** Ce que montraient les colonnes au clic sur l'entrée : l'écran reste tant qu'elles le montrent. */
  private over: string | null = null;

  constructor(
    private readonly deps: ContentScreenDeps,
    private readonly parts: ContentScreenParts,
  ) {
    deps.folders.addEventListener("click", (event) => {
      const target = event.target as Element;
      if (target.closest(CLOSING_CLICKS) !== null && !deps.entry.contains(target)) this.close();
    });
  }

  /** L'espace de travail où l'écran est montré (ou s'ouvre), `null` sinon. */
  shownIn(): string | null {
    return this.shown;
  }

  /** L'écran est visible. */
  isShown(): boolean {
    return this.element !== null && !this.element.hidden;
  }

  /** Un clic sur l'entrée : vrai si l'écran a été relu, faux s'il ne s'ouvre pas (réglages, réponse dépassée). */
  async open(): Promise<boolean> {
    const workspace = workspaceOf(this.deps.screen);
    if (workspace === null) return false;
    const asked = ++this.asked;
    this.over = shownNotes(this.deps.columns.current());
    const active = await this.parts.active();
    if (asked !== this.asked || workspaceOf(this.deps.screen) !== workspace) return false;
    if (!active) {
      this.deps.settings.openCategory(this.parts.category);
      return false;
    }
    this.shown = workspace;
    await this.parts.reload();
    return true;
  }

  /** Les colonnes ont changé : si elles montrent une autre note, l'écran se ferme et une ouverture en route est abandonnée. */
  follow(columns: Columns): void {
    if (shownNotes(columns) === this.over) return;
    this.close();
  }

  /**
   * Lit ce que l'écran montre ; rend `null` si la réponse arrive après une fermeture ou une autre lecture, et ferme
   * l'écran si l'espace de travail a changé entre-temps.
   */
  async read<T>(reading: () => Promise<T>): Promise<T | null> {
    const workspace = this.shown;
    if (workspace === null) return null;
    const asked = ++this.asked;
    const value = await reading();
    if (asked !== this.asked || this.shown !== workspace) return null;
    if (workspaceOf(this.deps.screen) !== workspace) {
      this.close();
      return null;
    }
    return value;
  }

  /** Montre l'élément de l'écran, posé sur la zone de contenu à la première fois, et marque l'entrée. */
  show(element: HTMLElement): void {
    if (this.element !== element) {
      element.classList.add("content-screen");
      this.deps.editor.append(element);
      this.element = element;
    }
    element.hidden = false;
    this.mark(true);
  }

  /** Ferme l'écran ; une ouverture ou une lecture en route est abandonnée. */
  close(): void {
    this.asked++;
    this.shown = null;
    this.over = null;
    this.parts.closed();
    if (this.element !== null) this.element.hidden = true;
    this.mark(false);
  }

  /** L'écran montré ou non : l'entrée en évidence, la liste des notes effacée. */
  private mark(shown: boolean): void {
    // La zone principale est commune aux écrans : un écran qui n'était pas montré n'y retire rien.
    if (!shown && !this.deps.entry.hasAttribute("aria-current")) return;
    this.deps.entry.classList.toggle("selected", shown);
    this.deps.area.classList.toggle("content-screen-shown", shown);
    if (shown) this.deps.entry.setAttribute("aria-current", "page");
    else this.deps.entry.removeAttribute("aria-current");
  }
}
