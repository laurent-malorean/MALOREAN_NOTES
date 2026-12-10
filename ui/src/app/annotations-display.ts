// L'affichage du panneau des annotations, pour toutes les notes (`doc/specs/annotations.md`, § 2.2) : un réglage gardé
// par Rust, qui en donne seul la valeur par défaut (montré). Tant que Rust n'a pas répondu, l'affichage n'est pas connu
// (`null`) et aucun panneau n'est montré. Un choix fait avant la réponse l'emporte sur elle ; il est montré aussitôt,
// puis gardé par Rust (un échec se dit, le choix reste à l'écran pour la session).
import type * as Bridge from "../bridge";

export interface AnnotationsDisplayDeps {
  readonly backend: Pick<typeof Bridge, "annotationsPanelShown" | "chooseAnnotationsPanelShown">;
  error(error: unknown): void;
}

export interface AnnotationsDisplay {
  /** Le panneau est-il montré ? `null` : pas encore lu. */
  shown(): boolean | null;
  /** Montre (`true`) ou masque (`false`) le panneau, partout, et garde le choix. */
  choose(shown: boolean): void;
  /** Masque le panneau s'il est montré, le montre sinon (commande, bouton de la colonne). */
  toggle(): void;
  /** Suit l'affichage : `listener` est appelé à chaque changement ; rend de quoi ne plus le suivre. */
  watch(listener: () => void): () => void;
}

export function createAnnotationsDisplay(deps: AnnotationsDisplayDeps): AnnotationsDisplay {
  let current: boolean | null = null;
  let chosen = false;
  const listeners = new Set<() => void>();
  const set = (shown: boolean) => {
    if (current === shown) return;
    current = shown;
    for (const listener of [...listeners]) listener();
  };
  deps.backend.annotationsPanelShown().then((shown) => {
    if (!chosen) set(shown);
  }, deps.error);
  const choose = (shown: boolean) => {
    chosen = true;
    if (current === shown) return;
    set(shown);
    deps.backend.chooseAnnotationsPanelShown(shown).catch(deps.error);
  };
  return {
    shown: () => current,
    choose,
    toggle: () => choose(current === false),
    watch(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
