// Carte mentale (fiche 0124, spécification § 8) : jouer un geste sur le fichier par Rust, qui rend la carte telle que le
// fichier la dit ensuite. Rust applique le geste à la version du fichier qu'il lit : un fichier changé ailleurs entre-temps
// ne perd rien ; un geste dont le nœud ou la cible a disparu est refusé, et la carte du fichier remplace alors la nôtre.
import type { MindMapEditItem, MindMapGestureItem, MindMapItem } from "../bridge";

/** La clé de l'erreur de Rust quand un geste est refusé : l'écran n'en produit aucun, le fichier a donc changé. */
export const REFUSED_GESTURE = "erreurs-carte-mentale-geste-refuse";

export interface EditorDeps {
  /** Joue un geste sur le fichier. */
  readonly edit: (gesture: MindMapGestureItem) => Promise<MindMapEditItem>;
  /** Remplace la carte entière (annuler et rétablir). */
  readonly save: (map: MindMapItem) => Promise<void>;
  readonly read: () => Promise<MindMapItem>;
  readonly error: (error: unknown) => void;
}

/** Ce que l'éditeur demande à la carte montrée. */
export interface EditorHost {
  /** Un geste est refusé ou une annulation n'est plus possible : la carte du fichier remplace la carte montrée. */
  reloaded(disk: MindMapItem): void;
  /** Les gestes sont joués, voici le fichier tel qu'il est : il a pu changer ailleurs entre-temps. */
  refreshed(disk: MindMapItem): void;
}

const isRefused = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { key?: unknown }).key === REFUSED_GESTURE;

export class MapEditor {
  /** La carte telle que le fichier l'avait à la dernière lecture ou au dernier geste. */
  private base: MindMapItem = { roots: [], places: [] };
  /** Les gestes se jouent l'un après l'autre : chacun part de la carte que le précédent a rendue. */
  private queue: Promise<void> = Promise.resolve();
  private working = 0;

  constructor(
    private readonly deps: EditorDeps,
    private readonly host: EditorHost,
  ) {}

  /** Un geste est en cours ou attendu. */
  busy(): boolean {
    return this.working > 0;
  }

  /** Joue `task` après les gestes en cours ; quand il n'y en a plus, le fichier est relu pour le montrer tel qu'il est. */
  run(task: () => Promise<void>): void {
    this.working++;
    this.queue = this.queue
      .then(task)
      .catch(this.deps.error)
      .finally(() => {
        if (--this.working > 0) return;
        void this.deps.read().then((disk) => this.host.refreshed(disk), this.deps.error);
      });
  }

  /** Le fichier est lu tel quel. */
  reset(map: MindMapItem): void {
    this.base = map;
  }

  /**
   * Joue le geste ; rend ce que Rust répond, ou `null` s'il n'a pas pu l'être. Refusé, il est remplacé par `instead`
   * s'il y en a un (un ajout dont le parent a disparu devient un nœud racine), sinon la carte du fichier est rechargée ;
   * toute autre erreur est montrée.
   */
  async play(
    gesture: MindMapGestureItem,
    instead?: MindMapGestureItem,
  ): Promise<MindMapEditItem | null> {
    try {
      const done = await this.deps.edit(gesture);
      this.base = done.map;
      return done;
    } catch (error) {
      if (!isRefused(error)) return this.failed(error);
      if (instead !== undefined) return this.play(instead);
      await this.reload();
      return null;
    }
  }

  /**
   * Annuler ou rétablir : la carte entière remplace le fichier, s'il n'a pas changé ailleurs depuis ; sinon il est
   * rechargé. Un fichier qui ne se relit pas n'est pas écrasé : l'erreur de lecture est montrée.
   */
  async replace(map: MindMapItem): Promise<void> {
    try {
      const disk = await this.deps.read();
      if (JSON.stringify(disk) !== JSON.stringify(this.base)) return this.host.reloaded(disk);
      await this.deps.save(map);
      this.base = map;
    } catch (error) {
      this.deps.error(error);
    }
  }

  private failed(error: unknown): null {
    this.deps.error(error);
    return null;
  }

  private async reload(): Promise<void> {
    try {
      this.host.reloaded(await this.deps.read());
    } catch (error) {
      this.deps.error(error);
    }
  }
}
