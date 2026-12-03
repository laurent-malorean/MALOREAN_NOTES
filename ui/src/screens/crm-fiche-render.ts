// Le dessin d'une fiche d'entreprise ou de personne (fiche 0063, spécification § 9), sans savoir où elle
// est montrée : dans le panneau d'un CRM (fiche 0144) ou, par repli, à la place de l'éditeur d'une colonne.
// Qui l'héberge lui donne le CRM lu (`update`) et ce que les gestes de la fiche demandent (`FicheHost`) ;
// une saisie en cours (un champ, les notes) est retrouvée après chaque dessin.
import type { CrmItem } from "../bridge";
import { t } from "../i18n";
import { lookupsOf } from "../state/crm-card";
import type { FicheKind, FicheTarget } from "../state/crm-fiche";
import { companyFiche } from "./crm-fiche-company";
import { personFiche } from "./crm-fiche-person";
import { type FicheBackend, type FicheContext, newFicheState } from "./crm-fiche-ui";
import { h } from "../components/base/element";
import "./crm-lists.css";

/** Ce que dit la fiche dont l'entreprise ou la personne n'existe plus (§ 10). */
export const goneText = () => t("crm-fiche-disparue");

/** Ce que l'hôte d'une fiche fait pour elle. */
export interface FicheHost {
  /** Un geste : l'hôte relit le CRM ensuite et le rend à la fiche ; vrai si le geste a réussi. */
  readonly gesture: (run: () => Promise<unknown>) => Promise<boolean>;
  readonly confirm: (question: string, confirm: string) => Promise<boolean>;
  /** Ouvre la fiche d'une autre entreprise ou personne. */
  readonly openFiche: (kind: FicheKind, name: string) => void;
  /** Ouvre la fenêtre de l'action `reference` (§ 8). */
  readonly openAction: (reference: string) => void;
  /** Ouvre la fenêtre d'une nouvelle action, la personne déjà donnée (§ 9.2). */
  readonly newAction: (person: string) => void;
}

export interface FicheRenderDeps {
  readonly backend: FicheBackend;
  readonly target: FicheTarget;
  readonly host: FicheHost;
}

/** Le champ qui a le curseur au moment du dessin : sa clé, et la sélection qu'il avait. */
interface KeptFocus {
  readonly key: string;
  readonly start: number | null;
  readonly end: number | null;
}

export class FicheRender {
  readonly element = h("div", "crm-fiche");
  private readonly state = newFicheState();
  private data: CrmItem | null = null;
  private focusKey: string | null = null;
  private redrawing = false;

  constructor(private readonly deps: FicheRenderDeps) {
    this.element.dataset.kind = deps.target.kind;
  }

  /** Le CRM vient d'être lu : la fiche se redessine. */
  update(data: CrmItem): void {
    this.data = data;
    this.render();
  }

  private context(data: CrmItem): FicheContext {
    const { backend, target, host } = this.deps;
    return {
      ...{ crm: data, path: target.crm, lookups: lookupsOf(data), state: this.state, backend },
      act: {
        ...host,
        redraw: () => this.render(),
        focus: (key) => void (this.focusKey = key),
        redrawing: () => this.redrawing,
      },
    };
  }

  private content(data: CrmItem): HTMLElement[] {
    const { kind, name } = this.deps.target;
    const ctx = this.context(data);
    const company = kind === "company" ? data.companies.find((c) => c.name === name) : undefined;
    const person = kind === "person" ? data.people.find((p) => p.name === name) : undefined;
    if (company !== undefined) return companyFiche(ctx, company);
    if (person !== undefined) return personFiche(ctx, person);
    return [h("p", "crm-fiche-gone", goneText())];
  }

  private render(): void {
    const data = this.data;
    if (data === null) return;
    const keep = this.keptFocus();
    this.redrawing = true;
    this.element.replaceChildren(...this.content(data));
    this.restoreFocus(keep);
    this.redrawing = false;
  }

  /** Le champ qui a le curseur, à retrouver après le dessin : une saisie en cours n'est pas perdue. */
  private keptFocus(): KeptFocus | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) return null;
    const key = active.dataset.keep;
    if (key === undefined || !this.element.contains(active)) return null;
    return { key, start: active.selectionStart, end: active.selectionEnd };
  }

  private restoreFocus(keep: KeptFocus | null): void {
    const key = this.focusKey ?? keep?.key;
    this.focusKey = null;
    const field =
      key === undefined
        ? null
        : this.element.querySelector<HTMLInputElement | HTMLTextAreaElement>(
            `[data-keep="${key}"]`,
          );
    if (field === null) return;
    field.focus();
    if (keep !== null && keep.start !== null && keep.end !== null)
      field.setSelectionRange(keep.start, keep.end);
    else if (field instanceof HTMLInputElement) field.select();
  }
}
