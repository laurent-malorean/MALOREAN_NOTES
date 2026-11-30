// Le découpage du catalogue de textes en modules (doc/decisions/0110) : à quel fichier de `locales/<langue>/` va
// chaque fichier de l'interface. La liste des modules ci-dessous est celle des fichiers de `locales/fr/` (plus
// `commun`, `erreurs`, `fichiers` et `outils-mcp`, qui ne viennent pas d'un fichier de l'interface). Le premier motif qui
// reconnaît le chemin (relatif à `ui/src`) donne le module ; un chemin que rien ne reconnaît est « a-classer » :
// l'inventaire le montre, le contrôle de la CI le refuse. Les motifs se lisent sur le nom du fichier seul (jamais sur
// le dossier : `screens/` ne reconnaît pas « screen ») ; seul le dossier `editor/` fait exception.
export const INTERFACE_MODULES = [
  ["saisie-vocale", /(^|\/)(voice|microphone|tap-shortcut|download-progress)/],
  ["claude", /(^|\/)(claude|agent-map|connect-ai|mcp-servers)/],
  ["canvas", /(^|\/)canvas/],
  ["carte-mentale", /(^|\/)mind-map/],
  ["crm", /(^|\/)crm/],
  ["agenda", /(^|\/)(agenda|date-picker)/],
  ["cahier-de-recherche", /(^|\/)research-notebook/],
  ["menus", /(^|\/)(app-menu|new-content-menu|note-menu|context-menu|new-contents|content-type|menus-icons)/],
  ["commandes", /(^|\/)(commands|palette|shortcuts?|quick-open|screen-actions)/],
  ["reglages", /(^|\/)(settings|connection-settings|index-settings|index-status|meaning|favorites?|journal|reporting|templates|favorite-star|workspace-settings)/],
  ["recherche", /(^|\/)(search|result-sections)/],
  ["ecriture", /(^|\/)(writing|format-bar|editor-tools|proposal|typewriter|focus)/],
  ["editeur", /^editor\/.*$/],
  ["espaces", /(^|\/)(workspaces?|folders?|folder-choice|name-prompt|renaming|fold-memory)/],
  ["liens", /(^|\/)(link|backlinks|related)/],
  ["etiquettes", /(^|\/)tags?/],
  ["historique", /(^|\/)history/],
  ["corbeille", /(^|\/)trash/],
  ["export", /(^|\/)(export|rich|note-copy)/],
  ["notifications", /(^|\/)(messages|confirmation|saving|saved|external|autosave)/],
  ["fenetre", /(^|\/)(about|layout|panel|window|truncated)/],
  ["notes", /(^|\/)(notes?|columns|tabs|screen|selection|recent|rendering)/],
];

/** Le module d'un fichier de l'interface (chemin relatif à la racine du dépôt, `ui/src/...`). */
export function moduleOf(file) {
  const path = file.replace(/^ui\/src\//, "");
  const name = path.split("/").pop() ?? path;
  const found = INTERFACE_MODULES.find(([module, pattern]) => pattern.test(module === "editeur" ? path : name));
  return found ? found[0] : "a-classer";
}

/** Les fichiers de `locales/fr/` : les modules de l'interface plus ceux qui ne viennent pas de l'interface. */
export function catalogFiles() {
  return ["commun", ...INTERFACE_MODULES.map(([name]) => name), "erreurs", "fichiers", "outils-mcp"].sort();
}
