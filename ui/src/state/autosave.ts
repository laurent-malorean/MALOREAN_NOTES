import type { SaveResult } from "../bridge/generated/SaveResult";

/** Délai sans frappe avant d'enregistrer. */
export const AUTOSAVE_DELAY_MS = 600;

/** Programme une exécution différée ; rend de quoi l'annuler. */
export interface Scheduler {
  schedule(run: () => void): () => void;
}

export const timerScheduler = (delayMs = AUTOSAVE_DELAY_MS): Scheduler => ({
  schedule: (run) => {
    const id = setTimeout(run, delayMs);
    return () => clearTimeout(id);
  },
});

export interface AutosaveOptions {
  readonly path: string;
  /** L'empreinte de la note telle qu'elle a été lue : Rust y voit si elle a changé ailleurs. */
  readonly fingerprint: string;
  readonly scheduler: Scheduler;
  readonly save: (path: string, content: string, fingerprint: string) => Promise<SaveResult>;
  /** Appelé après chaque enregistrement : chemin (peut-être renommé), copie de conflit éventuelle. */
  readonly onSaved: (result: SaveResult) => void;
  readonly onError?: (error: unknown) => void;
  /** Appelé quand plus rien n'attend d'être enregistré et qu'aucun enregistrement ne court (jamais après un échec : le texte attend encore). */
  readonly onIdle?: () => void;
}

export interface Autosave {
  /** Signale une modification ; l'enregistrement suit après une pause. */
  edit(content: string): void;
  /** Enregistre tout de suite ce qui ne l'est pas encore. */
  flush(): Promise<void>;
  /** Rien n'attend d'être enregistré, et aucun enregistrement n'est en cours. */
  isIdle(): boolean;
  /** L'empreinte de la note telle qu'elle a été lue ou enregistrée en dernier. */
  fingerprint(): string;
  /** La note a été relue sur le disque : c'est désormais cette version que l'on connaît. */
  adopt(fingerprint: string): void;
}

/** Un enregistrement à la fois, toujours le dernier texte remis. */
export interface LatestSaver {
  /** Remet un texte ; il remplace celui qui attendait encore. */
  put(content: string): void;
  /** Enregistre tout de suite ce qui attend ; la promesse se tient à la fin (un échec garde le texte pour la fois suivante). */
  flush(): Promise<void>;
  /** Rien n'attend d'être enregistré, et aucun enregistrement n'est en cours. */
  isIdle(): boolean;
}

/**
 * Le cœur commun des enregistrements au fil de la frappe (notes, texte de l'Inbox) : un seul enregistrement à la fois,
 * toujours le dernier texte ; après un échec, `onError` est appelé et le texte attend la prochaine remise ou `flush` ;
 * `onIdle` quand plus rien n'attend (jamais après un échec).
 */
export function createLatestSaver(
  save: (content: string) => Promise<void>,
  events: { onError?: (error: unknown) => void; onIdle?: () => void } = {},
): LatestSaver {
  let unsaved: string | null = null;
  let running: Promise<void> | null = null;

  const saveUntilDone = async () => {
    while (unsaved !== null) {
      const content = unsaved;
      unsaved = null;
      try {
        await save(content);
      } catch (error) {
        unsaved ??= content;
        events.onError?.(error);
        return;
      }
    }
  };

  return {
    put(content) {
      unsaved = content;
    },
    flush() {
      running ??= saveUntilDone().finally(() => {
        running = null;
        if (unsaved === null) events.onIdle?.();
      });
      return running;
    },
    isIdle: () => unsaved === null && running === null,
  };
}

/**
 * Enregistrement automatique d'une note : un seul enregistrement à la fois,
 * toujours la dernière version, sous le nom de fichier le plus récent.
 */
export function createAutosave(options: AutosaveOptions): Autosave {
  let path = options.path;
  let fingerprint = options.fingerprint;
  let cancelTimer: (() => void) | null = null;
  const saver = createLatestSaver(
    async (content) => {
      const result = await options.save(path, content, fingerprint);
      path = result.path;
      fingerprint = result.fingerprint;
      options.onSaved(result);
    },
    { onError: options.onError, onIdle: options.onIdle },
  );

  const start = (): Promise<void> => {
    cancelTimer?.();
    cancelTimer = null;
    return saver.flush();
  };

  return {
    edit(content) {
      saver.put(content);
      cancelTimer?.();
      cancelTimer = options.scheduler.schedule(() => void start());
    },
    flush: start,
    isIdle: () => saver.isIdle(),
    fingerprint: () => fingerprint,
    adopt(known) {
      fingerprint = known;
    },
  };
}
