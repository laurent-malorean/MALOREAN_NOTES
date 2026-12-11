// La modification d'une carte du panneau des annotations (`./annotations-panel`) : la zone de texte posée sur une carte
// lue ou sur la carte neuve de l'annotation en attente, son enregistrement (Cmd+Entrée, « Enregistrer », un clic
// ailleurs), son abandon (Échap, « Annuler », après « Abandonner ce texte ? » si un texte a changé), le refus de Rust
// écrit dans la carte, et le focus rendu à la fin. Le panneau garde la liste et ses cartes ; il lui confie l'édition.
import { t } from "../../i18n";
import type { AnnotationRefusalItem } from "../../bridge/annotations";
import {
  type EditOutcome,
  editOutcome,
  type PanelPending,
  quote,
  refusalText,
  typedChange,
} from "../../state/annotations";
import { type AnnotationInput, annotationInput } from "./annotations-panel-input";
import { frame } from "./annotations-panel-parts";

/** Les rappels dont l'édition a besoin (une partie de ceux du panneau). */
export interface EditingCallbacks {
  /** Enregistrer le texte modifié de l'annotation `id`. */
  readonly change: (id: string, text: string) => Promise<AnnotationRefusalItem | null>;
  /** Valider l'annotation en attente avec le texte de sa carte. */
  readonly validate: () => Promise<AnnotationRefusalItem | null>;
  /** Abandonner l'annotation en attente, sans rien écrire. */
  readonly abandon: () => void;
  /** Rendre le focus au texte de la note. */
  readonly focusText: () => void;
  /** Demander s'il faut abandonner le texte tapé ; `signal` interrompu, la question se ferme sans réponse. */
  readonly confirmDiscard: (signal: AbortSignal) => Promise<boolean>;
}

/** Ce que l'édition demande au panneau. */
export interface EditingHost {
  readonly callbacks: EditingCallbacks;
  /** La génération de la liste : elle change quand une autre note est montrée. */
  readonly generation: () => number;
  /** Le panneau remet ses cartes en ordre : un focus perdu n'est pas un clic ailleurs. */
  readonly laying: () => boolean;
  /** Un identifiant neuf, propre au panneau. */
  readonly nextId: (what: string) => string;
}

/** D'où la modification a commencé : le focus y revient à la fin. */
export type Origin = "text" | "card";

/** Une carte lue de la liste. */
export interface CardView {
  readonly id: string;
  readonly li: HTMLLIElement;
  readonly card: HTMLElement;
  readonly quote: HTMLElement;
  readonly text: HTMLElement;
  passage: string;
  remark: string;
  from: number;
}

/** Une modification en cours : d'une carte lue, ou de la carte neuve de l'annotation en attente (`view` nul). */
export interface Session {
  readonly view: CardView | null;
  readonly card: HTMLElement;
  readonly field: HTMLTextAreaElement;
  readonly input: AnnotationInput;
  /** Le texte au départ : « Annuler » demande confirmation si le texte tapé en diffère. */
  readonly initial: string;
  readonly origin: Origin;
  /** La génération de la liste au départ : une autre note a été montrée depuis si elle a changé. */
  readonly generation: number;
  done: boolean;
  sending: boolean;
  returnFocus: boolean;
  /** La question « Abandonner ce texte ? » en cours : le focus parti vers elle n'est pas un clic ailleurs. */
  asking: AbortController | null;
}

/** La carte neuve de l'annotation en attente, et sa place (`from`) parmi les cartes lues. */
export interface PendingView {
  readonly li: HTMLLIElement;
  readonly cite: HTMLElement;
  readonly from: number;
  readonly session: Session;
}

type Ending = "save" | "escape" | "blur";

/** Ce que devient la zone de texte quand on la quitte : `escape` rend toujours l'ancien texte (ou abandonne). */
function outcomeOf(session: Session, how: Ending): EditOutcome {
  if (how === "escape") return session.view === null ? "abandon" : "revert";
  return editOutcome(session.view?.remark ?? null, session.field.value);
}

