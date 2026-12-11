// Le panneau des annotations (fiche « annotations », `doc/changes/annotations/ui-plan.md`) : une carte par annotation de
// la note, dans l'ordre de leurs passages, avec la citation du passage, le texte de l'annotation et le bouton
// « Supprimer l'annotation ». Le composant est autonome : il reçoit la liste déjà lue (`show`), l'annotation en attente
// (`pend`), la carte à ouvrir (`edit`) et celle à mettre en évidence (`current`), et rend la main par des rappels
// (aller au passage, enregistrer, supprimer, valider, abandonner). Il n'appelle ni Rust ni l'éditeur.
// Avant la première lecture il ne montre que son titre (`aria-busy`) : l'invite « Aucune annotation » vient après.
// Une relecture ne recrée que ce qui change : une carte en modification garde sa zone de texte, son curseur et son
// défilement. Entrée va à la ligne ; « Enregistrer » ou Cmd+Entrée enregistre ; « Annuler » ou Échap annule, après
// confirmation si un texte a été tapé ou modifié ; un clic ailleurs enregistre (texte vide : abandon). Le bouton de
// son en-tête le masque. La modification d'une carte et l'annotation en attente sont confiées à
// `./annotations-panel-editing` ; ce module garde la liste, ses cartes et leurs gestes.
import { t } from "../../i18n";
import {
  announcement,
  cardAfterKey,
  focusAfterRemoval,
  type PanelAnnotation,
  type PanelChange,
  type PanelPending,
  pendingIndex,
  quote,
} from "../../state/annotations";
import { commandShortcut } from "../../state/format-bar";
import { iconButton } from "../base/button";
import { h } from "../base/element";
import { appIcon } from "../base/icon";
import { type CardView, CardEditing, type EditingCallbacks } from "./annotations-panel-editing";
import { frame, syncChildren } from "./annotations-panel-parts";
import "./annotations-panel.css";

/** Ce que le panneau demande à qui l'emploie. Les réponses sont `null` (rien à dire) ou la raison d'un refus de Rust. */
export interface AnnotationsPanelCallbacks extends EditingCallbacks {
  /** Aller au passage de l'annotation `id` et le mettre en évidence (clic sur la carte, Entrée). */
  readonly reveal: (id: string) => void;
  /** Supprimer l'annotation `id` (le texte du passage reste). */
  readonly remove: (id: string) => void;
  /** Une carte prend le focus (`id`) ou le perd (`null`) : l'éditeur met son passage en évidence, sans défiler. */
  readonly focused?: (id: string | null) => void;
  /** Masquer le panneau (bouton de son en-tête). */
  readonly hide: () => void;
}

/** Le panneau : son élément, et ce qu'on lui dit. */
export interface AnnotationsPanel {
  readonly element: HTMLElement;
  /** La liste lue (`null` : pas encore lue) et la nature de ses changements, dite aux lecteurs d'écran. */
  show(cards: readonly PanelAnnotation[] | null, changes?: readonly PanelChange[]): void;
  /**
   * L'annotation en attente (sa carte neuve, vide, prend le focus) ; `null` : elle prend fin. Déjà en attente, sa carte
   * cite seulement le passage donné, à sa place : le texte tapé et le focus restent.
   */
  pend(pending: PanelPending | null): void;
  /** Le texte tapé dans la carte de l'annotation en attente ; vide sans elle. */
  pendingText(): string;
  /** Met la carte de l'annotation `id` en modification (curseur dans son passage) ; rend le focus au texte à la fin. */
  edit(id: string): void;
  /** Met la carte de l'annotation `id` en évidence et la fait voir ; aucune avec `null`. */
  current(id: string | null): void;
  /** Le panneau n'est plus montré nulle part (colonne fermée) : une question en cours se ferme. */
  dispose(): void;
}

let serial = 0;

class Panel implements AnnotationsPanel {
  readonly element = h("aside", "annotations-panel");
  private readonly empty = h("p", "annotations-empty", t("annotations-vide"));
  private readonly list = h("ul", "annotations-list");
  private readonly status = h("div", "annotations-announcement screen-reader-only");
  private readonly views = new Map<string, CardView>();
  private readonly panelNo = ++serial;
  private cardNo = 0;
  private order: CardView[] = [];
  private read = false;
  private generation = 0;
  private readonly edits: CardEditing;
  private currentId: string | null = null;
  private laying = false;
  private restore: { readonly removed: string; readonly next: string | null } | null = null;

