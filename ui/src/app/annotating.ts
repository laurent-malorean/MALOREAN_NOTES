// « Annoter » lancé de l'extérieur de la colonne : la palette, le raccourci Cmd+Maj+M, le menu natif « Édition » et le
// choix du menu de la sélection (`doc/specs/annotations.md`, § 2.9 ; `doc/changes/annotations/technical-plan.md`, § 5.3).
// Aucune règle d'annotation ici : Rust dit la cible de la sélection (passage neuf, annotation existante ou refus) et le
// texte de chaque refus vient du catalogue ; la colonne ouvre la carte par son accès aux annotations. Une réponse de
// Rust arrivée après que la note, le texte ou la sélection a changé n'ouvre rien : la plus récente demande l'emporte. Le
// geste n'est jamais perdu en silence : si rien ne s'ouvre parce que la sélection a changé, un message le dit.
import type * as Bridge from "../bridge";
import type { AnnotationTargetItem } from "../bridge";
import type { MenuEntry } from "../components/assembled/context-menu";
import { t } from "../i18n";
import type { Pane } from "../screens/note-pane";
import { refusalText } from "../state/annotations";
import { commandShortcut } from "../state/commands";
import type { OpenColumns } from "./columns";
import type { MessageKind } from "./messages";

export interface AnnotatingDeps {
  readonly backend: Pick<typeof Bridge, "annotationTarget">;
  readonly columns: Pick<OpenColumns, "activePane">;
  /** Montre un message quelques secondes. */
  show(message: string, kind?: MessageKind): void;
  error(error: unknown): void;
}

export interface Annotating {
  /**
   * Pourquoi « Annoter » n'est pas possible sur la colonne active, sans demander à Rust : un contenu qui ne s'annote pas,
   * ou aucune sélection ; rien si on peut demander. C'est le grisé de la palette.
   */
  unavailable(): string | null;
  /** Annote la sélection de la colonne active (palette, raccourci, menu natif) ; sans sélection, ouvre l'annotation du curseur. */
  annotate(): void;
  /**
   * Le choix « Annoter » du menu de la sélection de `pane` : rien si le contenu ne s'annote pas, ou si la réponse de Rust
   * arrive après un changement de la note, du texte ou de la sélection ; grisé avec sa raison si Rust refuse. Choisi
   * après un changement de la note, du texte ou de la sélection, il n'ouvre rien et le dit (`changed`).
   */
  entry(pane: Pane): Promise<MenuEntry | null>;
  /** Dit que la sélection a changé avant que le geste aboutisse : rien ne s'est ouvert, il faut sélectionner de nouveau. */
  changed(): void;
}

/**
 * Retient ce que la colonne montre (la note, son texte, la sélection) ; rend de quoi demander si c'est encore le cas :
 * une réponse de Rust n'a de sens que pour ce qui était montré quand la demande est partie.
 */
export function sameContext(pane: Pane): () => boolean {
  const before = { note: pane.note(), text: pane.editor.content(), ...pane.editor.selectedRange() };
  return () => {
    const { from, to } = pane.editor.selectedRange();
    return (
      pane.note() === before.note &&
      pane.editor.content() === before.text &&
      from === before.from &&
      to === before.to
    );
  };
}

/** Le panneau de la colonne, si elle annote (une note qu'on écrit que Rust dit annotable). */
function annotatingPane(pane: Pane) {
  const { annotations } = pane;
  return annotations !== null && pane.note() !== null && annotations.available()
    ? annotations
    : null;
}

/** Ouvre la carte que dit la cible ; un refus se dit par un message. */
function openTarget(deps: AnnotatingDeps, pane: Pane, target: AnnotationTargetItem): void {
  const annotations = annotatingPane(pane);
  if (annotations === null) return;
  if (target.kind === "new") annotations.begin(target.from, target.to);
  else if (target.kind === "annotated") annotations.open(target.id);
  else deps.show(refusalText(target.reason), "info");
}

function empty(pane: Pane): boolean {
  const { from, to } = pane.editor.selectedRange();
  return from === to;
}

function unavailable(pane: Pane): string | null {
  if (annotatingPane(pane) === null) return refusalText("notAnnotable");
  return empty(pane) ? refusalText("noSelection") : null;
}

export function createAnnotating(deps: AnnotatingDeps): Annotating {
  let latest = 0;
  const changed = () => deps.show(refusalText("position"), "info");
  /**
   * La cible de la sélection de `pane`, rien si Rust échoue ou si une réponse plus récente est attendue (elle seule
   * répondra), ou si le contexte a changé (`said` : on dit alors que la sélection a changé).
   */
  const targetOf = async (pane: Pane, said: boolean): Promise<AnnotationTargetItem | null> => {
    const ticket = ++latest;
    const same = sameContext(pane);
    const { from, to } = pane.editor.selectedRange();
    let target: AnnotationTargetItem;
    try {
      target = await deps.backend.annotationTarget(pane.editor.content(), from, to);
    } catch (error) {
      if (ticket === latest) deps.error(error);
      return null;
    }
    if (ticket !== latest) return null;
    if (same()) return target;
    if (said) changed();
    return null;
  };
  const open = (pane: Pane, target: AnnotationTargetItem) => openTarget(deps, pane, target);
  return {
    unavailable: () => unavailable(deps.columns.activePane()),
    changed,
    annotate() {
      const pane = deps.columns.activePane();
      const annotations = annotatingPane(pane);
      if (annotations === null) return deps.show(refusalText("notAnnotable"), "info");
      if (!empty(pane))
        return void targetOf(pane, true).then((target) => target && open(pane, target));
      // Sans sélection : l'annotation du passage où est le curseur s'ouvre, sinon il faut d'abord sélectionner.
      if (!annotations.openAtCursor()) deps.show(refusalText("noSelection"), "info");
    },
    async entry(pane) {
      if (annotatingPane(pane) === null) return null;
      const same = sameContext(pane);
      // Le menu de la sélection dit lui-même qu'il ne s'ouvre pas parce que la sélection a changé.
      const target = await targetOf(pane, false);
      if (target === null) return null;
      const refused = target.kind === "refused" ? refusalText(target.reason) : null;
      return {
        label: t("annotations-annoter"),
        icon: "annotate",
        ...{ shortcut: commandShortcut("annotate-selection") ?? "", separatorBefore: true },
        ...(refused === null ? {} : { disabled: true, help: refused }),
        run: () => {
          // Un choix grisé ne se choisit pas : sa raison est déjà dite par sa bulle.
          if (refused !== null) return;
          if (same()) open(pane, target);
          else changed();
        },
      };
    },
  };
}
