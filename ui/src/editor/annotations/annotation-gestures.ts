// Les gestes d'annotation de l'éditeur (`doc/specs/annotations.md`, §§ 2.1, 2.3, 2.9, 2.10) : valider l'annotation en
// attente (« Annoter »), modifier le texte d'une annotation, la supprimer. Aucune règle d'écriture ici : la demande part
// avec le texte montré, Rust rend les changements, l'éditeur les applique en une transaction marquée comme changement
// d'annotation, isolée dans l'historique (un Cmd+Z annule le geste entier, rien que lui). Une réponse faite pour un autre
// texte est ignorée et la demande refaite une fois sur le texte courant ; une réponse arrivée après qu'un autre état est
// montré (`editor.show`), ou après la fin de l'annotation en attente, n'est jamais appliquée.
import { isolateHistory } from "@codemirror/commands";
import type {
  Annotation as TransactionAnnotation,
  ChangeSet,
  TransactionSpec,
} from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";
import type {
  AnnotationOutcomeItem,
  AnnotationRefusalItem,
  AnnotationTextChangeItem,
} from "../../bridge/annotations";
import { annotationChange, removedAnnotation } from "./annotation-change";
import { type PendingAnnotation, pendingIn, setPending } from "./annotation-pending";

/** Ce que Rust fait pour les gestes : les changements à appliquer au texte envoyé, ou un refus ; rien n'est écrit. */
export interface AnnotationCommands {
  annotate(text: string, from: number, to: number, remark: string): Promise<AnnotationOutcomeItem>;
  change(text: string, id: string, remark: string): Promise<AnnotationOutcomeItem>;
  remove(text: string, id: string): Promise<AnnotationOutcomeItem>;
}

/** L'issue d'un geste : écrit, annotation existante (le passage l'est déjà), refusé avec sa raison, ou abandonné. */
export type GestureOutcome =
  | { readonly kind: "written"; readonly id: string }
  | { readonly kind: "existing"; readonly id: string }
  | { readonly kind: "refused"; readonly reason: AnnotationRefusalItem }
  | { readonly kind: "abandoned" };

const ABANDONED: GestureOutcome = { kind: "abandoned" };

/** La demande, puis sa relance une seule fois si le texte a changé avant la réponse. */
export const ATTEMPTS = 2;

/** Avant de quitter la note, on n'attend jamais Rust plus longtemps (millisecondes) : l'annotation est alors abandonnée. */
export const SETTLE_LIMIT_MS = 1000;

/** Vit tant que l'état montré est le même : un autre état (`editor.show`) le détruit et toute réponse est ignorée. */
class Gestures {
  alive = true;
  /** La validation en cours de l'annotation en attente : une seconde validation attend la même réponse. */
  validating: { readonly token: object; readonly outcome: Promise<GestureOutcome> } | null = null;

  destroy() {
    this.alive = false;
  }
}

const gesturesPlugin = ViewPlugin.define(() => new Gestures());

/**
 * La réponse de Rust faite pour le texte montré : demandée sur le texte courant, redemandée une fois s'il a changé
 * avant la réponse ; rien si le geste n'a plus lieu d'être (`still`), si Rust échoue, ou si la relance est en retard.
 */
async function answered(
  view: EditorView,
  ask: (text: string) => Promise<AnnotationOutcomeItem> | null,
  still: () => boolean,
): Promise<AnnotationOutcomeItem | null> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { doc } = view.state;
    const question = ask(doc.toString());
    if (question === null) return null;
    const outcome = await question.catch(() => null);
    if (outcome === null || !still()) return null;
    if (view.state.doc === doc) return outcome;
  }
  return null;
}

/**
 * La transaction qui applique les changements de Rust, avec `extra` (sélection, effets) calculé sur ces changements ; un
 * changement qui récrit le même texte est laissé de côté (rien de changé, rien d'écrit).
 */
function applied(
  view: EditorView,
  changes: readonly AnnotationTextChangeItem[],
  extra: (set: ChangeSet) => TransactionSpec,
  ...marks: readonly TransactionAnnotation<unknown>[]
): TransactionSpec {
  const { state } = view;
  const set = state.changes(
    changes.filter(({ from, to, insert }) => state.sliceDoc(from, to) !== insert),
  );
  return {
    ...extra(set),
    changes: set,
    annotations: [annotationChange.of(true), isolateHistory.of("full"), ...marks],
  };
}

