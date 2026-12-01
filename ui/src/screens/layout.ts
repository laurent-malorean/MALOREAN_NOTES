import { t } from "../i18n";
import { commandShortcut } from "../state/format-bar";
import { appIcon } from "./app-icons";
import { setHelp } from "./tooltip";
import { buildDisplayTools } from "./editor-tools";
import { buildWindowBar } from "./window-bar";

/** Les éléments de la fenêtre, cherchés une seule fois. */
export interface Layout {
  readonly welcome: HTMLElement;
  readonly mainArea: HTMLElement;
  /** Le sélecteur d'espace de travail, seul : une pastille, le nom de l'espace ouvert et un chevron, en tête de la barre latérale. */
  readonly workspaceSwitcher: HTMLButtonElement;
  /** Le nom de l'espace ouvert, dans le sélecteur. */
  readonly workspaceName: HTMLElement;
  /** Le titre de la liste des notes : dossier, étiquette, Récentes ou Corbeille. */
  readonly listHeading: HTMLElement;
  /** La barre latérale : le panneau de gauche entier. */
  readonly folders: HTMLElement;
  readonly foldersList: HTMLElement;
  /** Le pied de la barre latérale : « Corbeille » et « Réglages ». */
  readonly foldersFooter: HTMLElement;
  /** L'entrée Récentes, sous Favoris, au-dessus des dossiers. */
  readonly recentButton: HTMLButtonElement;
  /** La liste des étiquettes, sous les dossiers. */
  readonly tagsList: HTMLElement;
  /** La barre du filtre par étiquette, au-dessus de la liste des notes. */
  readonly tagFilter: HTMLElement;
  /** Le choix du tri de la liste, au-dessus de la liste des notes. */
  readonly noteOrder: HTMLSelectElement;
  readonly newFolderButton: HTMLButtonElement;
  /** L'entrée « Favoris », en tête de la barre latérale, au-dessus de « Récentes » : ouvre la note des favoris. */
  readonly favoritesButton: HTMLButtonElement;
  readonly trashButton: HTMLButtonElement;
  /** Le champ de recherche, dans la bande du haut, à droite des trois blocs : mise en forme, copies, outils d'affichage. */
  readonly searchField: HTMLInputElement;
  /** La fenêtre de recherche : filtres par type, une liste en deux sections (mots, sens), aperçu, aide au clavier. */
  readonly searchWindow: HTMLDialogElement;
  /** Le fond assombri derrière la fenêtre de recherche : un clic dessus la ferme. */
  readonly searchBackdrop: HTMLElement;
  readonly searchClose: HTMLButtonElement;
  /** Les puces de filtre par type, en haut de la fenêtre de recherche. */
  readonly searchFilters: HTMLElement;
  /** La liste des résultats : la section des mots, puis celle du sens. */
  readonly searchList: HTMLElement;
  /** L'aperçu du résultat choisi. */
  readonly searchPreview: HTMLElement;
  /** Où en est le calcul du sens, sous le titre de la section du sens. */
  readonly ideasCompute: HTMLElement;
  readonly notesList: HTMLElement;
  readonly editor: HTMLElement;
  /** La barre de mise en forme (deux blocs), à gauche de la bande du haut, suivie du bloc d'outils d'affichage. */
  readonly formatBar: HTMLElement;
  readonly focusButton: HTMLButtonElement;
  readonly typewriterButton: HTMLButtonElement;
  readonly outlineButton: HTMLButtonElement;
  readonly outline: HTMLElement;
  /** La zone des colonnes d'édition, à gauche du plan. */
  readonly columns: HTMLElement;
  readonly fullScreenButton: HTMLButtonElement;
  /**
   * La bande du haut, unique, tout en haut de la fenêtre : la réserve des boutons de fenêtre du Mac et le bouton
   * des panneaux latéraux à gauche, puis les outils (mise en forme, copies, affichage) et la recherche.
   */
  readonly windowBar: HTMLElement;
  /** Le bouton des panneaux latéraux, dans la réserve gauche de la bande : visible même panneaux cachés. */
  readonly sidePanelsButton: HTMLButtonElement;
  /** Le bouton qui affiche ou masque la colonne Claude Code. */
  readonly claudeButton: HTMLButtonElement;
  /** La colonne Claude Code, à droite des colonnes d'édition. */
  readonly claudeColumn: HTMLElement;
  readonly status: HTMLElement;
  /** Sur l'accueil : ajouter un premier espace de travail. */
  readonly addButton: HTMLButtonElement;
  readonly newNoteButton: HTMLButtonElement;
  /** Le chevron à côté du « + » de la liste des notes : il ouvre le menu de création. */
  readonly newContentButton: HTMLButtonElement;
  readonly settingsButton: HTMLButtonElement;
  readonly settings: HTMLDialogElement;
  /** La fenêtre de choix au clavier : ouverture rapide, palette de commandes. */
  readonly picker: HTMLDialogElement;
  readonly confirmation: HTMLDialogElement;
  /** La feuille d'impression : cachée à l'écran, seule visible à l'impression. */
  readonly printSheet: HTMLElement;
}