  constructor(private readonly callbacks: AnnotationsPanelCallbacks) {
    this.edits = new CardEditing({
      callbacks,
      generation: () => this.generation,
      laying: () => this.laying,
      nextId: (what) => this.nextId(what),
    });
    const title = h("h2", "annotations-title", t("annotations-titre"));
    title.id = `annotations-${this.panelNo}-title`;
    this.element.setAttribute("aria-labelledby", title.id);
    this.status.setAttribute("role", "status");
    const hide = iconButton(appIcon("close"), t("annotations-masquer"), {
      look: "icon",
      className: "annotations-hide",
      shortcut: commandShortcut("toggle-annotations"),
    });
    hide.addEventListener("click", () => callbacks.hide());
    const header = h("div", "annotations-header");
    header.append(title, hide);
    this.element.append(header, this.empty, this.list, this.status);
    this.chrome();
  }

  private nextId(what: string): string {
    this.cardNo += 1;
    return `annotations-${this.panelNo}-${this.cardNo}-${what}`;
  }

  /** Titre, invite et liste selon ce qui est lu et ce qui est en attente. */
  private chrome(): void {
    const nothing = this.order.length === 0 && this.edits.pending === null;
    this.element.setAttribute("aria-busy", String(!this.read));
    this.empty.hidden = !(this.read && nothing);
    this.list.hidden = nothing;
  }

  /**
   * Les cartes dans l'ordre des passages, la carte neuve de l'annotation en attente à sa place. Déplacer la carte qui a
   * le focus le lui fait perdre, et le défilement bouge : ils lui sont rendus, avec la sélection, sans que la perte soit
   * prise pour un clic ailleurs.
   */
  private layout(): void {
    const items: HTMLElement[] = this.order.map((view) => view.li);
    if (this.edits.pending !== null)
      items.splice(pendingIndex(this.order, this.edits.pending.from), 0, this.edits.pending.li);
    const active = document.activeElement;
    const kept = active instanceof HTMLElement && this.list.contains(active) ? active : null;
    const range =
      kept instanceof HTMLTextAreaElement
        ? ([kept.selectionStart, kept.selectionEnd] as const)
        : null;
    const top = this.element.scrollTop;
    this.laying = true;
    syncChildren(this.list, items);
    if (kept !== null && document.activeElement !== kept) {
      kept.focus({ preventScroll: true });
      if (range !== null && kept instanceof HTMLTextAreaElement) kept.setSelectionRange(...range);
    }
    this.element.scrollTop = top;
    this.laying = false;
  }

  private applyCurrent(): void {
    for (const view of this.order)
      view.card.classList.toggle("annotation-card-current", view.id === this.currentId);
  }

  // --- Les cartes lues ---------------------------------------------------------------------------------------------

