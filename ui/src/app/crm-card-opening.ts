// Ouvrir une fiche de CRM (action, projet, personne, entreprise) : dans son CRM, qui la montre,
// et non comme une note (spécification du CRM, § 12 ; fiche 0144). Un seul endroit décide « ce
// chemin est une fiche, à montrer dans son CRM, sinon une note » : la recherche, les liens
// `[[…]]`, les liens entrants, Récentes, l'ouverture rapide et les favoris y passent tous.
import type * as Bridge from "../bridge";
import { notePlaced, type Placement } from "../state/columns";
import { isCrmContent } from "../state/crm";
import { type CardToReveal, cardOfNote, isCardPath } from "../state/crm-reveal";
import type { OpenColumns } from "./columns";

export interface CardOpeningDeps {
  readonly backend: Pick<typeof Bridge, "readNote">;
  readonly columns: Pick<OpenColumns, "openNote" | "update" | "activePane">;
}

export interface CardOpening {
  /**
   * La fiche de CRM que désigne ce chemin, à montrer dans son CRM ; `null` pour tout le reste :
   * une note, un fichier rangé comme une fiche sans en être une, une fiche dont le CRM est
   * introuvable ou n'est pas un CRM. Ne lit le fichier que si son chemin est celui d'une fiche.
   */
  cardAt(path: string): Promise<CardToReveal | null>;
  /**
   * Ouvre le CRM de la fiche (ici, ou à `placement`), puis le lui fait montrer ; `beforeReveal`
   * est appelé entre les deux.
   */
  reveal(card: CardToReveal, placement?: Placement, beforeReveal?: () => void): Promise<void>;
  /** Ouvre le contenu de ce chemin (ici, ou à `placement`) : une fiche dans son CRM, sinon une note. Vrai pour une fiche. */
  open(path: string, placement?: Placement): Promise<boolean>;
}

export function createCardOpening({ backend, columns }: CardOpeningDeps): CardOpening {
  const cardAt = async (path: string) => {
    if (!isCardPath(path)) return null;
    try {
      const card = cardOfNote(path, (await backend.readNote(path)).content);
      return card !== null && isCrmContent((await backend.readNote(card.crm)).content)
        ? card
        : null;
    } catch {
      return null;
    }
  };
  const place = (path: string, placement?: Placement) =>
    placement === undefined
      ? columns.openNote(path)
      : columns.update((now) => notePlaced(now, path, placement));
  const reveal = async (card: CardToReveal, placement?: Placement, beforeReveal?: () => void) => {
    await place(card.crm, placement);
    beforeReveal?.();
    columns.activePane().revealCrmCard(card);
  };
  const open = async (path: string, placement?: Placement) => {
    const card = await cardAt(path);
    if (card === null) return place(path, placement).then(() => false);
    await reveal(card, placement);
    return true;
  };
  return { cardAt, reveal, open };
}
