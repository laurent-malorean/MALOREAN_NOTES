import { t } from "../i18n";
import { commandShortcut } from "../state/format-bar";
import { appIcon } from "../components/base/icon";
import { buttonSlot, iconButton, placeButtons, textButton } from "../components/base/button";
import { setHelp } from "../components/base/tooltip";
import { buildDisplayTools } from "./editor-tools";
import { buildWindowBar } from "../components/assembled/window-bar";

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
  /** L'entrée « Favoris », en tête de la barre latérale, au-dessus de « Inbox » : ouvre la note des favoris. */
  readonly favoritesButton: HTMLButtonElement;
  /**
   * L'entrée « Inbox », juste sous « Favoris », avec son compteur (`.inbox-count`) : ouvre l'écran de l'Inbox, ou ses
   * réglages si elle n'est pas activée.
   */
  readonly inboxButton: HTMLButtonElement;
  /** L'entrée « IN/OUT », sous « Inbox » : ouvre l'écran de l'IN/OUT, ou ses réglages s'il n'est pas activé. */
  readonly inOutButton: HTMLButtonElement;
  readonly trashButton: HTMLButtonElement;
  /** Le champ de recherche, dans la bande du haut, rangé à droite, avant le bloc d'outils d'affichage. */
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
  readonly focusButton: HTMLButtonElement;
  readonly outline: HTMLElement;
  /** La zone des colonnes d'édition, à gauche du plan. */
  readonly columns: HTMLElement;
  readonly fullScreenButton: HTMLButtonElement;
  /**
   * La bande du haut, unique, tout en haut de la fenêtre : la réserve des boutons de fenêtre du Mac et le bouton
   * des panneaux latéraux et les flèches du parcours à gauche, puis, rangés à droite, la recherche et les outils d'affichage.
   */
  readonly windowBar: HTMLElement;
  /** Le bouton des panneaux latéraux, dans la réserve gauche de la bande : visible même panneaux cachés. */
  readonly sidePanelsButton: HTMLButtonElement;
  /** Les flèches « ← » et « → » du parcours de l'onglet actif de la colonne active, à droite du bouton des panneaux. */
  readonly trailBack: HTMLButtonElement;
  readonly trailForward: HTMLButtonElement;
  /** Le bouton qui affiche ou masque la colonne Claude Code. */
  readonly claudeButton: HTMLButtonElement;
  /** La colonne Claude Code, à droite des colonnes d'édition. */
  readonly claudeColumn: HTMLElement;
  /** Le bouton qui affiche ou masque la colonne Codex (fiche 0176). */
  readonly codexButton: HTMLButtonElement;
  /** La colonne Codex, à droite de la colonne Claude Code. */
  readonly codexColumn: HTMLElement;
  readonly status: HTMLElement;
  /** Sur l'accueil : ajouter un premier espace de travail. */
  readonly addButton: HTMLButtonElement;
  /** Le bouton « + Nouveau » de la liste des notes : il ouvre le menu de création. */
  readonly newContentButton: HTMLButtonElement;
  readonly settingsButton: HTMLButtonElement;
  readonly settings: HTMLDialogElement;
  /** La fenêtre de choix au clavier : ouverture rapide, palette de commandes. */
  readonly picker: HTMLDialogElement;
  readonly confirmation: HTMLDialogElement;
  /** La feuille d'impression : cachée à l'écran, seule visible à l'impression. */
  readonly printSheet: HTMLElement;
}

/** Un texte du catalogue, écrit dans le HTML du gabarit : ses signes `&`, `<`, `>` et `"` ne sont jamais du HTML. */
const h = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** L'accueil : le nom, ce qu'est l'application, le bouton qui choisit un dossier de notes. */
const welcomeHtml = (): string => `
    <section class="welcome">
      <div class="welcome-drag" data-tauri-drag-region></div>
      <h1>${h(t("commun-nom-application"))}</h1>
      <p>${h(t("fenetre-accueil-texte"))}</p>
      ${buttonSlot("add")}
    </section>`;

/** La bande du haut : la réserve gauche, puis la recherche et les outils d'affichage. */
const windowBarHtml = (): string => `
      <header class="window-bar" data-tauri-drag-region>
        <div class="window-left"></div>
        <div class="editor-tools" data-tauri-drag-region>
          <div class="tool-rows" data-tauri-drag-region>
            <input class="search-field" type="search" placeholder="${h(t("commun-rechercher-dans-toutes-les-notes"))}" aria-label="${h(t("fenetre-recherche-nom"))}" spellcheck="false" />
            <div class="display-tools format-group"></div>
          </div>
        </div>
      </header>`;

/** La barre latérale : espace de travail, Favoris et Récentes, dossiers, étiquettes, pied de colonne. */
const foldersHtml = (): string => `
      <aside class="folders">
        <header class="side-panel-header">
          ${buttonSlot("workspaceSwitcher")}
        </header>
        <nav class="side-shortcuts">
          ${buttonSlot("favorites")}
          ${buttonSlot("inbox")}
          ${buttonSlot("inOut")}
          ${buttonSlot("recent")}
        </nav>
        <div class="side-heading">
          <span class="side-heading-name">${h(t("commun-dossiers"))}</span>
          ${buttonSlot("newFolder")}
        </div>
        <nav class="folders-list"></nav>
        <nav class="tags-list" aria-label="${h(t("commun-etiquettes"))}" hidden></nav>
        <footer class="side-panel-footer">
          ${buttonSlot("trash")}
          ${buttonSlot("settings")}
        </footer>
      </aside>`;

