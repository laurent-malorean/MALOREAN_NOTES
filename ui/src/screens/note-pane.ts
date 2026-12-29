// Une colonne à l'écran : son éditeur, la note qu'il montre, partagée avec les autres colonnes.
import type { AttachmentOrigin, EntryItem, LinkResolutionItem, NoteListItem } from "../bridge";
import type { AttachedFile } from "../bridge/generated/AttachedFile";
import type { LinkingNoteItem } from "../bridge/generated/LinkingNoteItem";
import { createEditor, type Editor } from "../editor/editor";
import type { EditorLinks } from "../editor/links/link-site";
import type { Dictation } from "../editor/voice/dictation";
import type { OpenNoteLink } from "../editor/links/note-links";
import { t } from "../i18n";
import type { CardToReveal } from "../state/crm-reveal";
import { isNoteNotFound } from "../state/external-change";
import { entryReference, lineStart, notebookTitle } from "../state/research-notebook";
import type { TagSuggestion } from "../state/tag-field";
import { renderBacklinks } from "./backlinks-view";
import { createFavoriteStar, type FavoriteStar, type StarState } from "./favorite-star";
import { type CanvasDeps, type CanvasPane, createCanvasPane } from "./canvas-pane";
import { type Agenda12Deps, type Agenda12Pane, createAgenda12Pane } from "./agenda-12-pane";
import { createEventPane, type EventPane } from "./agenda-12-event-pane";
import { createFichePane, type FichePane } from "./crm-fiche-pane";
import { type CrmDeps, type CrmPane, createCrmPane } from "./crm-pane";
import { createMindMapPane, type MindMapBackend, type MindMapPane } from "./mind-map-pane";
import type { ColumnParts } from "./columns-view";
import {
  type AnnotationsBackend,
  type AnnotationsView,
  annotationOptions,
  createNoteAnnotations,
  type NoteAnnotations,
} from "./note-annotations";
import { createNoteTags, type NoteTags } from "./note-tags";
import { renderRelatedNotes } from "./related-view";
import type { SharedNotes, Viewer } from "./shared-notes";
import { type InboxPasteTarget, paneInboxPaste } from "../editor/inbox-paste";
import type { KeptHeight } from "../state/kept-height";

/** Ce qu'une colonne demande à Rust, par le pont. */
export interface PaneBackend extends Partial<MindMapBackend> {
  readonly listBacklinks: (path: string) => Promise<LinkingNoteItem[]>;
  readonly attachFile: (
    path: string,
    file: File,
    origin: AttachmentOrigin,
  ) => Promise<AttachedFile>;
  readonly openLinkTarget: (path: string, target: string) => Promise<unknown>;
}

/** Ce que la colonne demande à l'application pour les liens : comme l'éditeur, plus la note où les liens sont écrits. */
export interface PaneLinks extends Omit<EditorLinks, "resolve"> {
  /** Ce que désigne chaque cible de lien écrite dans la note `from` (`null` : aucune note montrée). */
  readonly resolve: (
    targets: readonly string[],
    from: string | null,
  ) => Promise<LinkResolutionItem[]>;
}

/** Ce qu'une colonne annonce à l'application. */
export interface PaneEvents {
  /** Ouvrir une note des liens entrants. */
  readonly openNote: (path: string) => void;
  /**
   * Ouvrir la note visée par un lien `[[titre]]`, en la suivant ou dans un nouvel onglet ; `from`
   * est la note où le lien est écrit (un nom qu'elle partage avec d'autres la désigne elle-même).
   */
  readonly openLink: (title: string, inNewTab: boolean, from: string | null) => void;
  readonly error: (error: unknown) => void;
  /** Montre un message ; sans cela, les messages d'information d'une carte mentale ne sont pas dits. */
  readonly show?: (message: string, kind?: "info" | "success" | "warning" | "error") => void;
  /** Ce que la colonne montre vient de changer (une note lue, une carte mentale, un canvas, un CRM) : le micro s'y règle. */
  readonly displayed?: () => void;
}

