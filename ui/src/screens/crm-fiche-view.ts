// La fiche d'une entreprise ou d'une personne à la place de l'éditeur d'une colonne (fiche 0063,
// spécification § 9), repli quand la fiche est ouverte comme une note (fiche 0144) : Rust lit et écrit les
// fichiers ; cet hôte lit le CRM, le rend au dessin de la fiche (`crm-fiche-render.ts`) et, à chaque geste,
// le relit. La fenêtre d'une action ouverte depuis la fiche est la même que celle du CRM (fiche 0062).
import type { CrmBackend } from "./crm-view";
import { NO_FILTERS } from "../state/crm";
import { crmFichePath, type FicheKind, type FicheTarget } from "../state/crm-fiche";
import { type FicheHost, FicheRender } from "./crm-fiche-render";
import { type ActionWindow, createActionWindow, type Start } from "./crm-action-window";

export { goneText } from "./crm-fiche-render";

export interface FicheViewDeps {
  readonly backend: CrmBackend;
  readonly target: FicheTarget;
  readonly confirm: (question: string, confirm: string) => Promise<boolean>;
  readonly error: (error: unknown) => void;
  /** Ouvre une autre fiche, dans la colonne. */
  readonly openFiche: (path: string) => void;
  /** La fenêtre d'une action : fait choisir une note, ouvre une note par son titre, dit quelque chose, ouvre la fiche d'une personne. */
  readonly chooseNote: () => Promise<string | null>;
  readonly openNote: (title: string) => void;
  readonly notice: (message: string) => void;
  readonly openPerson: (reference: string) => void;
}

export interface FicheView {
  readonly element: HTMLElement;
  /** Relit le CRM sur le disque et redessine la fiche. */
  reload(): Promise<void>;
  destroy(): void;
}

class FicheScreen implements FicheView {
  private readonly render: FicheRender;
  private data: Awaited<ReturnType<CrmBackend["readCrm"]>> | null = null;
  private win: ActionWindow | null = null;
  private generation = 0;

  constructor(private readonly deps: FicheViewDeps) {
    this.render = new FicheRender({
      backend: deps.backend,
      target: deps.target,
      host: this.host(),
    });
  }

  get element(): HTMLElement {
    return this.render.element;
  }

  destroy(): void {
    this.win?.close();
    this.generation += 1;
    this.element.remove();
  }

  async reload(): Promise<void> {
    const generation = (this.generation += 1);
    try {
      const { backend, target } = this.deps;
      const data = await backend.readCrm(target.crm, NO_FILTERS, null);
      if (generation !== this.generation) return;
      this.data = data;
      this.render.update(data);
      this.win?.update(data);
    } catch (error) {
      if (generation === this.generation) this.deps.error(error);
    }
  }

  private host(): FicheHost {
    const { deps } = this;
    return {
      gesture: (run) => this.gesture(run),
      confirm: deps.confirm,
      openFiche: (kind: FicheKind, name: string) =>
        deps.openFiche(crmFichePath(deps.target.crm, kind, name)),
      openAction: (name) => this.showWindow({ kind: "existing", name }),
      newAction: (person) => this.showWindow({ kind: "new", prefill: { person } }),
    };
  }

  /** Un geste : l'écran relit toujours le CRM ensuite, réussi ou refusé, pour montrer ce qu'il en est. */
  private async gesture(run: () => Promise<unknown>): Promise<boolean> {
    let done = true;
    try {
      await run();
    } catch (error) {
      done = false;
      this.deps.error(error);
    }
    await this.reload();
    return done;
  }

  /** Ouvre la fenêtre d'une action, la précédente fermée d'abord ; elle est la même que celle du CRM (fiche 0062). */
  private showWindow(start: Start): void {
    const data = this.data;
    if (data === null) return;
    this.win?.close();
    const { backend, target, error, confirm, chooseNote, openNote, notice, openPerson } = this.deps;
    const path = target.crm;
    this.win = createActionWindow(data, start, {
      ...{ confirm, chooseNote, openNote, notice, error, openPerson },
      change: (action, change) => this.gesture(() => backend.changeCrmAction(path, action, change)),
      create: (draft) => this.gesture(() => backend.createCrmAction(path, draft)),
      remove: (action) => this.gesture(() => backend.deleteCrmAction(path, action)),
      openAddress: (url) => void backend.openWebAddress(url).catch(error),
      copy: async (text) => void (await backend.copyPlainText(text)),
      closed: () => void (this.win = null),
    });
  }
}

export function createFicheView(deps: FicheViewDeps): FicheView {
  return new FicheScreen(deps);
}
