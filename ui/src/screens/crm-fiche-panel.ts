// La fiche d'une entreprise ou d'une personne dans son panneau (fiche 0144, spécification § 9) : la fenêtre d'action du
// design system (`components/assembled/action-window`), comme la fenêtre d'une action (§ 8), sans pied. Un clic à côté
// ou Échap le ferme ; un seul panneau est ouvert à la fois (l'écran du CRM ferme le précédent). Le CRM lu et les gestes
// viennent de l'écran du CRM : un geste de la fiche relit le CRM, la liste derrière se met à jour avec elle.
import type { CrmItem } from "../bridge";
import { t } from "../i18n";
import { crmFichePath, type FicheKind } from "../state/crm-fiche";
import { type FicheHost, FicheRender } from "./crm-fiche-render";
import type { FicheBackend } from "./crm-fiche-ui";
import {
  openActionWindow,
  type ActionWindow as Frame,
} from "../components/assembled/action-window";
import { h } from "../components/base/element";
import { panelMicrophone } from "./crm-dom";
import { createNoteTags, type NoteTags, type NoteTagsDeps } from "./note-tags";
import "./crm-action-window.css";
import "./crm-lists.css";

/** Ce que le panneau demande à l'écran du CRM. */
export interface FichePanelEnv extends FicheHost {
  readonly backend: FicheBackend;
  /** Le chemin du CRM. */
  readonly crm: string;
  readonly error: (error: unknown) => void;
  /** Les étiquettes de la fiche, comme pour toute note ; sans elles, le panneau n'a pas de champ d'étiquettes. */
  readonly tags?: Omit<NoteTagsDeps, "error"> & { readonly changed: () => void };
  /** Le panneau vient de se fermer. */
  readonly closed: () => void;
}

export interface FichePanel {
  readonly kind: FicheKind;
  /** La référence de l'entreprise ou de la personne montrée. */
  readonly name: string;
  /** Le CRM vient d'être relu : la fiche se met à jour, et le panneau se ferme si elle n'existe plus. */
  update(crm: CrmItem): void;
  close(): void;
}

/** Le nom de chaque sorte de fiche, en tête du panneau. */
const HEADINGS: Record<FicheKind, () => string> = {
  company: () => t("commun-type-entreprise"),
  person: () => t("commun-type-personne"),
};

const exists = (crm: CrmItem, kind: FicheKind, name: string): boolean =>
  (kind === "company" ? crm.companies : crm.people).some((fiche) => fiche.name === name);

class Panel implements FichePanel {
  private readonly frame: Frame;
  private readonly render: FicheRender;
  private readonly tagBar = h("div", "tag-bar");
  private readonly noteTags: NoteTags | null;
  private open = true;
  /** Le panneau se ferme sans enregistrer : la fiche n'existe plus. */
  private discarding = false;

  constructor(
    crm: CrmItem,
    readonly kind: FicheKind,
    readonly name: string,
    private readonly env: FichePanelEnv,
  ) {
    const target = { kind, name, crm: env.crm };
    this.render = new FicheRender({ backend: env.backend, target, host: env });
    this.tagBar.hidden = true;
    this.noteTags = this.tags();
    this.render.update(crm);
    this.frame = openActionWindow({
      ...{ title: HEADINGS[kind](), className: "crm-aw crm-fp", headTools: [panelMicrophone()] },
      ...{ body: [h("div", "crm-fp-content", this.tagBar, this.render.element)], footEnd: [] },
      // Ce qui est tapé est enregistré en quittant le champ : le champ garde son curseur jusqu'ici.
      closing: () => {
        const active = document.activeElement;
        if (this.discarding || !(active instanceof HTMLElement)) return;
        if (this.frame.panel.contains(active)) active.blur();
      },
      closed: () => this.closed(),
    });
    // Un dessin retire le bouton qui avait le curseur : sans lui, Échap n'atteindrait plus le panneau.
    this.frame.panel.addEventListener("focusout", () => setTimeout(this.refocus, 0));
  }

  update(crm: CrmItem): void {
    if (!this.open) return;
    if (!exists(crm, this.kind, this.name)) return this.dispose();
    this.render.update(crm);
  }

  close(): void {
    this.frame.close();
  }

  private readonly refocus = (): void => {
    const panel = this.frame.panel;
    if (this.open && !panel.contains(document.activeElement)) panel.focus();
  };

  /** La fiche n'existe plus : rien à enregistrer. */
  private dispose(): void {
    this.discarding = true;
    this.frame.close();
  }

  private closed(): void {
    this.open = false;
    this.noteTags?.destroy();
    this.env.closed();
  }

  /** Le champ d'étiquettes de la fiche, le même que sous les onglets d'une note. */
  private tags(): NoteTags | null {
    const { tags, error, crm } = this.env;
    if (tags === undefined) return null;
    const shown = createNoteTags(this.tagBar, {
      ...{ read: tags.read, suggestions: tags.suggestions, error },
      change: async (path, changed) => {
        const written = await tags.change(path, changed);
        tags.changed();
        return written;
      },
    });
    void shown.show(crmFichePath(crm, this.kind, this.name)).catch(error);
    return shown;
  }
}

/** Ouvre la fiche `name` du CRM `crm` ; rien si l'entreprise ou la personne n'y est pas. */
export function createFichePanel(
  crm: CrmItem,
  kind: FicheKind,
  name: string,
  env: FichePanelEnv,
): FichePanel | null {
  return exists(crm, kind, name) ? new Panel(crm, kind, name, env) : null;
}
