// Les annotations d'une colonne (`doc/specs/annotations.md`, § 2.2 ; `doc/changes/annotations/technical-plan.md`,
// § 3.4) : relie l'éditeur de la colonne et son panneau des annotations, posé dans la zone du panneau de la colonne à
// deux zones. Ce que l'éditeur dit (la liste et ses changements, l'annotation en attente, la carte à ouvrir, celle du
// passage où est le curseur) va au panneau ; ce que le panneau demande (aller au passage, enregistrer, valider,
// abandonner, supprimer, rendre le focus au texte, mettre en évidence le passage de la carte qui a le focus) va à
// l'éditeur. Aucune règle d'annotation ici : l'éditeur et Rust décident, le panneau montre.
import type { AnnotationRefusalItem, AnnotationsItem } from "../bridge/annotations";
import { createAnnotationsPanel } from "../components/assembled/annotations-panel";
import type { Editor, EditorOptions } from "../editor/editor";
import type { GestureOutcome } from "../editor/annotations";
import type { PanelAnnotation } from "../state/annotations";

/** Ce que Rust fait des annotations : les commandes du pont (`ui/src/bridge/annotations.ts`). */
export interface AnnotationsBackend {
  readonly readAnnotations: (text: string) => Promise<AnnotationsItem>;
  readonly annotateSelection: NonNullable<EditorOptions["annotationCommands"]>["annotate"];
  readonly changeAnnotation: NonNullable<EditorOptions["annotationCommands"]>["change"];
  readonly removeAnnotation: NonNullable<EditorOptions["annotationCommands"]>["remove"];
}

/**
 * Ce que l'éditeur d'une colonne reçoit pour les annotations : la lecture et les gestes de Rust ; rien sans eux. Une
 * lecture qui échoue est dite, et l'éditeur reste à « rien de lu » : une lecture vide ferait retirer les annotations.
 */
export function annotationOptions(
  backend: AnnotationsBackend | undefined,
  error: (error: unknown) => void,
): Pick<EditorOptions, "readAnnotations" | "annotationCommands"> {
  if (backend === undefined) return {};
  return {
    readAnnotations: (text) =>
      backend.readAnnotations(text).catch((failure: unknown) => {
        error(failure);
        return new Promise<AnnotationsItem>(() => {});
      }),
    annotationCommands: {
      annotate: backend.annotateSelection,
      change: backend.changeAnnotation,
      remove: backend.removeAnnotation,
    },
  };
}

export interface NoteAnnotations {
  /** Montre ou cache le panneau : seulement pour une note qu'on écrit (`shown`) et que Rust dit annotable. */
  refresh(): void;
  /** La colonne annote : une note qu'on écrit, que Rust a dit annotable ; c'est aussi quand son panneau est montré. */
  available(): boolean;
  /** Ouvre la carte de l'annotation `id` en modification ; faux si l'annotation n'est pas lue. */
  open(id: string): boolean;
  /** Ouvre la carte de l'annotation du passage où est le curseur ; faux s'il n'est dans aucun passage. */
  openAtCursor(): boolean;
  /** Commence l'annotation en attente du passage de `from` à `to` : sa carte neuve s'ouvre, le curseur dedans. */
  begin(from: number, to: number): boolean;
  /** Avant de quitter la note : valide l'annotation en attente (une seconde au plus) ; rien à attendre sans elle. */
  settle(): Promise<void> | null;
  /** La colonne est fermée : plus rien n'est montré ni demandé. */
  destroy(): void;
}

/** La réponse d'un geste, pour le panneau : la raison d'un refus, sinon rien. */
async function refusal(gesture: Promise<GestureOutcome>): Promise<AnnotationRefusalItem | null> {
  const outcome = await gesture;
  return outcome.kind === "refused" ? outcome.reason : null;
}

/** Les cartes d'une lecture : le passage de chacune est découpé dans le texte lu. */
function cardsOf(read: AnnotationsItem, text: string): PanelAnnotation[] {
  return read.annotations.map(({ id, text: remark, passage }) => ({
    id,
    passage: text.slice(passage.text.from, passage.text.to),
    text: remark,
    from: passage.text.from,
  }));
}

/**
 * Le panneau des annotations de la colonne, posé dans `zone`, relié à `editor` ; `shown` dit si la colonne montre une
 * note qu'on écrit. Avant la première lecture, le panneau est caché ; à une autre note, il garde sa place (titre seul)
 * jusqu'à la lecture, qui dit si elle est annotable.
 */
export function createNoteAnnotations(
  zone: HTMLElement,
  editor: Editor,
  shown: () => boolean,
): NoteAnnotations {
  const gestures = editor.annotations;
  const panel = createAnnotationsPanel({
    reveal: (id) => void gestures.reveal(id),
    change: (id, text) => refusal(gestures.change(id, text)),
    remove: (id) => void gestures.remove(id),
    validate: () => refusal(gestures.validate()),
    abandon: () => gestures.abandon(),
    focusText: () => editor.focus(),
    focused: (id) => gestures.highlight(id),
  });
  zone.append(panel.element);
  let alive = true;
  let annotable = false;
  const refresh = () => {
    zone.hidden = !(alive && annotable && shown());
  };
  // L'éditeur parle pendant sa mise à jour : on ne lui répond, et on ne déplace le focus, qu'après.
  const later = (run: () => void) =>
    queueMicrotask(() => {
      if (alive) run();
    });
  const stop = gestures.watch({
    list: (read, changes) => {
      const cards = read && cardsOf(read, editor.content());
      later(() => {
        if (read === null) panel.current(null);
        else annotable = read.annotable;
        panel.show(cards, changes);
        refresh();
      });
    },
    pending: (active) => {
      const span = active ? gestures.pending() : null;
      const pending = span && {
        passage: editor.content().slice(span.from, span.to),
        from: span.from,
      };
      later(() => panel.pend(pending));
    },
    open: (id) => later(() => panel.edit(id)),
    current: (id) => later(() => panel.current(id)),
  });
  return {
    refresh,
    available: () => !zone.hidden,
    ...{ open: gestures.open, openAtCursor: gestures.openAtCursor },
    begin: (from, to) => gestures.begin(from, to, () => panel.pendingText()),
    settle: () => (gestures.pending() === null ? null : gestures.settle()),
    destroy() {
      alive = false;
      stop();
      refresh();
      panel.element.remove();
    },
  };
}