/** L'édition des cartes d'un panneau : une seule carte à la fois, lue ou en attente. */
export class CardEditing {
  /** La carte en modification. */
  editing: Session | null = null;
  /** L'annotation en attente. */
  pending: PendingView | null = null;

  constructor(private readonly host: EditingHost) {}

  /** Met la carte lue `view` en modification (ou y rend le focus si elle l'est déjà). */
  open(view: CardView, origin: Origin): void {
    if (this.editing?.view === view) {
      this.editing.field.focus();
      return;
    }
    if (this.editing !== null) this.finish(this.editing, "blur");
    view.text.hidden = true;
    this.startSession(view, view.card, view.passage, origin);
  }

  /** La carte lue `view` disparaît (ou la liste est oubliée) : sa modification prend fin sans rien envoyer. */
  drop(view: CardView | "any"): void {
    const session = this.editing;
    if (session === null || session.view === null) return;
    if (view !== "any" && session.view !== view) return;
    session.done = true;
    this.stopAsking(session);
    this.editing = null;
  }

  /**
   * L'annotation en attente : sa carte neuve (rendue, à poser puis à focaliser par le panneau) ; `null` : elle prend fin.
   * Déjà en attente, sa carte cite seulement le nouveau passage, à sa nouvelle place.
   */
  pend(next: PanelPending | null): Session | null {
    if (next !== null && this.pending !== null) {
      this.repend(this.pending, next);
      return null;
    }
    this.dropPending();
    if (next === null) return null;
    if (this.editing !== null) this.finish(this.editing, "blur");
    const { li, card, cite, remove } = frame(next.passage);
    card.classList.add("annotation-card-pending");
    const session = this.startSession(null, card, next.passage, "text");
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      this.finish(session, "escape");
    });
    this.pending = { li, cite, from: next.from, session };
    return session;
  }

  /** Le texte tapé dans la carte de l'annotation en attente ; vide sans elle. */
  pendingText(): string {
    return this.pending?.session.field.value ?? "";
  }

  /** Le panneau n'est plus montré : une question en cours se ferme. */
  dispose(): void {
    if (this.editing !== null) this.stopAsking(this.editing);
  }

  /** Le passage de l'annotation en attente a changé (relu ailleurs) : sa carte le cite, son texte et le focus restent. */
  private repend(pending: PendingView, next: PanelPending): void {
    const { session } = pending;
    session.card.setAttribute(
      "aria-label",
      t("annotations-carte", { passage: quote(next.passage) }),
    );
    pending.cite.textContent = t("annotations-citation", { texte: quote(next.passage) });
    session.field.setAttribute(
      "aria-label",
      t("annotations-texte", { passage: quote(next.passage) }),
    );
    this.pending = { ...pending, from: next.from };
  }

  private refuse(session: Session, reason: AnnotationRefusalItem): void {
    session.card.classList.add("annotation-card-refused");
    session.field.setAttribute("aria-invalid", "true");
    session.input.help.textContent = refusalText(reason);
  }

  private clearRefusal(session: Session): void {
    session.card.classList.remove("annotation-card-refused");
    session.field.removeAttribute("aria-invalid");
    session.input.help.textContent = t("annotations-aide-edition");
  }

  /** La zone de texte, ses boutons et le cadre de la modification, posés sur la carte. */
  private startSession(
    view: CardView | null,
    card: HTMLElement,
    passage: string,
    origin: Origin,
  ): Session {
    const initial = view?.remark ?? "";
    const session: Session = {
      view,
      card,
      origin,
      initial,
      generation: this.host.generation(),
      done: false,
      sending: false,
      returnFocus: false,
      asking: null,
      ...this.inputFor(initial, passage, () => session),
    };
    const { field } = session;
    card.classList.add("annotation-card-editing");
    card.append(field, session.input.footer);
    field.addEventListener("focusout", (event) => {
      const to = event.relatedTarget;
      if (this.host.laying() || session.asking !== null) return;
      if (!(to instanceof Node && card.contains(to))) this.finish(session, "blur");
    });
    this.editing = session;
    field.setSelectionRange(field.value.length, field.value.length);
    field.focus();
    session.input.fit();
    return session;
  }

  /** La saisie d'une session, reliée à elle (`session` la rend une fois créée). */
  private inputFor(initial: string, passage: string, session: () => Session) {
    const input = annotationInput(initial, passage, this.host.nextId("help"), {
      save: () => this.finish(session(), "save"),
      cancel: () => this.cancel(session()),
      input: () => this.clearRefusal(session()),
    });
    return { input, field: input.field };
  }

  /** « Annuler » ou Échap : sans texte changé, on annule ; sinon on demande d'abord s'il faut l'abandonner. */
  private cancel(session: Session): void {
    if (session.done || session.sending || session.asking !== null) return;
    if (!typedChange(session.initial, session.field.value)) {
      this.finish(session, "escape");
      return;
    }
    const asking = new AbortController();
    session.asking = asking;
    void this.host.callbacks.confirmDiscard(asking.signal).then((discard) => {
      if (session.asking !== asking) return;
      session.asking = null;
      if (session.done || asking.signal.aborted) return;
      if (discard) this.finish(session, "escape");
      else session.field.focus();
    });
  }

  /** La question en cours de `session`, s'il y en a une, se ferme sans réponse : son contexte a disparu. */
  private stopAsking(session: Session): void {
    session.asking?.abort();
    session.asking = null;
  }

  /** La carte revient au repos : la zone de texte et ses boutons disparaissent. */
  private endEdit(session: Session): void {
    session.done = true;
    this.stopAsking(session);
    if (this.editing === session) this.editing = null;
    session.field.remove();
    session.input.footer.remove();
    session.card.classList.remove("annotation-card-editing", "annotation-card-refused");
    if (session.view !== null) session.view.text.hidden = false;
  }

  private dropPending(): void {
    if (this.pending === null) return;
    this.pending.session.done = true;
    this.stopAsking(this.pending.session);
    if (this.editing === this.pending.session) this.editing = null;
    this.pending.li.remove();
    this.pending = null;
  }

  private giveFocusBack(session: Session): void {
    if (session.origin === "card" && session.view !== null) session.view.card.focus();
    else this.host.callbacks.focusText();
  }

  /** Enregistrer, Échap ou le focus qui part : enregistrer, abandonner ou rendre l'ancien texte. */
  private finish(session: Session, how: Ending): void {
    if (session.done) return;
    if (session.sending) {
      if (how === "blur") session.returnFocus = false;
      return;
    }
    session.returnFocus = how !== "blur";
    if (outcomeOf(session, how) === "save") {
      this.send(session);
      return;
    }
    if (session.view === null) {
      this.dropPending();
      this.host.callbacks.abandon();
      if (session.returnFocus) this.host.callbacks.focusText();
    } else {
      this.endEdit(session);
      if (session.returnFocus) this.giveFocusBack(session);
    }
  }

  /** Demande l'enregistrement ; la zone reste là (en lecture seule) jusqu'à la réponse, qui peut être un refus. */
  private send(session: Session): void {
    session.sending = true;
    session.field.readOnly = true;
    session.input.saveButton.disabled = true;
    const { callbacks } = this.host;
    const answer =
      session.view === null
        ? callbacks.validate()
        : callbacks.change(session.view.id, session.field.value);
    void answer.then((refusal) => this.answered(session, refusal));
  }

  /** La réponse de Rust : ignorée si une autre note est montrée depuis ; un refus garde la carte en modification. */
  private answered(session: Session, refusal: AnnotationRefusalItem | null): void {
    if (session.generation !== this.host.generation()) return;
    if (refusal !== null) {
      if (session.done) return;
      session.sending = false;
      session.field.readOnly = false;
      session.input.fit();
      this.refuse(session, refusal);
    } else if (session.view === null) {
      if (session.returnFocus) this.host.callbacks.focusText();
    } else if (!session.done) {
      this.endEdit(session);
      if (session.returnFocus) this.giveFocusBack(session);
    }
  }
}