/** Ce qu'une colonne fait d'un cahier de recherche qu'elle montre (fiche 0041). */
export interface NotebookActions {
  /** Ajouter l'entrée saisie au cahier ; dit si c'est fait. */
  add(path: string, text: string): Promise<boolean>;
  /** Ses entrées, pour montrer celle que vise un lien `#ancre`. */
  entries(path: string): Promise<EntryItem[]>;
  /** Les entrées que Rust reconnaît dans le texte montré du cahier : leur numéro d'entrée est celui des outils des IA. */
  entriesIn(text: string): Promise<EntryItem[]>;
  /** Copier la référence d'une entrée (`[[Levures#0007]]`) : le clic sur son numéro d'entrée. */
  copyReference(reference: string): Promise<void>;
  /** La hauteur choisie de la zone de saisie, la même pour tous les cahiers. */
  readonly entryHeight?: KeptHeight;
}

/** Les notes proches, sous le texte : affichées ou non, et celles d'une note (fiche 0046). */
export interface RelatedNotes {
  /** La liste est demandée : sans cela, rien n'est lu ni montré. */
  enabled(): boolean;
  notes(path: string): Promise<NoteListItem[]>;
}

/** Ce qu'une colonne demande à Rust pour les étiquettes de son contenu : le champ d'étiquettes. */
export interface PaneTags {
  /** Les étiquettes du contenu `path`, lues dans son fichier. */
  readonly read: (path: string) => Promise<string[]>;
  /** Donne ces étiquettes au contenu `path` ; rend celles qui sont écrites. */
  readonly change: (path: string, tags: readonly string[]) => Promise<string[]>;
  /** Les étiquettes de l'espace de travail, proposées à la saisie. */
  readonly suggestions: () => Promise<TagSuggestion[]>;
  /** Les étiquettes d'un contenu ont changé : la liste des étiquettes et celle des notes sont à relire. */
  readonly changed: () => void;
}

/** Ce qu'une colonne demande à l'application pour l'étoile de son contenu (fiche 0102). */
export interface PaneFavorites {
  /** Ce que l'étoile du contenu `path` montre : cachée sur la note des favoris, sinon creuse ou pleine. */
  readonly state: (path: string) => Promise<StarState>;
  /** Un clic sur l'étoile du contenu `path`, montrée dans l'état `state` : l'ajouter aux favoris, ou l'en retirer. */
  readonly toggle: (path: string, state: StarState) => Promise<void>;
}

export interface PaneOptions {
  readonly backend: PaneBackend;
  /** Ce qu'on peut lier, pour le menu des liens sous le curseur ; sans lui, `[[` et `/` n'ouvrent rien. */
  readonly links?: PaneLinks;
  readonly events: PaneEvents;
  /** Les notes montrées par toutes les colonnes : lecture, frappe partagée, enregistrement. */
  readonly shared: SharedNotes;
  /** L'adresse chargeable d'une image écrite dans la note `note`. */
  readonly resolveImage: (src: string, note: string | null) => string;
  /** Sans elles, un cahier de recherche reste en lecture seule, sans zone de saisie ni lien vers une entrée. */
  readonly notebook?: NotebookActions;
  /** Sans elles, aucune liste de notes proches n'est montrée. */
  readonly related?: RelatedNotes;
  /** Sans lui, un canvas reste du texte (fiche 0052). */
  readonly canvas?: CanvasDeps;
  /** Sans lui, un CRM reste du texte (fiche 0060). */
  readonly crm?: CrmDeps;
  /** Sans lui, un agenda 12 et ses événements restent du texte (fiche 0104). */
  readonly agenda12?: Agenda12Deps;
  /** Sans elles, aucune barre d'étiquettes n'est montrée sous les onglets. */
  readonly tags?: PaneTags;
  /** Sans lui, l'étoile des favoris reste cachée. */
  readonly favorites?: PaneFavorites;
  /** Sans lui (ou sans zone du panneau dans la colonne), aucune annotation n'est lue ni montrée. */
  readonly annotations?: AnnotationsBackend;
  /** L'affichage du panneau des annotations et la question « Abandonner ce texte ? » (`AnnotationsView`). */
  readonly annotationsView?: Omit<AnnotationsView, "button">;
  /** L'élément coupé de l'Inbox, collé par ⌘V dans la note montrée ; sans lui, coller ne prend rien dans l'Inbox. */
  readonly inbox?: InboxPasteTarget;
}

