// Essai de l'application réelle (fiche 0054) : l'état de la fenêtre au moment où un scénario commence ou finit. Une
// fenêtre cachée, sans focus ou dont les images ne se dessinent plus (le moteur retient `requestAnimationFrame` d'une
// fenêtre masquée) explique un scénario qui attend en vain un état de l'écran : le rapport le dit.

/** Au-delà, une image qui ne s'est pas dessinée est tenue pour retenue. */
export const FRAME_LIMIT_MS = 1_000;

export interface WindowState {
  readonly visibility: string;
  readonly focused: boolean;
  /** Le temps d'attente de la prochaine image ; `null` si elle n'est pas venue en `FRAME_LIMIT_MS`. */
  readonly frameMs: number | null;
}

export interface WindowProbe {
  readonly visibility: () => string;
  readonly focused: () => boolean;
  readonly nextFrame: (callback: () => void) => void;
  readonly now: () => number;
  readonly later: (callback: () => void, ms: number) => void;
}

/** La fenêtre réelle. */
export const realWindow: WindowProbe = {
  visibility: () => document.visibilityState,
  focused: () => document.hasFocus(),
  nextFrame: (callback) => void requestAnimationFrame(callback),
  now: () => performance.now(),
  later: (callback, ms) => void setTimeout(callback, ms),
};

export function windowState(probe: WindowProbe = realWindow): Promise<WindowState> {
  return new Promise((resolve) => {
    const started = probe.now();
    let answered = false;
    const answer = (frameMs: number | null) => {
      if (answered) return;
      answered = true;
      resolve({ visibility: probe.visibility(), focused: probe.focused(), frameMs });
    };
    probe.nextFrame(() => answer(Math.round(probe.now() - started)));
    probe.later(() => answer(null), FRAME_LIMIT_MS);
  });
}
