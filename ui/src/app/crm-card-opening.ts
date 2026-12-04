// Ouvrir une fiche de CRM (action, projet, personne, entreprise) : dans son CRM, qui la montre,
// et non comme une note (spécification du CRM, § 12 ; fiche 0144). Un seul endroit décide « ce
// chemin est une fiche, à montrer dans son CRM, sinon une note » : la recherche, les liens
// `[[…]]`, les liens entrants, Récentes, l'ouverture rapide et les favoris y passent tous.
import type * as Bridge from "../bridge";
import { cardTabsConverted } from "../state/card-tabs";
import { type Columns, notePlaced, type Placement, shownNote } from "../state/columns";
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
  /**
   * Les colonnes gardées d'avant la fiche 0144 montraient une fiche dans un onglet à part : chaque
   * onglet d'une fiche de CRM montre son CRM, et `reveals` dit, par colonne, la fiche à montrer
   * (celle de l'onglet actif). Lecture seule : les fichiers ne sont pas réécrits.
   */
  restored(columns: Columns): Promise<RestoredColumns>;
}

export interface RestoredColumns {
  readonly columns: Columns;
  /** Par identifiant de colonne : la fiche que son CRM doit montrer. */
  readonly reveals: ReadonlyMap<number, CardToReveal>;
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
      // Une note ou un CRM illisible n'est pas une fiche à montrer : la note s'ouvre comme une note ordinaire, qui montrera elle-même l'erreur de lecture.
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
  const restored = async (saved: Columns): Promise<RestoredColumns> => {
    const paths = [...new Set(saved.list.flatMap((column) => column.tabs.map((tab) => tab.note)))];
    const found = await Promise.all(paths.map(async (path) => [path, await cardAt(path)] as const));
    const cards = new Map(
      found.filter((entry): entry is [string, CardToReveal] => entry[1] !== null),
    );
    const reveals = new Map<number, CardToReveal>();
    for (const column of saved.list) {
      const card = cards.get(shownNote(column) ?? "");
      if (card !== undefined) reveals.set(column.id, card);
    }
    const crmOf = new Map([...cards].map(([path, card]) => [path, card.crm] as const));
    return { columns: cardTabsConverted(saved, crmOf), reveals };
  };
  return { cardAt, reveal, open, restored };
}