export interface Pane {
  readonly editor: Editor;
  /** Le panneau des annotations de la colonne, relié à son éditeur ; rien sans lui. */
  readonly annotations: NoteAnnotations | null;
  /** La note montrée, sous son chemin le plus récent ; `null` si aucune. */
  note(): string | null;
  /**
   * Montre une autre note : ce qui était tapé est enregistré si plus aucune colonne ne la montre,
   * puis elle est lue, ou prise d'une autre colonne qui la montre. Rien si c'est déjà elle.
   */
  load(path: string | null): Promise<void>;
  /** Enregistre tout de suite ce qui est tapé. */
  flush(): Promise<void>;
  /** La note a quitté l'espace de travail : ce qu'on tape n'est plus enregistré. */
  forget(): void;
  /** Une carte mentale montrée : choisit son nœud de ce chemin (`1.0.2`), ses ancêtres dépliés, la vue centrée sur lui. */
  revealNode(node: string): void;
  /** Un CRM montré : y montre l'action (Kanban, sa fenêtre ouverte) ou le projet (onglet Projets, déplié) de `card` ; rien si la colonne montre un autre contenu. */
  revealCrmCard(card: CardToReveal): void;
  /** L'éditeur de texte où l'on peut écrire, s'il est ce que la colonne montre (ni carte, canvas, CRM, ni cahier en lecture seule) ; sinon rien. */
  textEditor(): Editor | null;
  /** La colonne montre une note qu'on écrit dans l'éditeur de texte : ni carte mentale, canvas, CRM, fiche, agenda 12, événement, ni cahier en lecture, ni rien. */
  editsNote(): boolean;
  /** Où la saisie vocale écrit dans ce que la colonne montre : l'éditeur de texte, ou la zone de saisie d'un cahier de recherche ; sinon rien. */
  dictation(): Dictation | null;
  /** Le canvas montré, s'il y en a un (fiche 0052). */
  canvasPane(): CanvasPane | null;
  /** Des fichiers ont changé hors de l'application : un CRM ou un agenda 12 montré dont l'un est une fiche ou un événement est relu (fiches 0060 et 0104). */
  followCrm(changed: readonly string[]): Promise<void>;
  /** Un événement d'un agenda 12 montré : met le curseur sur son titre (fiche 0104). */
  focusEventTitle(): void;
  /** Montre les liens entrants de la note ; une réponse arrivée pour une autre note est ignorée. */
  showBacklinks(): Promise<void>;
  /** Montre les notes proches de la note, ou cache la liste si elle n'est pas demandée. */
  showRelated(): Promise<void>;
  /** Relit l'étoile du contenu montré : creuse, pleine, ou cachée (note des favoris, fiche du CRM, aucune note). */
  showStar(): Promise<void>;
  /** La note a changé sur le disque : voir la fiche de décision 0014. */
  followDisk(): Promise<void>;
  /** Retire la colonne de l'écran, ce qui est tapé étant enregistré. */
  destroy(): void;
}