/** Une icône du jeu, écrite dans le HTML du gabarit. */
const iconHtml = (icon: Parameters<typeof appIcon>[0]): string => appIcon(icon).outerHTML;

/** Un texte du catalogue, écrit dans le HTML du gabarit : ses signes `&`, `<`, `>` et `"` ne sont jamais du HTML. */
const h = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** L'accueil : le nom, ce qu'est l'application, le bouton qui choisit un dossier de notes. */
const welcomeHtml = (): string => `
    <section class="welcome">
      <div class="welcome-drag" data-tauri-drag-region></div>
      <h1>${h(t("commun-nom-application"))}</h1>
      <p>${h(t("fenetre-accueil-texte"))}</p>
      <button class="primary" data-add>${h(t("fenetre-accueil-choisir"))}</button>
    </section>`;

/** La bande du haut : outils de l'éditeur et champ de recherche. */
const windowBarHtml = (): string => `
      <header class="window-bar" data-tauri-drag-region>
        <div class="window-left"></div>
        <div class="editor-tools" data-tauri-drag-region>
          <div class="tool-rows" data-tauri-drag-region>
            <div class="format-bar" data-tauri-drag-region></div>
            <div class="display-tools format-group"></div>
            <input class="search-field" type="search" placeholder="${h(t("commun-rechercher-dans-toutes-les-notes"))}" aria-label="${h(t("fenetre-recherche-nom"))}" spellcheck="false" />
          </div>
        </div>
      </header>`;

/** Un bouton de la barre latérale : son dessin du jeu d'icônes, puis son nom. */
const sideEntryHtml = (attribute: string, icon: string, label: string, title?: string): string =>
  `<button class="side-entry" ${attribute}${title === undefined ? "" : ` title="${h(title)}"`}>${icon}<span class="side-entry-name">${h(label)}</span></button>`;

/** La barre latérale : espace de travail, Favoris et Récentes, dossiers, étiquettes, pied de colonne. */
const foldersHtml = (): string => `
      <aside class="folders">
        <header class="side-panel-header">
          <button class="workspace-switcher" aria-haspopup="menu"><span class="workspace-name"></span></button>
        </header>
        <nav class="side-shortcuts">
          ${sideEntryHtml("data-favorites", iconHtml("star"), t("commun-favoris"), t("fenetre-favoris-aide"))}
          ${sideEntryHtml("data-recent", iconHtml("history"), t("commun-recentes"), t("fenetre-recentes-aide"))}
        </nav>
        <div class="side-heading">
          <span class="side-heading-name">${h(t("commun-dossiers"))}</span>
          <button class="icon" data-new-folder title="${h(t("commun-nouveau-dossier"))}" aria-label="${h(t("commun-nouveau-dossier"))}">＋</button>
        </div>
        <nav class="folders-list"></nav>
        <nav class="tags-list" aria-label="${h(t("commun-etiquettes"))}" hidden></nav>
        <footer class="side-panel-footer">
          ${sideEntryHtml("data-trash", iconHtml("trash"), t("commun-corbeille"))}
          <button class="side-entry" data-settings>${iconHtml("settings")}<span class="side-entry-name">${h(t("commun-reglages"))}</span><span class="side-entry-shortcut" aria-hidden="true">${h(commandShortcut("open-settings") ?? "")}</span></button>
        </footer>
      </aside>`;

/** La liste des notes : son titre, le bouton de création, le tri. */
const notesPanelHtml = (): string => `
      <aside class="notes-panel">
        <header class="side-panel-header">
          <span class="list-heading"></span>
          <span class="new-content">
            <button class="icon" data-new>＋</button>
            <button class="icon new-content-chevron" data-new-menu aria-label="${h(t("fenetre-nouveau-contenu"))}" aria-haspopup="menu" aria-expanded="false" title="${h(t("fenetre-nouveau-contenu-aide"))}"></button>
          </span>
        </header>
        <div class="tag-filter" hidden></div>
        <label class="note-order">${h(t("commun-trier-par"))} <select aria-label="${h(t("commun-trier-la-liste"))}"></select></label>
        <nav class="notes-list"></nav>
      </aside>`;

/** L'éditeur, le plan et la colonne Claude Code ; ferme la zone principale. */
const editorHtml = (): string => `
      <main class="editor">
        <div class="columns"></div>
        <nav class="outline" aria-label="${h(t("commun-plan-de-la-note"))}" hidden></nav>
      </main>
      <section class="claude-column" aria-label="${h(t("commun-claude-code"))}" hidden></section>
    </section>`;