/** Ce que rend un geste sur une annotation existante (modifier, supprimer) une fois sa réponse appliquée. */
function outcomeOf(answer: AnnotationOutcomeItem | null): GestureOutcome {
  if (answer === null) return ABANDONED;
  if (answer.kind === "changed") return { kind: "written", id: answer.id };
  return answer;
}

/** Valide l'annotation en attente `pending` : Rust annote son passage (suivi par la frappe) avec le texte de sa carte. */
async function annotating(
  view: EditorView,
  gestures: Gestures,
  commands: AnnotationCommands,
  token: object,
): Promise<GestureOutcome> {
  const current = () => {
    const pending = pendingIn(view.state);
    return gestures.alive && pending?.token === token ? pending : null;
  };
  const answer = await answered(
    view,
    (text) => {
      const pending = current();
      return pending && commands.annotate(text, pending.from, pending.to, pending.remark());
    },
    () => current() !== null,
  );
  const pending = current();
  if (pending === null) return ABANDONED;
  // Un texte refusé pour `<!--` se corrige dans la carte : l'annotation reste en attente.
  if (answer?.kind === "refused" && answer.reason === "commentOpening") return answer;
  if (answer?.kind !== "changed") {
    view.dispatch({ effects: setPending.of(null) });
    return answer?.kind === "existing" ? answer : ABANDONED;
  }
  view.dispatch(
    applied(view, answer.changes, (set) => ({
      // Le curseur juste après le passage, derrière son renvoi.
      selection: { anchor: set.mapPos(pending.to, 1) },
      effects: setPending.of(null),
    })),
  );
  return { kind: "written", id: answer.id };
}

/** Modifier ou supprimer : la réponse appliquée seulement si l'état montré est le même. */
async function edit(
  view: EditorView,
  ask: (text: string) => Promise<AnnotationOutcomeItem>,
  ...marks: readonly TransactionAnnotation<unknown>[]
): Promise<GestureOutcome> {
  const gestures = view.plugin(gesturesPlugin);
  if (gestures === null) return ABANDONED;
  const answer = await answered(view, ask, () => gestures.alive);
  if (answer?.kind === "changed")
    view.dispatch(applied(view, answer.changes, () => ({}), ...marks));
  return outcomeOf(answer);
}

/** Avant de quitter la note : `validate`, sans attendre plus de `SETTLE_LIMIT_MS` ; au-delà, `abandon`. */
function settled(validate: () => Promise<GestureOutcome>, abandon: () => void): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      abandon();
      resolve();
    }, SETTLE_LIMIT_MS);
    void validate().then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** Les gestes d'annotation d'un éditeur, sur sa vue ; sans `commands`, aucun geste n'a lieu. */
export function annotationGestures(commands: AnnotationCommands | undefined) {
  const parts = (view: EditorView) => {
    const abandon = () => {
      if (pendingIn(view.state) !== null) view.dispatch({ effects: setPending.of(null) });
    };
    const validate = (): Promise<GestureOutcome> => {
      const gestures = view.plugin(gesturesPlugin);
      const pending = pendingIn(view.state);
      if (gestures === null || commands === undefined || pending === null)
        return Promise.resolve(ABANDONED);
      if (gestures.validating?.token !== pending.token) {
        const outcome = annotating(view, gestures, commands, pending.token);
        gestures.validating = { token: pending.token, outcome };
      }
      return gestures.validating.outcome;
    };
    return {
      begin(from: number, to: number, remark: () => string): boolean {
        if (view.plugin(gesturesPlugin) === null || to <= from) return false;
        const pending: PendingAnnotation = { from, to, remark, token: {} };
        view.dispatch({ effects: setPending.of(pending) });
        return true;
      },
      pending: () => {
        const pending = pendingIn(view.state);
        return pending && { from: pending.from, to: pending.to };
      },
      abandon,
      validate,
      settle: (): Promise<void> =>
        pendingIn(view.state) === null ? Promise.resolve() : settled(validate, abandon),
      change: (id: string, remark: string) =>
        commands
          ? edit(view, (text) => commands.change(text, id, remark))
          : Promise.resolve(ABANDONED),
      remove: (id: string) =>
        commands
          ? edit(view, (text) => commands.remove(text, id), removedAnnotation.of(id))
          : Promise.resolve(ABANDONED),
    };
  };
  return { extension: commands ? gesturesPlugin : [], parts };
}
