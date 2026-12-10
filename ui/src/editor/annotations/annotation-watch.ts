// Ce que l'éditeur dit de ses annotations à qui l'écoute (le panneau des annotations et son annonce vocale) : chaque
// nouvelle liste, avec la nature de chacun de ses changements, le début et la fin d'une annotation en attente,
// l'annotation à ouvrir, celle du passage où est le curseur et celle du passage où l'on clique. Un autre état montré (`editor.show`) remet la liste à
// « rien de lu ». Aucune règle de lecture ici : on ne compare que des identifiants et des textes rendus par Rust.
import type { AnnotationType, EditorState, Transaction } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { annotationChange, readAfterTyping, removedAnnotation } from "./annotation-change";
import { readAnnotationsIn, setAnnotations } from "./annotation-field";
import { isTyping } from "./annotation-filters";
import { type PendingAnnotation, pendingIn } from "./annotation-pending";
import { annotationAt } from "./annotation-reveal";

/**
 * La nature d'un changement de la liste : annotation ajoutée (Annoter, ou rendue par un Cmd+Z), enregistrée (son texte a
 * changé), supprimée (Supprimer, ou défaite par un Cmd+Z) ou retirée avec son passage (vidé ou devenu invalide par la frappe).
 */
export type AnnotationListChangeKind = "added" | "saved" | "removed" | "removedWithPassage";

export interface AnnotationListChange {
  readonly id: string;
  readonly kind: AnnotationListChangeKind;
}

/**
 * Qui écoute les annotations d'un éditeur ; chaque rappel est facultatif. Un rappel est appelé pendant la mise à jour de
 * l'éditeur : il ne lui envoie rien sur-le-champ.
 */
export interface AnnotationsWatcher {
  /** Une nouvelle liste (« rien de lu » : `null`) et ses changements depuis la précédente ; aucun quand seules les places changent. */
  list?(read: AnnotationsItem | null, changes: readonly AnnotationListChange[]): void;
  /** Une annotation en attente commence (vrai), son passage change (vrai de nouveau) ou elle prend fin (faux). */
  pending?(active: boolean): void;
  /** L'annotation `id` est à ouvrir (curseur dans son passage). */
  open?(id: string): void;
  /** Le curseur entre dans le passage de l'annotation `id`, ou sort de tout passage (`null`). */
  current?(id: string | null): void;
  /**
   * Un clic (sans Ctrl ni Cmd) a posé la sélection dans le passage de l'annotation `id` ; dit à chaque clic, même quand le
   * curseur y était déjà (`doc/specs/annotations.md`, § 2.2 : le panneau masqué se montre).
   */
  clicked?(id: string): void;
}

/**
 * Ce qui s'est passé depuis la dernière lecture posée : les annotations supprimées par « Supprimer », et la liste d'où
 * partent les changements dits à la lecture suivante.
 */
class Watch {
  private readonly removed = new Set<string>();
  /**
   * La liste dite en dernier pour une lecture ou pour un geste de l'utilisateur. Un texte venu d'ailleurs, annuler ou
   * rétablir peut défaire puis refaire les passages avant que Rust les relise : rien n'est dit avant la lecture, qui
   * compare à cette liste.
   */
  private base: AnnotationsItem | null = null;
  /** L'annotation du passage où est le curseur, déjà dite. */
  private at: string | null = null;

  constructor(
    view: EditorView,
    private readonly watchers: ReadonlySet<AnnotationsWatcher>,
    private readonly fromElsewhere: AnnotationType<boolean>,
  ) {
    this.tell((watcher) => watcher.list?.(readAnnotationsIn(view.state), []));
  }

  update(update: ViewUpdate) {
    const read = update.transactions.find((transaction) =>
      transaction.effects.some((effect) => effect.is(setAnnotations)),
    );
    for (const transaction of update.transactions) {
      const id = transaction.annotation(removedAnnotation);
      if (id !== undefined) this.removed.add(id);
    }
    this.tellPending(update.startState, update.state);
    this.tellList(update, read);
    if (read) this.removed.clear();
    this.tellCurrent(update.state);
  }