/** La fenêtre des résultats de la recherche (fiche 0132) et le fond assombri derrière elle. */
const searchWindowHtml = (): string => `
    <div class="search-backdrop" hidden></div>
    <dialog class="search-window" aria-label="${h(t("fenetre-recherche-resultats"))}">
      <div class="search-window-bar">
        <div class="search-filters" role="group" aria-label="${h(t("recherche-filtres"))}"></div>
        <button class="icon search-window-close" aria-label="${h(t("fenetre-recherche-fermer"))}" title="${h(t("fenetre-recherche-fermer-aide"))}">×</button>
      </div>
      <div class="search-body">
        <div class="search-list"></div>
        <aside class="search-preview" aria-label="${h(t("recherche-apercu"))}"></aside>
      </div>
      <p class="search-help">
        <span>${h(t("recherche-aide-choisir"))}</span>
        <span>${h(t("recherche-aide-ouvrir"))}</span>
        <span>${h(t("recherche-aide-onglet"))}</span>
      </p>
      <p class="ideas-compute" hidden></p>
    </dialog>`;

/** Les fenêtres de réglages, de choix et de confirmation, et la feuille d'impression. */
const dialogsHtml = (): string => `
    <dialog class="settings" aria-label="${h(t("commun-reglages"))}"></dialog>
    <dialog class="picker"></dialog>
    <dialog class="confirmation"></dialog>
    <article class="print-sheet" aria-hidden="true"></article>`;

/** La fenêtre : accueil, dossiers, liste des notes, outils et colonnes d'édition, message, réglages. */
const template = (): string =>
  `${welcomeHtml()}
    <section class="main-area" hidden>
${windowBarHtml()}
${foldersHtml()}
${notesPanelHtml()}
${editorHtml()}
    <div class="status" role="status"></div>
${searchWindowHtml()}
${dialogsHtml()}`;

export function createLayout(root: HTMLElement): Layout {
  root.innerHTML = template();
  buildDisplayTools(root.querySelector(".display-tools") as HTMLElement);
  buildWindowBar(root.querySelector(".window-left") as HTMLElement);
  const find = <T extends HTMLElement>(selector: string) => root.querySelector(selector) as T;
  // Le nom d'aide de ces boutons est celui de leur commande, le raccourci celui de la liste des commandes (fiche 0136).
  setHelp(
    find(".workspace-switcher"),
    t("commun-changer-d-espace-de-travail"),
    commandShortcut("switch-workspace"),
  );
  setHelp(find("[data-settings]"), t("commun-reglages"), commandShortcut("open-settings"));
  setHelp(find("[data-new]"), t("fenetre-nouvelle-note-aide"), commandShortcut("new-note"));
  return {
    welcome: find(".welcome"),
    mainArea: find(".main-area"),
    workspaceSwitcher: find(".workspace-switcher"),
    workspaceName: find(".workspace-name"),
    listHeading: find(".list-heading"),
    folders: find(".folders"),
    foldersList: find(".folders-list"),
    foldersFooter: find(".side-panel-footer"),
    recentButton: find("[data-recent]"),
    tagsList: find(".tags-list"),
    tagFilter: find(".tag-filter"),
    noteOrder: find(".note-order select"),
    newFolderButton: find("[data-new-folder]"),
    favoritesButton: find("[data-favorites]"),
    trashButton: find("[data-trash]"),
    searchField: find(".search-field"),
    searchWindow: find(".search-window"),
    searchBackdrop: find(".search-backdrop"),
    searchClose: find(".search-window-close"),
    searchFilters: find(".search-filters"),
    searchList: find(".search-list"),
    searchPreview: find(".search-preview"),
    ideasCompute: find(".ideas-compute"),
    notesList: find(".notes-list"),
    editor: find(".editor"),
    formatBar: find(".format-bar"),
    focusButton: find("[data-focus]"),
    typewriterButton: find("[data-typewriter]"),
    outlineButton: find("[data-outline]"),
    outline: find(".outline"),
    columns: find(".columns"),
    fullScreenButton: find("[data-full-screen]"),
    windowBar: find(".window-bar"),
    sidePanelsButton: find("[data-side-panels]"),
    claudeButton: find("[data-claude]"),
    claudeColumn: find(".claude-column"),
    status: find(".status"),
    addButton: find("[data-add]"),
    newNoteButton: find("[data-new]"),
    newContentButton: find("[data-new-menu]"),
    settingsButton: find("[data-settings]"),
    settings: find(".settings"),
    picker: find(".picker"),
    confirmation: find(".confirmation"),
    printSheet: find(".print-sheet"),
  };
}
