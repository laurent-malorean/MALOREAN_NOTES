// Le jeu d'icônes de l'application (fiches 0073 et 0164) : un seul composant de base pour toutes les icônes, traits
// fins de la couleur du texte dans une grille de 24 sur 24. Trois familles de dessins, gardées telles qu'elles étaient :
// celle des menus, des listes et de la bande du haut (`appIcon`), celle du canvas et de la barre de contrôles de la vue
// (`canvasIcon`), celle de la barre de mise en forme et du bloc d'outils d'affichage (`formatIcon`). Un dessin commun à
// deux familles est repris, jamais redessiné ; leur taille vient de la feuille de style de leur contrôle (variables du
// thème). L'icône est décorative : le nom du choix ou du bouton vient d'ailleurs.
import type { FormatIcon } from "../../state/format-bar";
import type { NewContentIcon } from "../../state/new-content-menu";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

// L'icône de Claude : douze rayons autour d'un centre vide. Une seule géométrie, pour l'en-tête de la colonne
// Claude Code, le bouton du bloc d'outils d'affichage et les menus.
export const CLAUDE_RAY_COUNT = 12;
const RAY_INNER = 4;
const RAY_OUTER = 10.5;
const CENTER = 12;

export interface ClaudeRay {
  /** Le bout du côté du centre, « x », « y » pour les attributs d'une ligne. */
  readonly from: readonly [string, string];
  readonly to: readonly [string, string];
}

/** Le point à `radius` du centre, sur le rayon `ray`. */
function onRay(ray: number, radius: number): [string, string] {
  const angle = (ray * 2 * Math.PI) / CLAUDE_RAY_COUNT;
  return [CENTER + radius * Math.sin(angle), CENTER - radius * Math.cos(angle)].map((v) =>
    v.toFixed(2),
  ) as [string, string];
}

export function claudeRay(ray: number): ClaudeRay {
  return { from: onRay(ray, RAY_INNER), to: onRay(ray, RAY_OUTER) };
}

/** L'icône de Codex : une invite de commande (« > » et un trait) dans un cadre arrondi. */
const CODEX_PROMPT = [
  "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  "M7 9l3 3-3 3",
  "M12 15h5",
];