/** Le CRM et les fiches d'entreprise et de personne d'une colonne ; sans CRM, ils restent du texte (fiches 0060 et 0063). */
function crmPanes(
  element: HTMLElement,
  { crm, events, tags }: PaneOptions,
  openLink: OpenNoteLink,
) {
  if (crm === undefined) return { crm: null, fiche: null };
  const options = {
    ...{ deps: crm, error: events.error, openFiche: events.openNote },
    ...{ openNote: (title: string) => openLink(title, false) },
    notice: (message: string) => events.show?.(message),
  };
  return {
    crm: createCrmPane(element, { ...options, ...(tags === undefined ? {} : { tags }) }),
    fiche: createFichePane(element, options),
  };
}

/** La carte mentale d'une colonne ; sans ses commandes (pont partiel des tests), la note reste du texte (fiche 0050). */
function mapPane(
  element: HTMLElement,
  { backend, events, resolveImage }: PaneOptions,
  openLink: OpenNoteLink,
): MindMapPane | null {
  const { readMindMap, saveMindMap, editMindMap, chooseExportFile, exportImage } = backend;
  if (!(readMindMap && saveMindMap && editMindMap && chooseExportFile && exportImage)) return null;
  const mapBackend = {
    ...{ readMindMap, saveMindMap, editMindMap, chooseExportFile, exportImage },
    openLinkTarget: backend.openLinkTarget,
  };
  return createMindMapPane(element, {
    backend: mapBackend,
    openLink,
    error: events.error,
    notice: (message) => events.show?.(message, "info"),
    resolveImage,
  });
}

/** Ce qui commence la cible d'un lien vers une entrée du cahier montré : `#2026-11-20-09h42`. */
const ANCHOR_MARK = "#";

/** Une colonne : son éditeur et la note qu'il montre ; le texte et l'enregistrement sont partagés. */
class NotePane implements Pane, Viewer {
  readonly editor: Editor;
  private shown: string | null = null;
  private readonly map: MindMapPane | null;
  private readonly canvas: CanvasPane | null;
  private readonly crm: CrmPane | null;
  private readonly fiche: FichePane | null;
  private readonly agenda: Agenda12Pane | null;
  private readonly event: EventPane | null;
  private readonly tags: NoteTags | null;
  private readonly star: FavoriteStar | null;
  readonly annotations: NoteAnnotations | null;
  /** Un lien `[[titre]]` s'ouvre en disant dans quelle note il est écrit. */
  private readonly openLink: OpenNoteLink = (title, inNewTab) =>
    this.options.events.openLink(title, inNewTab, this.shown);
  /** Ce que l'étoile montre en ce moment : un clic en dépend (ajouter ou retirer). */
  private starState: StarState = "hidden";

  constructor(
    private readonly parts: ColumnParts,
    private readonly options: PaneOptions,
  ) {
    const { backend, events, shared, notebook, links } = options;
    this.map = mapPane(parts.element, options, this.openLink);
    this.canvas = options.canvas
      ? createCanvasPane(parts.element, {
          deps: options.canvas,
          openNote: (path) => events.openNote(path),
          error: events.error,
          notice: (message) => events.show?.(message, "info"),
          resolveImage: options.resolveImage,
        })
      : null;
    ({ crm: this.crm, fiche: this.fiche } = crmPanes(parts.element, options, this.openLink));
    this.agenda = this.agendaPane(parts.element);
    this.event = this.eventPane(parts.element);
    this.tags = this.tagBar(parts);
    this.star = this.starButton(parts);
    this.editor = createEditor(
      parts.text ?? parts.element,
      (content, changes) => shared.typed(this, changes, content),
      {
        // Une image relative est cherchée à côté de la note, dans son dossier.
        resolveImage: (src) => options.resolveImage(src, this.shown),
        attachmentActions: {
          attach: (file, origin) => this.attach(file, origin),
          ...paneInboxPaste(options.inbox, () => this.flushed()),
          open: (target) => {
            if (this.shown === null) return;
            const opening =
              notebook && target.startsWith(ANCHOR_MARK)
                ? this.showEntry(notebook, this.shown, target.slice(ANCHOR_MARK.length))
                : backend.openLinkTarget(this.shown, target);
            void opening.catch(events.error);
          },
        },
        openLink: this.openLink,
        links: links && { ...links, resolve: (targets) => links.resolve(targets, this.shown) },
        // La zone de saisie n'apparaît que sur un cahier montré : il y a toujours une note.
        addEntry: notebook && ((text) => notebook.add(this.shown as string, text)),
        copyReference: notebook && ((number) => this.copyReference(notebook, number)),
        entryHeight: notebook?.entryHeight,
        entriesOf: notebook && ((text) => this.entriesIn(notebook, text)),
        ...annotationOptions(options.annotations, events.error),
      },
    );
    this.annotations =
      parts.annotations && options.annotations
        ? createNoteAnnotations(parts.annotations, this.editor, () => this.editsNote(), {
            ...options.annotationsView,
            button: parts.annotationsButton,
          })
        : null;
  }