/** La liste des notes : son titre, le bouton de création, le tri. */
const notesPanelHtml = (): string => `
      <aside class="notes-panel">
        <header class="side-panel-header">
          <span class="list-heading"></span>
          ${buttonSlot("newMenu")}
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
      <section class="claude-column codex-column" aria-label="${h(t("commun-codex"))}" hidden></section>
    </section>`;

/** La fenêtre des résultats de la recherche (fiche 0132) et le fond assombri derrière elle. */
const searchWindowHtml = (): string => `
    <div class="search-backdrop" hidden></div>
    <dialog class="search-window" aria-label="${h(t("fenetre-recherche-resultats"))}">
      <div class="search-window-bar">
        <div class="search-filters" role="group" aria-label="${h(t("recherche-filtres"))}"></div>
        ${buttonSlot("searchClose")}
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

/** Un morceau de texte d'un bouton, dans sa classe ; `hidden` : décoratif, non lu. */
function part(className: string, text: string, hidden = false): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  if (hidden) span.setAttribute("aria-hidden", "true");
  return span;
}

/** Un bouton marqué d'une donnée `data-<key>`, que l'écran retrouve. */
function marked<T extends HTMLElement>(element: T, key: string): T {
  element.dataset[key] = "";
  return element;
}

/** Une entrée de la barre latérale : son dessin du jeu d'icônes, son nom, puis ce qui suit. */
const sideEntry = (
  key: string,
  icon: Parameters<typeof appIcon>[0],
  label: string,
  options: { help?: string; after?: readonly Node[] } = {},
) =>
  marked(
    textButton([appIcon(icon), part("side-entry-name", label), ...(options.after ?? [])], {
      className: "side-entry",
      ...(options.help === undefined ? {} : { help: options.help }),
    }),
    key,
  );

/** Le compteur de l'entrée « Inbox » : une pastille grise, cachée tant qu'il n'y a rien à compter (lu par l'entrée). */
function inboxCount(): HTMLSpanElement {
  const count = part("inbox-count", "", true);
  count.hidden = true;
  return count;
}

/** Les boutons des gabarits, faits par le composant bouton, chacun posé à son emplacement (fiche 0164). */
function layoutButtons(): Record<string, HTMLButtonElement> {
  const switcher = textButton([part("workspace-name", "")], { className: "workspace-switcher" });
  switcher.setAttribute("aria-haspopup", "menu");
  const newMenu = textButton([part("", "＋", true), ` ${t("fenetre-nouveau")}`], {
    className: "new-content-button",
    label: t("fenetre-nouveau-contenu"),
  });
  newMenu.setAttribute("aria-haspopup", "menu");
  newMenu.setAttribute("aria-expanded", "false");
  const shortcut = part("side-entry-shortcut", commandShortcut("open-settings") ?? "", true);
  return {
    add: marked(textButton(t("fenetre-accueil-choisir"), { look: "primary" }), "add"),
    workspaceSwitcher: switcher,
    favorites: sideEntry("favorites", "star", t("commun-favoris"), {
      help: t("fenetre-favoris-aide"),
    }),
    inbox: sideEntry("inbox", "inbox", t("commun-type-inbox"), {
      help: t("inbox-entree-aide"),
      after: [inboxCount()],
    }),
    inOut: sideEntry("inOut", "in-out", t("commun-type-in-out"), {
      help: t("in-out-entree-aide"),
    }),
    recent: sideEntry("recent", "history", t("commun-recentes"), {
      help: t("fenetre-recentes-aide"),
    }),
    newFolder: marked(iconButton("＋", t("commun-nouveau-dossier"), { look: "icon" }), "newFolder"),
    trash: sideEntry("trash", "trash", t("commun-corbeille")),
    settings: sideEntry("settings", "settings", t("commun-reglages"), { after: [shortcut] }),
    newMenu: marked(newMenu, "newMenu"),
    searchClose: iconButton("×", t("fenetre-recherche-fermer"), {
      look: "icon",
      className: "search-window-close",
      help: t("fenetre-recherche-fermer-aide"),
    }),
  };
}

export function createLayout(root: HTMLElement): Layout {
  root.innerHTML = template();
  placeButtons(root, layoutButtons());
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
  setHelp(find("[data-new-menu]"), t("fenetre-nouveau-contenu-aide"));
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
    ...{ favoritesButton: find("[data-favorites]"), inOutButton: find("[data-in-out]") },
    ...{ inboxButton: find("[data-inbox]"), trashButton: find("[data-trash]") },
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
    focusButton: find("[data-focus]"),
    outline: find(".outline"),
    columns: find(".columns"),
    fullScreenButton: find("[data-full-screen]"),
    windowBar: find(".window-bar"),
    sidePanelsButton: find("[data-side-panels]"),
    trailBack: find("[data-trail-back]"),
    trailForward: find("[data-trail-forward]"),
    claudeButton: find("[data-claude]"),
    claudeColumn: find(".claude-column:not(.codex-column)"),
    ...{ codexButton: find("[data-codex]"), codexColumn: find(".codex-column") },
    status: find(".status"),
    addButton: find("[data-add]"),
    newContentButton: find("[data-new-menu]"),
    settingsButton: find("[data-settings]"),
    settings: find(".settings"),
    picker: find(".picker"),
    confirmation: find(".confirmation"),
    printSheet: find(".print-sheet"),
  };
}