/** Les rayons de l'icône de Claude : un tracé par rayon. */
const CLAUDE_RAYS = Array.from({ length: CLAUDE_RAY_COUNT }, (_, ray) => {
  const { from, to } = claudeRay(ray);
  return `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
});

// Canvas (fiche 0052) et barre de contrôles de la vue (fiche 0133).
export type CanvasIcon =
  | "settings"
  | "zoom-in"
  | "zoom-out"
  | "reset-zoom"
  | "fit"
  | "undo"
  | "redo"
  | "help"
  | "export"
  | "trash"
  | "palette"
  | "focus"
  | "edit"
  | "new-card"
  | "note"
  | "image"
  | "lines"
  | "line"
  | "arrow"
  | "double-arrow"
  | "align"
  | "check";

export const CANVAS_ICON_PATHS: Record<CanvasIcon, readonly string[]> = {
  settings: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.3 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
  ],
  "zoom-in": ["M12 5v14", "M5 12h14"],
  "zoom-out": ["M5 12h14"],
  "reset-zoom": ["M20 12a8 8 0 1 1-2.5-5.8", "M20 4v5h-5"],
  fit: ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5"],
  undo: ["M9 14L4 9l5-5", "M4 9h10a6 6 0 0 1 0 12h-3"],
  redo: ["M15 14l5-5-5-5", "M20 9H10a6 6 0 0 0 0 12h3"],
  help: [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7",
    "M12 17h.01",
  ],
  export: ["M12 4v11", "M7 10l5 5 5-5", "M5 20h14"],
  trash: ["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13", "M10 11v6", "M14 11v6"],
  palette: [
    "M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.5-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5z",
    "M7.5 11h.01",
    "M10 7.5h.01",
    "M14.5 7.5h.01",
  ],
  focus: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M3 8V3h5",
    "M21 8V3h-5",
    "M3 16v5h5",
    "M21 16v5h-5",
  ],
  edit: ["M4 20h4L19 9l-4-4L4 16z", "M13.5 6.5l4 4"],
  "new-card": ["M6 3h8l4 4v14H6z", "M14 3v4h4"],
  note: ["M6 3h8l4 4v14H6z", "M14 3v4h4", "M9 12h6", "M9 16h6"],
  image: ["M4 5h16v14H4z", "M4 16l5-5 4 4 3-3 4 4", "M9 9h.01"],
  lines: ["M5 7h14", "M5 12h14", "M5 17h9"],
  line: ["M4 12h16"],
  arrow: ["M4 12h15", "M14 7l5 5-5 5"],
  "double-arrow": ["M5 12h14", "M10 7l-5 5 5 5", "M14 7l5 5-5 5"],
  align: ["M4 4v16", "M8 7h12", "M8 12h8", "M8 17h10"],
  check: ["M5 12l4 4 10-10"],
};

/** Tous les noms du canvas. */
export const CANVAS_ICONS = Object.keys(CANVAS_ICON_PATHS) as readonly CanvasIcon[];

// Barre de mise en forme et bloc d'outils d'affichage, dans le style des symboles du Mac.
export const FORMAT_ICON_PATHS: Record<FormatIcon, readonly string[]> = {
  bold: ["M7 5h6a3.5 3.5 0 0 1 0 7H7z", "M7 12h7a3.5 3.5 0 0 1 0 7H7z"],
  italic: ["M10 5h7", "M7 19h7", "M14 5l-4 14"],
  link: [
    "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1",
    "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  ],
  "heading-1": ["M3 6v12", "M3 12h8", "M11 6v12", "M16 12l2-1.5V18"],
  "heading-2": [
    "M3 6v12",
    "M3 12h8",
    "M11 6v12",
    "M15.5 12a2.3 2.3 0 0 1 4.5.5c0 1.5-4.5 3.5-4.5 5.5h4.8",
  ],
  "heading-3": ["M3 6v12", "M3 12h8", "M11 6v12", "M15.5 11h4.5l-2.5 3a2.4 2.4 0 1 1-2 3.5"],
  "bullet-list": ["M9 7h11", "M9 12h11", "M9 17h11", "M4 7h.01", "M4 12h.01", "M4 17h.01"],
  "numbered-list": [
    "M10 7h10",
    "M10 12h10",
    "M10 17h10",
    "M4 5.5l1.2-.8V9",
    "M3.8 11.2a1.2 1.2 0 0 1 2.4.2c0 .9-2.4 1.6-2.4 2.6h2.5",
    "M3.8 15.6h2.2l-1 1.4a1.2 1.2 0 1 1-1 1.8",
  ],
  // Le micro : la capsule en premier (la saisie vocale en écoute la remplit), puis l'arceau et le pied.
  microphone: [
    "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z",
    "M6 11a6 6 0 0 0 12 0",
    "M12 17v4",
    "M9 21h6",
  ],
  // Un cercle ouvert : il tourne pendant la préparation de la langue.
  spinner: ["M12 4a8 8 0 1 0 8 8"],
  date: [
    "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z",
    "M4 10.5h16",
    "M8 4v4",
    "M16 4v4",
  ],
  markdown: [
    "M4 7h16v10H4z",
    "M7 14v-4l2 2.5L11 10v4",
    "M15 10v4",
    "M15 14l-1.5-1.5",
    "M15 14l1.5-1.5",
  ],
  copy: [
    "M9 9h10a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z",
    "M16 9V6a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3",
  ],
  focus: [
    "M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12z",
    "M12 12h.01",
    "M12 3v3",
    "M12 18v3",
    "M3 12h3",
    "M18 12h3",
  ],
  "full-screen": ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5"],
  "full-screen-exit": ["M9 4v5H4", "M15 4v5h5", "M9 20v-5H4", "M15 20v-5h5"],
  // Les douze rayons de l'icône de la colonne Claude Code, un tracé par rayon.
  claude: CLAUDE_RAYS,
  // La colonne Codex : une invite de commande dans un cadre.
  codex: CODEX_PROMPT,
};

// Menus du clic droit, menu de création, listes et bande du haut.
/** Les dessins propres aux menus du clic droit (ceux de la barre et du canvas ne sont pas redéclarés). */
export type MenuIcon =
  | "new-tab"
  | "open-left"
  | "open-right"
  | "close"
  | "pin"
  | "unpin"
  | "print"
  | "history"
  | "web"
  | "group"
  | "go-to-group"
  | "replace"
  | "external-link"
  | "remove"
  | "align-center"
  | "align-right"
  | "align-top"
  | "align-middle"
  | "align-bottom"
  | "distribute-horizontal"
  | "distribute-vertical"
  | "grid"
  | "snap"
  | "lock"
  | "correct"
  | "rewrite"
  | "workspace"
  | "no-color"
  | "add-child"
  | "add-sibling"
  | "calendar"
  | "star"
  | "claude"
  | "codex"
  | "search"
  | "plug"
  | "settings"
  // Repris de la barre de mise en forme ou du canvas.
  | "copy"
  | "markdown"
  | "export"
  | "trash"
  | "edit"
  | "image"
  | "add"
  | "lines"
  | "line"
  | "arrow"
  | "double-arrow"
  | "align-left"
  | "zoom-selection"
  | "palette"
  | "microphone"
  | "annotate"
  | "inbox"
  | "pdf"
  | "cut";

/** Les deux dessins du bouton des panneaux latéraux, dans la bande du haut : panneau plein (montrés), vide (cachés). */
export type WindowIcon = "side-panels-shown" | "side-panels-hidden";

/** Tous les dessins du jeu : ceux du menu de création, du chevron, de la bande du haut et des menus du clic droit. */
export type AppIcon = NewContentIcon | "chevron" | WindowIcon | MenuIcon;

const SHEET = "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z";
const WINDOW = "M4 5h16v14H4z";
const CIRCLE = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z";
const PIN = ["M9 4h6", "M10 4v6l-3 4h10l-3-4V4", "M12 14v6"];
const PANELS_FRAME = "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z";

const APP_ICON_PATHS: Record<AppIcon, readonly string[]> = {
  note: [SHEET, "M14 3v5h5", "M9 13h6", "M9 17h6"],
  template: [SHEET, "M14 3v5h5", "M9 12h6v3H9z", "M9 18h3"],
  notebook: ["M5 4h12a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2z", "M9 4v16", "M12 9h4"],
  "mind-map": [
    "M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "M5 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "M19 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "M5 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "M19 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "M6.5 7.5l4 3",
    "M17.5 7.5l-4 3",
    "M6.5 16.5l4-3",
    "M17.5 16.5l-4-3",
  ],
  canvas: ["M4 5h7v6H4z", "M13 13h7v6h-7z", "M11 8h2a2 2 0 0 1 2 2v3"],
  crm: ["M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M5 20a7 7 0 0 1 14 0"],
  "agenda-12": ["M4 5h16v14H4z", "M4 9h16", "M4 14h16", "M9.3 9v10", "M14.7 9v10"],
  // Ce qui entre (flèche vers la droite) et ce qui sort (flèche vers la gauche).
  "in-out": ["M4 8h12", "M12 4l4 4-4 4", "M20 16H8", "M12 12l-4 4 4 4"],
  chevron: ["M6 9l6 6 6-6"],
  // Panneau plein : le trait de séparation et les lignes des listes ; panneau vide : un pointillé.
  "side-panels-shown": [PANELS_FRAME, "M10 5v14", "M6.5 9h1", "M6.5 12h1", "M6.5 15h1"],
  "side-panels-hidden": [PANELS_FRAME, "M10 7v2", "M10 11v2", "M10 15v2"],
  "new-tab": [WINDOW, "M12 9v6", "M9 12h6"],
  "open-left": [WINDOW, "M12 5v14", "M10 9l-3 3 3 3"],
  "open-right": [WINDOW, "M12 5v14", "M14 9l3 3-3 3"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  pin: PIN,
  unpin: [...PIN, "M4 4l16 16"],
  print: [
    "M7 9V4h10v5",
    "M7 17H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-2",
    "M7 14h10v6H7z",
  ],
  history: ["M4 12a8 8 0 1 0 2.5-5.8", "M4 4v5h5", "M12 8v4l3 2"],
  web: [CIRCLE, "M3 12h18", "M12 3c3 3 3 15 0 18", "M12 3c-3 3-3 15 0 18"],
  group: ["M4 8V4h4", "M16 4h4v4", "M20 16v4h-4", "M8 20H4v-4", "M10 10h4v4h-4z"],
  "go-to-group": [
    "M12 4v4",
    "M12 16v4",
    "M4 12h4",
    "M16 12h4",
    "M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  ],
  replace: ["M5 8h13", "M14 4l4 4-4 4", "M19 16H6", "M10 12l-4 4 4 4"],
  "external-link": [
    "M14 4h6v6",
    "M20 4l-9 9",
    "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  ],
  remove: [CIRCLE, "M8 12h8"],
  "align-center": ["M12 3v18", "M6 7h12", "M8 12h8", "M5 17h14"],
  "align-right": ["M20 4v16", "M4 7h12", "M8 12h8", "M6 17h10"],
  "align-top": ["M4 4h16", "M7 8v12", "M12 8v8", "M17 8v10"],
  "align-middle": ["M3 12h18", "M7 5v14", "M12 8v8", "M17 6v12"],
  "align-bottom": ["M4 20h16", "M7 4v12", "M12 8v8", "M17 6v10"],
  "distribute-horizontal": ["M4 4v16", "M20 4v16", "M10 8h4v8h-4z"],
  "distribute-vertical": ["M4 4h16", "M4 20h16", "M8 10h8v4H8z"],
  grid: ["M4 4h16v16H4z", "M4 9.3h16", "M4 14.7h16", "M9.3 4v16", "M14.7 4v16"],
  snap: ["M6 4v8a6 6 0 0 0 12 0V4", "M6 8h4", "M14 8h4"],
  lock: ["M6 11h12v9H6z", "M8 11V8a4 4 0 0 1 8 0v3"],
  correct: ["M3 18l5-12 5 12", "M5 14h6", "M15 15l2.5 2.5L22 12"],
  rewrite: ["M4 12a8 8 0 0 1 14-5", "M18 3v4h-4", "M20 12a8 8 0 0 1-14 5", "M6 21v-4h4"],
  workspace: ["M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"],
  "no-color": [CIRCLE, "M5.6 5.6l12.8 12.8"],
  "add-child": ["M4 4h7v5H4z", "M7.5 9v7h5", "M12.5 13.5h7v5h-7z"],
  "add-sibling": ["M3 5h8v4H3z", "M3 15h8v4H3z", "M16 8v8", "M13 12h6"],
  calendar: ["M4 6h16v14H4z", "M4 10h16", "M8 3v4", "M16 3v4"],
  star: ["M12 3l2.6 5.9 6.4.7-4.8 4.3 1.4 6.3L12 17l-5.6 3.2 1.4-6.3L3 9.6l6.4-.7z"],
  claude: CLAUDE_RAYS,
  codex: CODEX_PROMPT,
  search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M16 16l4.5 4.5"],
  // Engrenage : huit dents autour d'un cercle.
  settings: [
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    "M10.5 3h3l.5 2.4 1.5.9 2.3-.8 1.5 2.6-1.8 1.6v1.8l1.8 1.6-1.5 2.6-2.3-.8-1.5.9-.5 2.4h-3l-.5-2.4-1.5-.9-2.3.8-1.5-2.6 1.8-1.6v-1.8L4.7 8.1l1.5-2.6 2.3.8 1.5-.9z",
  ],
  plug: ["M9 3v5", "M15 3v5", "M6 8h12v3a6 6 0 0 1-12 0z", "M12 17v4"],
  palette: CANVAS_ICON_PATHS.palette,
  microphone: FORMAT_ICON_PATHS.microphone,
  copy: FORMAT_ICON_PATHS.copy,
  markdown: FORMAT_ICON_PATHS.markdown,
  export: CANVAS_ICON_PATHS.export,
  trash: CANVAS_ICON_PATHS.trash,
  edit: CANVAS_ICON_PATHS.edit,
  image: CANVAS_ICON_PATHS.image,
  add: CANVAS_ICON_PATHS["zoom-in"],
  lines: CANVAS_ICON_PATHS.lines,
  line: CANVAS_ICON_PATHS.line,
  arrow: CANVAS_ICON_PATHS.arrow,
  "double-arrow": CANVAS_ICON_PATHS["double-arrow"],
  "align-left": CANVAS_ICON_PATHS.align,
  "zoom-selection": CANVAS_ICON_PATHS.focus,
  // Une bulle de dialogue (petite queue en bas à gauche) et une ligne de texte dedans (maquette validée le 08/12/2026).
  annotate: ["M4 5h16v11H9l-5 4z", "M8 10.5h8"],
  // Un bac de réception : le bac et son creux (maquette de l'Inbox validée le 10/12/2026).
  inbox: ["M3 13l3-8h12l3 8v6H3z", "M3 13h5l1.5 2.5h5L16 13h5"],
  // Une feuille au coin plié et une page de texte en lignes serrées : un document à lire tel quel.
  pdf: [SHEET, "M14 3v5h5", "M9 11h3", "M9 14h6", "M9 17h6", "M9 11v6"],
  cut: [
    "M6 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M6 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M8.6 8.6L20 18",
    "M8.6 15.4L20 6",
  ],
};

/** Tous les noms du jeu. */
export const APP_ICONS = Object.keys(APP_ICON_PATHS) as readonly AppIcon[];

/** Un SVG décoratif de la grille de 24 sur 24, avec ses attributs et ses tracés. */
function drawIcon(
  shapes: readonly string[],
  attributes: Readonly<Record<string, string>>,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const [name, value] of Object.entries(attributes)) svg.setAttribute(name, value);
  for (const shape of shapes) {
    const path = document.createElementNS(SVG_NAMESPACE, "path");
    path.setAttribute("d", shape);
    svg.append(path);
  }
  return svg;
}

const STROKE = {
  focusable: "false",
  fill: "none",
  stroke: "currentColor",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
} as const;

/** Une icône des menus, des listes et de la bande du haut, à trait fin (épaisseur donnée par la feuille de style). */
export function appIcon(icon: AppIcon): SVGSVGElement {
  return drawIcon(APP_ICON_PATHS[icon], STROKE);
}

/** Une icône du canvas : la classe `canvas-icon` lui donne sa taille et son trait ; elle n'attrape pas les clics. */
export function canvasIcon(name: CanvasIcon): SVGSVGElement {
  const svg = drawIcon(CANVAS_ICON_PATHS[name], {});
  svg.classList.add("canvas-icon");
  return svg;
}

/** Une icône de la barre de mise en forme, à trait de 1,6 (le nom du bouton vient de sa commande). */
export function formatIcon(icon: FormatIcon): SVGSVGElement {
  return drawIcon(FORMAT_ICON_PATHS[icon], { ...STROKE, "stroke-width": "1.6" });
}
