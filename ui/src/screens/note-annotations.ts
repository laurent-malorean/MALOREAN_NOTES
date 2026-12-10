// Les annotations d'une colonne (`doc/specs/annotations.md`, § 2.2 ; `doc/changes/annotations/technical-plan.md`,
// § 3.4) : relie l'éditeur de la colonne et son panneau des annotations, posé dans la zone du panneau de la colonne à
// deux zones. Ce que l'éditeur dit (la liste et ses changements, l'annotation en attente, la carte à ouvrir, celle du
// passage où est le curseur) va au panneau ; ce que le panneau demande (aller au passage, enregistrer, valider,
// abandonner, supprimer, rendre le focus au texte, mettre en évidence le passage de la carte qui a le focus) va à
// l'éditeur. Aucune règle d'annotation ici : l'éditeur et Rust décident, le panneau montre.
import type { AnnotationRefusalItem, AnnotationsItem } from "../bridge/annotations";
import {
  type AnnotationsPanelCallbacks,
  createAnnotationsPanel,
} from "../components/assembled/annotations-panel";
import type { Editor, EditorOptions } from "../editor/editor";
import type { GestureOutcome } from "../editor/annotations";
import type { PanelAnnotation } from "../state/annotations";
import { showAnnotationsButton } from "./annotations-button";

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

/**
 * Ce que l'application donne au panneau d'une colonne, en plus de Rust : l'affichage du panneau pour toutes les notes
 * (sans lui, le panneau ne se masque pas : doublures des tests), la question « Abandonner ce texte ? » (sans elle, le
 * texte est abandonné sans question) et le bouton de l'en-tête de la colonne (sans lui, aucun bouton).
 */
export interface AnnotationsView {
  readonly display?: {
    /** Le panneau est-il montré, pour toutes les notes ? `null` : pas encore lu. */
    shown(): boolean | null;
    choose(shown: boolean): void;
    toggle(): void;
    /** Suit l'affichage ; rend de quoi ne plus le suivre. */
    watch(listener: () => void): () => void;
  };
  readonly confirmDiscard?: (signal: AbortSignal) => Promise<boolean>;
  readonly button?: HTMLButtonElement;
}

export interface NoteAnnotations {
  /** Montre ou cache le panneau : seulement pour une note qu'on écrit (`shown`) et que Rust dit annotable. */
  refresh(): void;
  /** La colonne annote : une note qu'on écrit, que Rust a dit annotable (panneau montré ou masqué). */
  available(): boolean;
  /** Ouvre la carte de l'annotation `id` en modification (le panneau masqué se montre) ; faux si elle n'est pas lue. */
  open(id: string): boolean;
  /** Ouvre la carte de l'annotation du passage où est le curseur (le panneau masqué se montre) ; faux sinon. */
  openAtCursor(): boolean;
  /** Commence l'annotation en attente de `from` à `to` (le panneau masqué se montre) : sa carte s'ouvre, curseur dedans. */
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

/** Ce que le panneau demande : à l'éditeur de la colonne, et à l'application (masquer, « Abandonner ce texte ? »). */
function panelCallbacks(editor: Editor, view: AnnotationsView): AnnotationsPanelCallbacks {
  const gestures = editor.annotations;
  return {
    reveal: (id) => void gestures.reveal(id),
    change: (id, text) => refusal(gestures.change(id, text)),
    remove: (id) => void gestures.remove(id),
    validate: () => refusal(gestures.validate()),
    abandon: () => gestures.abandon(),
    focusText: () => editor.focus(),
    focused: (id) => gestures.highlight(id),
    hide: () => {
      view.display?.choose(false);
      editor.focus();
    },
    confirmDiscard: view.confirmDiscard ?? (() => Promise.resolve(true)),
  };
}

/**
 * La zone du panneau et le bouton de la colonne suivent l'affichage du panneau, pour toutes les notes : `able` dit si la
 * colonne annote, `count` le nombre d'annotations de la note. Sans affichage, le panneau est toujours montré.
 */
function displayLink(
  zone: HTMLElement,
  { display, button }: AnnotationsView,
  able: () => boolean,
  count: () => number,
) {
  /** Le panneau est montré pour toutes les notes ; `null` (pas encore lu) ne montre rien. */
  const panelShown = () => (display === undefined ? true : display.shown() === true);
  const refresh = () => {
    zone.hidden = !(able() && panelShown());
    if (button !== undefined)
      showAnnotationsButton(
        button,
        able() && display?.shown() !== null
          ? { available: true, shown: panelShown(), count: count() }
          : { available: false },
      );
  };
  const toggle = () => display?.toggle();
  button?.addEventListener("click", toggle);
  const unwatch = display?.watch(refresh);
  /** Montre le panneau masqué (un geste qui ouvre une carte, un clic dans un passage), si la colonne annote. */
  const show = () => {
    if (able() && !panelShown()) display?.choose(true);
  };
  return {
    refresh,
    show,
    /** Un geste d'annotation qui a ouvert une carte (`opened`) montre le panneau masqué. */
    reveal: (opened: boolean) => (opened && show(), opened),
    dispose: () => {
      unwatch?.();
      button?.removeEventListener("click", toggle);
    },
  };
}

/** Le passage de l'annotation en attente (`active`), lu dans le texte, pour sa carte ; rien sans elle. */
function pendingPassage(editor: Editor, active: boolean) {
  const span = active ? editor.annotations.pending() : null;
  return span && { passage: editor.content().slice(span.from, span.to), from: span.from };
}

/**
 * Le panneau des annotations de la colonne, posé dans `zone`, relié à `editor` ; `shown` dit si la colonne montre une
 * note qu'on écrit. Avant la première lecture, le panneau est caché ; à une autre note, il garde sa place (titre seul)
 * jusqu'à la lecture, qui dit si elle est annotable. Un clic dans un passage montre le panneau masqué, puis le fait
 * défiler jusqu'à la carte du passage (§ 2.2).
 */
export function createNoteAnnotations(
  zone: HTMLElement,
  editor: Editor,
  shown: () => boolean,
  view: AnnotationsView = {},
): NoteAnnotations {
  const gestures = editor.annotations;
  const panel = createAnnotationsPanel(panelCallbacks(editor, view));
  zone.append(panel.element);
  let alive = true;
  let annotable = false;
  let count = 0;
  const able = () => alive && annotable && shown();
  const link = displayLink(zone, view, able, () => count);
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
        count = cards?.length ?? 0;
        panel.show(cards, changes);
        link.refresh();
      });
    },
    pending: (active) => {
      const pending = pendingPassage(editor, active);
      later(() => panel.pend(pending));
    },
    open: (id) => later(() => panel.edit(id)),
    current: (id) => later(() => panel.current(id)),
    clicked: (id) => later(() => (link.show(), panel.current(id))),
  });
  return {
    refresh: link.refresh,
    available: able,
    open: (id) => link.reveal(gestures.open(id)),
    openAtCursor: () => link.reveal(gestures.openAtCursor()),
    begin(from, to) {
      link.show();
      return gestures.begin(from, to, () => panel.pendingText());
    },
    settle: () => (gestures.pending() === null ? null : gestures.settle()),
    destroy() {
      alive = false;
      stop();
      link.dispose();
      link.refresh();
      panel.dispose();
      panel.element.remove();
    },
  };
}
