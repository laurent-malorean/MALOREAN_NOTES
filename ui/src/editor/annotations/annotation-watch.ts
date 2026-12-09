// Ce que l'éditeur dit de ses annotations à qui l'écoute (le panneau des annotations et son annonce vocale) : chaque
// nouvelle liste, avec la nature de chacun de ses changements, le début et la fin d'une annotation en attente, et
// l'annotation à ouvrir. Un autre état montré (`editor.show`) remet la liste à « rien de lu ». Aucune règle de lecture
// ici : on ne compare que des identifiants et des textes rendus par Rust.
import type { EditorState, Transaction } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { readAfterTyping, removedAnnotation } from "./annotation-change";
import { readAnnotationsIn, setAnnotations } from "./annotation-field";
import { pendingIn } from "./annotation-pending";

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
  /** Une annotation en attente commence (vrai) ou prend fin (faux). */
  pending?(active: boolean): void;
  /** L'annotation `id` est à ouvrir (curseur dans son passage). */
  open?(id: string): void;
}

/** Ce qui s'est passé depuis la dernière lecture posée : les annotations supprimées par « Supprimer ». */
class Watch {
  private readonly removed = new Set<string>();

  constructor(
    view: EditorView,
    private readonly watchers: ReadonlySet<AnnotationsWatcher>,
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
    const before = readAnnotationsIn(update.startState);
    const after = readAnnotationsIn(update.state);
    if (before !== after) {
      const changes = before === null || after === null ? [] : this.changes(before, after, read);
      this.tell((watcher) => watcher.list?.(after, changes));
    }
    if (read) this.removed.clear();
  }

  private tellPending(before: EditorState, after: EditorState) {
    const active = pendingIn(after) !== null;
    if ((pendingIn(before) !== null) !== active) this.tell((watcher) => watcher.pending?.(active));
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

/** L'écoute des annotations d'un éditeur : son greffon, et de quoi s'abonner (rend de quoi se désabonner). */
export function annotationWatch() {
  const watchers = new Set<AnnotationsWatcher>();
  return {
    extension: ViewPlugin.define((view) => new Watch(view, watchers)),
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