  private onCardKey(view: CardView, event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      this.callbacks.reveal(view.id);
      this.edits.open(view, "card");
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.callbacks.focusText();
    } else this.moveFocus(view.card, event);
  }

  /** Les flèches, Début et Fin passent d'une carte lue à l'autre. */
  private moveFocus(from: HTMLElement, event: KeyboardEvent): void {
    const at = this.order.findIndex((view) => view.card === from);
    const to = cardAfterKey(this.order.length, at, event.key);
    if (to === null) return;
    event.preventDefault();
    this.order[to]?.card.focus();
  }

  private ids(): string[] {
    return this.order.map((view) => view.id);
  }

  private build(annotation: PanelAnnotation): CardView {
    const { li, card, cite, remove } = frame(annotation.passage);
    card.dataset["annotation"] = annotation.id;
    const text = h("p", "annotation-text", annotation.text);
    text.id = this.nextId("text");
    text.dir = "auto";
    const hint = h("span", "screen-reader-only", t("annotations-aide-carte"));
    hint.id = this.nextId("hint");
    card.setAttribute("aria-describedby", `${text.id} ${hint.id}`);
    card.append(text, hint);
    const view: CardView = {
      id: annotation.id,
      li,
      card,
      quote: cite,
      text,
      passage: annotation.passage,
      remark: annotation.text,
      from: annotation.from,
    };
    this.listen(view, remove);
    return view;
  }

  /** Les gestes d'une carte lue : clic, clavier, focus (pour la mise en évidence du passage) et suppression. */
  private listen(view: CardView, remove: HTMLButtonElement): void {
    const { card } = view;
    card.addEventListener("click", (event) => {
      const target = event.target as Element;
      if (target.closest(".annotation-delete, .annotation-input") !== null) return;
      this.callbacks.reveal(view.id);
      if (target.closest(".annotation-text") !== null) this.edits.open(view, "card");
    });
    card.addEventListener("keydown", (event) => {
      if (event.target === card) this.onCardKey(view, event);
      else if ((event.target as Element).closest(".annotation-delete") !== null)
        this.moveFocus(card, event);
    });
    card.addEventListener("focusin", (event) => {
      if (!card.contains(event.relatedTarget as Node | null)) this.callbacks.focused?.(view.id);
    });
    card.addEventListener("focusout", (event) => {
      const to = event.relatedTarget as Element | null;
      if (this.laying) return;
      if (to !== null && (card.contains(to) || to.closest(".annotations-list") !== null)) return;
      this.callbacks.focused?.(null);
    });
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      // Un clic au clavier n'a pas de position (`detail` 0) : le focus passe alors à la carte voisine.
      this.restore =
        event.detail === 0
          ? { removed: view.id, next: focusAfterRemoval(this.ids(), view.id) }
          : null;
      this.callbacks.remove(view.id);
    });
  }

  /** Met à jour une carte déjà là : seulement ce qui a changé ; la zone de texte d'une carte en modification reste. */
  private refresh(view: CardView, annotation: PanelAnnotation): void {
    view.from = annotation.from;
    if (view.passage !== annotation.passage) {
      view.passage = annotation.passage;
      view.quote.textContent = t("annotations-citation", { texte: quote(annotation.passage) });
      view.card.setAttribute(
        "aria-label",
        t("annotations-carte", { passage: quote(annotation.passage) }),
      );
    }
    if (view.remark !== annotation.text) {
      view.remark = annotation.text;
      view.text.textContent = annotation.text;
    }
  }

  private reconcile(cards: readonly PanelAnnotation[]): void {
    const alive = new Set(cards.map((card) => card.id));
    for (const [id, view] of this.views) {
      if (alive.has(id)) continue;
      this.edits.drop(view);
      this.views.delete(id);
    }
    this.order = cards.map((card) => {
      const known = this.views.get(card.id);
      if (known !== undefined) {
        this.refresh(known, card);
        return known;
      }
      const created = this.build(card);
      this.views.set(card.id, created);
      return created;
    });
  }

  /** Après une suppression au clavier : le focus va à la carte voisine, ou au texte quand il n'en reste aucune. */
  private afterRemoval(): void {
    if (this.restore === null || this.views.has(this.restore.removed)) return;
    const next = this.restore.next === null ? undefined : this.views.get(this.restore.next);
    this.restore = null;
    if (next === undefined) this.callbacks.focusText();
    else next.card.focus();
  }

  private forget(): void {
    this.generation += 1;
    this.read = false;
    this.restore = null;
    this.edits.drop("any");
    this.views.clear();
    this.order = [];
  }

  // --- Ce qu'on dit au panneau -----------------------------------------------------------------------------------

  show(cards: readonly PanelAnnotation[] | null, changes: readonly PanelChange[] = []): void {
    if (cards === null) this.forget();
    else {
      this.read = true;
      this.reconcile(cards);
    }
    this.layout();
    this.applyCurrent();
    this.chrome();
    const said = announcement(changes);
    if (said !== null) this.status.replaceChildren(h("span", "", said));
    if (cards !== null) this.afterRemoval();
  }

  pend(next: PanelPending | null): void {
    const session = this.edits.pend(next);
    this.layout();
    this.chrome();
    if (session === null) return;
    session.field.focus();
    session.input.fit();
  }

  pendingText(): string {
    return this.edits.pendingText();
  }

  edit(id: string): void {
    const view = this.views.get(id);
    if (view !== undefined) this.edits.open(view, "text");
  }

  current(id: string | null): void {
    this.currentId = id;
    this.applyCurrent();
    if (id !== null) this.views.get(id)?.card.scrollIntoView({ block: "nearest" });
  }

  dispose(): void {
    this.edits.dispose();
  }
}

/** Crée le panneau des annotations. */
export function createAnnotationsPanel(callbacks: AnnotationsPanelCallbacks): AnnotationsPanel {
  return new Panel(callbacks);
}