  /** La liste, si elle a changé, avec ses changements ; ceux d'un texte venu d'ailleurs attendent la lecture. */
  private tellList(update: ViewUpdate, read: Transaction | undefined) {
    const before = readAnnotationsIn(update.startState);
    const after = readAnnotationsIn(update.state);
    if (before === after) return;
    const foreign = !read && update.transactions.some((t) => this.foreign(t));
    const from = read ? this.base : before;
    const changes =
      from === null || after === null || foreign ? [] : this.changes(from, after, read);
    if (!foreign) this.base = after;
    this.tell((watcher) => watcher.list?.(after, changes));
  }

  /** L'annotation du passage où est le curseur, si elle a changé. */
  private tellCurrent(state: EditorState) {
    const at = annotationAt(state);
    if (at === this.at) return;
    this.at = at;
    this.tell((watcher) => watcher.current?.(at));
  }

  /** Un clic du bouton principal, sans Ctrl (menu du Mac) ni Cmd (lien), qui a laissé la sélection dans un passage. */
  click(event: MouseEvent, state: EditorState) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey) return;
    const at = annotationAt(state);
    if (at !== null) this.tell((watcher) => watcher.clicked?.(at));
  }

  /** Un changement du texte qui ne vient ni de la frappe de l'utilisateur ni d'un geste d'annotation. */
  private foreign(transaction: Transaction): boolean {
    return (
      transaction.docChanged &&
      transaction.annotation(annotationChange) !== true &&
      !isTyping(transaction, this.fromElsewhere)
    );
  }

  /** Le début ou la fin de l'annotation en attente, ou son passage changé (relecture, frappe). */
  private tellPending(before: EditorState, after: EditorState) {
    const was = pendingIn(before);
    const is = pendingIn(after);
    const moved = was !== null && is !== null && was !== is;
    if (
      (was !== null) !== (is !== null) ||
      (moved && passageOf(before, was) !== passageOf(after, is))
    )
      this.tell((watcher) => watcher.pending?.(is !== null));
  }

  /**
   * Les changements d'une liste à la suivante. Hors d'une lecture, une annotation ne disparaît que parce que la frappe a
   * vidé son passage ; à une lecture, elle est retirée avec son passage si seule la frappe a changé le texte depuis.
   */
  private changes(
    before: AnnotationsItem,
    after: AnnotationsItem,
    read: Transaction | undefined,
  ): AnnotationListChange[] {
    const previous = new Map(before.annotations.map(({ id, text }) => [id, text]));
    const next = new Set(after.annotations.map(({ id }) => id));
    const gone = (id: string): AnnotationListChangeKind => {
      if (this.removed.has(id)) return "removed";
      return read === undefined || read.annotation(readAfterTyping) === true
        ? "removedWithPassage"
        : "removed";
    };
    return [
      ...before.annotations
        .filter(({ id }) => !next.has(id))
        .map(({ id }) => ({ id, kind: gone(id) })),
      ...after.annotations.flatMap(({ id, text }): AnnotationListChange[] => {
        if (!previous.has(id)) return [{ id, kind: "added" }];
        return previous.get(id) === text ? [] : [{ id, kind: "saved" }];
      }),
    ];
  }

  private tell(say: (watcher: AnnotationsWatcher) => void) {
    for (const watcher of this.watchers) say(watcher);
  }
}

/** Le texte du passage de l'annotation en attente. */
const passageOf = (state: EditorState, pending: PendingAnnotation) =>
  state.sliceDoc(pending.from, pending.to);

/** L'écoute des annotations d'un éditeur : son greffon, et de quoi s'abonner (rend de quoi se désabonner). */
export function annotationWatch(fromElsewhere: AnnotationType<boolean>) {
  const watchers = new Set<AnnotationsWatcher>();
  return {
    extension: ViewPlugin.define((view) => new Watch(view, watchers, fromElsewhere), {
      eventHandlers: {
        click(event, view) {
          this.click(event, view.state);
          return false;
        },
      },
    }),
    /** Dit à qui écoute d'ouvrir l'annotation `id`. */
    open(id: string) {
      for (const watcher of watchers) watcher.open?.(id);
    },
    watch(watcher: AnnotationsWatcher): () => void {
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
  };
}