  /** La grille d'agenda 12 de la colonne ; rien si l'application ne donne pas de quoi la lire. */
  private agendaPane(element: HTMLElement): Agenda12Pane | null {
    const { agenda12, events } = this.options;
    return agenda12 === undefined
      ? null
      : createAgenda12Pane(element, { deps: agenda12, error: events.error });
  }

  /** La bande d'événement de la colonne ; elle enregistre le texte avant un geste, et le relit après. */
  private eventPane(element: HTMLElement): EventPane | null {
    const { agenda12, events } = this.options;
    if (agenda12 === undefined) return null;
    return createEventPane(element, {
      ...{ deps: agenda12, error: events.error },
      flush: () => this.flush(),
      followText: async () => {
        await this.options.shared.followDisk(this);
      },
    });
  }

  /** La barre d'étiquettes de la colonne ; rien si l'application ne donne pas de quoi les lire. */
  private tagBar(parts: ColumnParts): NoteTags | null {
    const { tags, events } = this.options;
    if (tags === undefined || parts.tags === undefined) return null;
    return createNoteTags(parts.tags, {
      ...{ read: tags.read, suggestions: tags.suggestions, error: events.error },
      change: (path, changed) => this.changeTags(tags, path, changed),
    });
  }

  /** L'étoile de la colonne ; rien si l'application ne donne pas de quoi la lire. */
  private starButton(parts: ColumnParts): FavoriteStar | null {
    const { favorites, events } = this.options;
    if (favorites === undefined || parts.star === undefined) return null;
    return createFavoriteStar(parts.star, () => {
      if (this.shown !== null)
        favorites.toggle(this.shown, this.starState).catch((error) => events.error(error));
    });
  }

  private setStar(state: StarState): void {
    this.starState = state;
    this.star?.show(state);
  }

  async showStar(): Promise<void> {
    const { favorites } = this.options;
    const path = this.shown;
    if (favorites === undefined || this.star === null) return;
    // Une fiche du CRM ou un événement n'a pas d'étoile : seul le CRM ou l'agenda 12 entier se met en favori.
    const alone = this.fiche?.shown() || this.event?.shown();
    const state = path === null || alone ? "hidden" : await favorites.state(path);
    if (this.shown === path) this.setStar(state);
  }

  note(): string | null {
    return this.shown;
  }

  async load(path: string | null): Promise<void> {
    if (this.shown === path) return;
    this.shown = path;
    // Pas d'étoile vieillie : un clic, pendant la lecture, viserait la note qu'on quitte.
    this.setStar("hidden");
    // L'annotation en attente est validée dans la note qu'on quitte, avant que son texte soit enregistré.
    const settling = this.annotations?.settle();
    if (settling) await settling;
    await this.options.shared.leave(this);
    // Une autre note a été demandée pendant l'enregistrement de celle qu'on quitte : c'est elle que la colonne montre.
    if (this.shown !== path) return;
    void this.showBacklinks().catch(this.options.events.error);
    void this.showRelated().catch(this.options.events.error);
    void this.tags?.show(path);
    if (path === null) {
      this.editor.show("");
      await this.showMap();
    } else {
      await this.options.shared.join(path, this);
      await this.showMap();
      void this.showStar().catch(this.options.events.error);
    }
    this.options.events.displayed?.();
  }

