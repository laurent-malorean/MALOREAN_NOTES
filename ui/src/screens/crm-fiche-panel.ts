// La fiche d'une entreprise ou d'une personne dans son panneau (fiche 0144, spécification § 9) : un panneau à droite
// du CRM, comme la fenêtre d'une action (§ 8), sur toute la hauteur, de 600 points au plus, qui défile. Un clic à côté
// ou Échap le ferme ; un seul panneau est ouvert à la fois (l'écran du CRM ferme le précédent). Le CRM lu et les gestes
// viennent de l'écran du CRM : un geste de la fiche relit le CRM, la liste derrière se met à jour avec elle.
import type { CrmItem } from "../bridge";
import { t } from "../i18n";
import { crmFichePath, type FicheKind } from "../state/crm-fiche";
import { type FicheHost, FicheRender } from "./crm-fiche-render";
import type { FicheBackend } from "./crm-fiche-ui";
import { actionButton } from "../components/base/button";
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
  private readonly root = h("div", "crm-aw crm-fp");
  private readonly panel = h("aside", "crm-aw-panel");
  private readonly render: FicheRender;
  private readonly tagBar = h("div", "tag-bar");
  private readonly noteTags: NoteTags | null;
  private open = true;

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
    const body = h("div", "crm-aw-body");
    body.append(this.tagBar, this.render.element);
    this.panel.tabIndex = -1;
    this.panel.setAttribute("aria-label", HEADINGS[kind]());
    this.panel.append(this.head(), body);
    const backdrop = h("div", "crm-aw-backdrop");
    backdrop.addEventListener("click", () => this.close());
    this.root.append(backdrop, this.panel);
    this.root.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      this.close();
    });
    // Un dessin retire le bouton qui avait le curseur : sans lui, Échap n'atteindrait plus le panneau.
    this.root.addEventListener("focusout", () => setTimeout(this.refocus, 0));
    this.render.update(crm);
    document.body.append(this.root);
    this.panel.focus();
  }

  update(crm: CrmItem): void {
    if (!this.open) return;
    if (!exists(crm, this.kind, this.name)) return this.dispose();
    this.render.update(crm);
  }

  close(): void {
    if (!this.open) return;
    // Ce qui est tapé est enregistré en quittant le champ : le champ garde son curseur jusqu'ici.
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.root.contains(active)) active.blur();
    this.dispose();
  }

  private readonly refocus = (): void => {
    if (this.open && !this.root.contains(document.activeElement)) this.panel.focus();
  };

  private dispose(): void {
    this.open = false;
    this.noteTags?.destroy();
    this.root.remove();
    this.env.closed();
  }

  private head(): HTMLElement {
    const head = h("header", "crm-aw-head");
    const close = actionButton("crm-aw-close link", t("commun-fermer"));
    close.addEventListener("click", () => this.close());
    const tools = h("div", "crm-aw-head-tools");
    tools.append(panelMicrophone(), close);
    head.append(h("h2", "crm-aw-heading", HEADINGS[this.kind]()), tools);
    return head;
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