  /** La carte mentale ou le canvas prend la place de l'éditeur si le fichier en est un. */
  private async showMap(): Promise<void> {
    // Cachée avant que la carte, le canvas ou le CRM se dessine : leur place ne change plus quand la barre disparaît.
    if (this.parts.format) this.parts.format.hidden = true;
    try {
      await this.canvas?.sync(this.shown);
      await this.map?.sync(this.shown, this.editor.content());
      await this.crm?.sync(this.shown, this.editor.content());
      await this.fiche?.sync(this.shown, this.editor.content());
      await this.agenda?.sync(this.shown, this.editor.content());
      await this.event?.sync(this.shown, this.editor.content());
    } catch (error) {
      this.options.events.error(error);
    }
    this.showFormatBar();
  }

  async flush(): Promise<void> {
    await this.options.shared.flush(this);
  }

  forget(): void {
    this.options.shared.forget(this);
  }

  revealNode(node: string): void {
    this.map?.reveal(node);
  }

  revealCrmCard(card: CardToReveal): void {
    this.crm?.reveal(card);
  }

  textEditor(): Editor | null {
    return this.inEditor() && this.editor.writable() ? this.editor : null;
  }

  dictation(): Dictation | null {
    if (!this.inEditor()) return null;
    if (this.editor.writable()) return this.editor.dictation;
    return this.editor.entryDictation.available() ? this.editor.entryDictation : null;
  }

  editsNote(): boolean {
    return (
      this.inEditor() && !this.agenda?.shown() && !this.event?.shown() && this.editor.writable()
    );
  }

  /** La barre de mise en forme n'est là que pour une note qu'on écrit ; refaite après chaque dessin de ce que la colonne montre. */
  private showFormatBar(): void {
    if (this.parts.format) this.parts.format.hidden = !this.editsNote();
    this.annotations?.refresh();
  }

  /** La colonne montre une note dans son éditeur (ni carte mentale, ni canvas, ni CRM, ni fiche). */
  private inEditor(): boolean {
    const elsewhere = [this.map, this.canvas, this.crm, this.fiche].some((p) => p?.shown());
    return this.shown !== null && !elsewhere;
  }

  canvasPane(): CanvasPane | null {
    return this.canvas;
  }

  focusEventTitle(): void {
    this.event?.focusTitle();
  }

  async followCrm(changed: readonly string[]): Promise<void> {
    try {
      await this.crm?.refresh(changed);
      await this.fiche?.refresh(changed);
      await this.agenda?.refresh(changed);
    } catch (error) {
      this.options.events.error(error);
    }
  }

  async showBacklinks(): Promise<void> {
    const path = this.shown;
    // Une note supprimée hors de l'application n'a plus de liens entrants : son absence n'est pas une erreur.
    const notes =
      path === null
        ? []
        : await this.options.backend.listBacklinks(path).catch((error: unknown) => {
            if (isNoteNotFound(error)) return [];
            throw error;
          });
    if (this.shown === path)
      renderBacklinks(this.parts.backlinks, notes, this.options.events.openNote);
  }

  async showRelated(): Promise<void> {
    const { related, events } = this.options;
    const path = this.shown;
    const wanted = related !== undefined && related.enabled() && path !== null;
    if (!wanted) return renderRelatedNotes(this.parts.related, null, events.openNote);
    const notes = await related.notes(path);
    if (this.shown === path && related.enabled()) {
      renderRelatedNotes(this.parts.related, notes, events.openNote);
    }
  }

  async followDisk(): Promise<void> {
    await this.options.shared.followDisk(this);
    await this.showMap();
    await this.tags?.refresh(this.shown);
  }

  /**
   * Un geste du champ d'étiquettes : ce qui est tapé est enregistré d'abord (le titre a pu changer le
   * nom de la note), Rust réécrit les étiquettes, puis le texte et l'écran du contenu relisent le fichier.
   */
  private async changeTags(
    tags: PaneTags,
    path: string,
    changed: readonly string[],
  ): Promise<string[]> {
    await this.flush();
    const written = await tags.change(this.shown ?? path, changed);
    await this.options.shared.followDisk(this);
    await this.showMap();
    tags.changed();
    return written;
  }

  /** La note vient d'être enregistrée sous ce chemin ; son titre, donc ses liens entrants, ont pu changer. */
  saved(path: string): void {
    const renamed = this.shown !== path;
    this.shown = path;
    // Renommée, la note peut être la note des favoris, ou un favori sous un autre nom.
    if (renamed) void this.showStar().catch(this.options.events.error);
    void this.showBacklinks().catch(this.options.events.error);
    void this.tags?.refresh(path);
    // Le titre du texte est celui de l'événement.
    void this.event?.refresh().catch(this.options.events.error);
  }

  destroy(): void {
    // Une annotation en attente est validée avant que la note soit quittée et l'éditeur détruit.
    const settling = this.annotations?.settle();
    if (settling) void settling.then(() => this.close());
    else this.close();
  }

  private close(): void {
    this.annotations?.destroy();
    // Le texte provisoire d'une saisie vocale en cours est fixé avant que la note soit quittée.
    this.editor.dictation.end();
    this.editor.entryDictation.end();
    void this.options.shared.leave(this).catch(this.options.events.error);
    this.map?.destroy();
    this.canvas?.destroy();
    this.crm?.destroy();
    this.fiche?.destroy();
    this.agenda?.destroy();
    this.event?.destroy();
    this.tags?.destroy();
    this.editor.destroy();
  }

  /** Les entrées que Rust reconnaît dans le texte montré ; aucune, l'erreur affichée, si Rust ne répond pas. */
  private async entriesIn(notebook: NotebookActions, text: string): Promise<EntryItem[]> {
    try {
      return await notebook.entriesIn(text);
    } catch (error) {
      this.options.events.error(error);
      return [];
    }
  }

  /** Copie la référence de l'entrée numéro `number` du cahier montré : son titre, puis son numéro. */
  private copyReference(notebook: NotebookActions, number: number): void {
    const title = notebookTitle(this.editor.content(), this.shown as string);
    void notebook.copyReference(entryReference(title, number));
  }

  /** Montre en haut de l'écran l'entrée du cahier `path` que désigne l'ancre `anchor`. */
  private async showEntry(notebook: NotebookActions, path: string, anchor: string): Promise<void> {
    const entry = (await notebook.entries(path)).find((e) => e.anchor === anchor);
    if (entry === undefined) throw { message: t("notes-entree-absente", { ancre: anchor }) };
    if (this.shown !== path) return;
    const at = lineStart(this.editor.content(), entry.line);
    this.editor.restore({ anchor: at, head: at, top: at, offset: 0 });
  }

  /** La note montrée, ce qui est tapé enregistré d'abord (pour viser son vrai nom) ; `null` si aucune ou en échec. */
  private async flushed(): Promise<string | null> {
    await this.flush().catch(this.options.events.error);
    return this.shown;
  }

  /** Joint un fichier : ce qui est tapé est enregistré d'abord, pour viser le vrai nom de la note. */
  private async attach(file: File, origin: AttachmentOrigin): Promise<string | null> {
    try {
      await this.flush();
      if (this.shown === null) return null;
      return (await this.options.backend.attachFile(this.shown, file, origin)).markdown;
    } catch (error) {
      this.options.events.error(error);
      return null;
    }
  }
}

/** L'éditeur d'une colonne, posé dans son élément. */
export function createPane(parts: ColumnParts, options: PaneOptions): Pane {
  return new NotePane(parts, options);
}
