// Détecte les textes écrits en dur dans le code de l'interface (ui/src), c'est-à-dire ce que l'utilisateur lit et
// qui ne vient pas encore du catalogue de textes (doc/decisions/0110). Une seule définition, deux usages :
// l'inventaire (scripts/inventaire-textes.mjs) et le contrôle de la CI (scripts/controle-textes.mjs).
// Méthode : l'arbre syntaxique de TypeScript ; chaque chaîne (ou gabarit) du code de production est un texte si
// elle n'est pas dans un contexte technique (import, type, clé, comparaison, sélecteur, nom d'attribut…) et si son
// contenu a la forme d'un texte (`looksLikeText`). Ce que le code n'écrit pas en toutes lettres n'est pas vu.
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/** Fichiers de `ui/src` qui ne portent aucun texte lu par l'utilisateur : tests, types générés, essai de l'application. */
const EXCLUDED = [/\.test\.ts$/, /\.d\.ts$/, /(^|\/)bridge\/generated\//, /(^|\/)essai\//];

/** Appels dont les arguments textuels sont des noms techniques (sélecteurs, événements, attributs), jamais des textes. */
const TECHNICAL_CALLS = new Set([
  ...["querySelector", "querySelectorAll", "closest", "matches", "getElementById", "getElementsByClassName"],
  ...["add", "remove", "toggle", "contains", "replace", "addEventListener", "removeEventListener"],
  ...["removeAttribute", "getAttribute", "hasAttribute", "createElement", "createElementNS", "dispatchEvent"],
  ...["invoke", "getItem", "setItem", "removeItem", "setProperty", "getPropertyValue", "removeProperty"],
  ...["includes", "startsWith", "endsWith", "indexOf", "split", "join", "match", "matchAll", "test", "normalize"],
  ...["hasOwn", "has", "get", "set", "delete", "on", "off", "emit", "listen", "Symbol", "RegExp", "CustomEvent"],
  ...["Event", "KeyboardEvent", "MouseEvent", "PointerEvent", "URL", "Worker", "Audio", "replaceAll", "padStart"],
  ...["localeCompare", "toLocaleString", "toLocaleDateString", "toLocaleTimeString", "DateTimeFormat"],
  ...["NumberFormat", "Collator", "PluralRules", "fromEntries", "assign", "defineProperty", "getComputedStyle"],
  ...["log", "warn", "info", "debug", "error", "stringify", "parse", "fetch", "convertFileSrc", "padEnd"],
]);

/** Propriétés dont la valeur est lue par l'utilisateur : le texte d'un bouton, une info-bulle, une étiquette. */
const TEXT_SINKS = new Set([
  ...["textContent", "innerText", "title", "placeholder", "ariaLabel", "alt", "label", "text", "message"],
  ...["description", "tooltip", "hint", "caption", "heading", "legend", "summary"],
]);

/** Attributs dont la valeur est lue par l'utilisateur ou par un lecteur d'écran. */
const TEXT_ATTRIBUTES = new Set(["aria-label", "title", "placeholder", "alt", "aria-description"]);

/** Propriétés dont la valeur est technique même quand elle ressemble à un texte. */
const TECHNICAL_PROPERTIES = new Set([
  ...["className", "id", "name", "type", "kind", "role", "htmlFor", "href", "src", "value", "key", "code"],
  ...["font", "fontFamily", "cursor", "display", "position", "color", "background", "border", "transition"],
  ...["method", "mode", "event", "selector", "pattern", "icon", "tag", "tagName", "lang", "locale", "format"],
]);

/**
 * Mots seuls, capitalisés, qui sont des noms de touches ou de technologies, jamais des textes. Exceptions justifiées
 * (doc/developpement/code.md) :
 *   - `Ctrl`, `Cmd`, `Maj` (avec `Alt`, `Shift`, `Mod`) : les noms de modificateurs du raccourci tel qu'il s'écrit
 *     (`Cmd+Maj+8`), format gardé dans les préférences et lu par la palette ; l'utilisateur voit les symboles du Mac
 *     (⌘ ⇧ ⌃ ⌥), pas ces mots ;
 *   - `PDF` : le nom du format, le même dans toutes les langues (comme `Markdown`).
 */
const NOT_TEXT_WORDS = new Set([
  ...["Enter", "Escape", "Backspace", "Tab", "Delete", "Home", "End", "Shift", "Control", "Alt", "Meta"],
  ...["Space", "Dead", "Process", "Insert", "Clear", "Help", "Pause", "Cancel", "Menlo", "Monaco", "Consolas"],
  ...["Helvetica", "Arial", "Georgia", "Courier", "Markdown", "Canvas", "Claude", "Tauri", "WebKit", "Json"],
  ...["Link", "Image", "Files", "Task", "Table", "Comment", "Paragraph", "Mod", "Ctrl", "Cmd", "Maj", "PDF"],
]);

/**
 * Une touche de modificateur seule, côté gauche ou droit, telle que le raccourci de la saisie vocale l'écrit
 * (`Cmd droite`) : un format gardé dans les préférences, pas un texte ; l'écran en montre le symbole et le côté lu au
 * catalogue (`saisie-vocale-cote-gauche`).
 */
const WRITTEN_TAP_KEY = /^(Ctrl|Alt|Cmd|Maj) (gauche|droite)$/;

/** Mots qui, seuls autour d'une valeur insérée, sont des noms de classes CSS (`${classe} link`), pas des textes. */
const CLASS_WORDS = new Set(["link", "empty", "active", "hidden", "selected", "disabled"]);

const LETTER = /\p{L}/u;
const ACCENTED = /[À-ÖØ-öø-ÿŒœ«»…’]/u;
const TEXT_CHARACTERS = /^[\p{L}\p{N}'’.,;:!?()%/&+{}\s-]+$/u;

/** Du code CSS, un tracé SVG ou des noms de classes autour de valeurs insérées : pas un texte. */
function isClassList(text) {
  if (!text.includes("{}")) return false;
  if (/^\{\}\s*;/.test(text)) return true;
  const words = text.replace(/\{\}/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.every((word) => /^[MmLlCcZz]$/.test(word) || word === ",")) return true;
  return words.length > 0 && words.every((word) => CLASS_WORDS.has(word) || /^[a-z]+(-[a-z]+)+$/.test(word));
}

/**
 * La chaîne a-t-elle la forme d'un texte lu par l'utilisateur ? `sink` : elle est écrite là où l'utilisateur la lit
 * (texte d'un bouton, info-bulle) : un mot seul suffit alors.
 */
export function looksLikeText(value, sink = false) {
  const text = value.trim();
  if (!LETTER.test(text) || WRITTEN_TAP_KEY.test(text)) return false;
  if (/^(https?:|\/|\.|#|--|[a-z]+:\/\/)/.test(text)) return false;
  if (/^[MmLlHhVvCcSsQqTtAaZz][\dMmLlHhVvCcSsQqTtAaZz\s.,-]*$/.test(text) && /\d/.test(text)) return false;
  if (/^[\w./-]+\.(css|ts|js|json|md|png|svg|html|ftl|wav|mp3)$/i.test(text)) return false;
  if (/<\/?[a-z][^>]*>/i.test(text) || /[a-z-]+:\s*[^;]+;/.test(text) && /[a-z]-?[a-z]*:\s*[{}\w#.-]+;/.test(text) || isClassList(text)) return false;
  // Un texte accentué est un texte, sauf une table de lettres accentuées (pliage des accents) : aucune lettre ASCII.
  if (ACCENTED.test(text)) return /[a-zA-Z]/.test(text);
  const words = text.split(/\s+/);
  if (words.length >= 2) return TEXT_CHARACTERS.test(text) && /^(\p{Lu}|\{\})/u.test(text);
  if (/^\p{Lu}\p{Ll}{2,}[.…!?]?$/u.test(text)) return !NOT_TEXT_WORDS.has(text);
  return sink && /^\p{L}{2,}$/u.test(text) && !NOT_TEXT_WORDS.has(text);
}

function listSources(root) {
  const base = join(root, "ui", "src");
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".ts") && !EXCLUDED.some((pattern) => pattern.test(relative(base, path)))) found.push(path);
    }
  };
  walk(base);
  return found.sort();
}

/** Le nom que l'appel ou la propriété porte (`a.b.querySelector(...)` : `querySelector`). */
function calleeName(ts, node) {
  const callee = ts.isNewExpression(node) || ts.isCallExpression(node) ? node.expression : node;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return ts.isIdentifier(callee) ? callee.text : "";
}

/** Le nom de la propriété ou de la variable à laquelle la valeur est donnée, s'il y en a un. */
function targetName(ts, parent) {
  if (ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent)) return ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name) ? parent.name.text : "";
  if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) return calleeName(ts, parent.left);
  return "";
}

const COMPARISONS = (ts) => new Set([
  ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);

/** Le contexte du texte : `skip` (technique), `sink` (lu par l'utilisateur) ou `plain`. */
function contextOf(ts, node) {
  const parent = node.parent;
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isLiteralTypeNode(parent)) return "skip";
  if (ts.isPropertyAssignment(parent) && parent.name === node) return "skip";
  if (ts.isPropertySignature(parent) || ts.isEnumMember(parent) || ts.isComputedPropertyName(parent)) return "skip";
  if (ts.isElementAccessExpression(parent) || ts.isCaseClause(parent) || ts.isImportTypeNode(parent)) return "skip";
  if (ts.isBinaryExpression(parent) && COMPARISONS(ts).has(parent.operatorToken.kind)) return "skip";
  if (ts.isTaggedTemplateExpression(parent) || ts.isExternalModuleReference(parent)) return "skip";
  const target = targetName(ts, parent);
  if (target !== "") return TECHNICAL_PROPERTIES.has(target) ? "skip" : TEXT_SINKS.has(target) ? "sink" : "plain";
  if (ts.isCallExpression(parent) || ts.isNewExpression(parent)) {
    const name = calleeName(ts, parent);
    if (name === "setAttribute") return parent.arguments[0] === node ? "skip" : TEXT_ATTRIBUTES.has(parent.arguments[0]?.text ?? "") ? "sink" : "skip";
    if (TECHNICAL_CALLS.has(name)) return "skip";
    if (name === "Option") return parent.arguments[0] === node ? "sink" : "skip";
  }
  return "plain";
}

/** Le texte d'un gabarit : ses morceaux, avec `{}` à la place de chaque valeur insérée. */
function templateText(ts, node) {
  if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join("");
}

/**
 * Les textes en dur du code de production de l'interface : `{ file, line, text }`, `file` relatif à `root`.
 * `typescript` est celui de `ui/node_modules` du dépôt qui porte ce script, quel que soit `root`.
 */
export function detectInterfaceTexts(root) {
  const ts = createRequire(import.meta.url)("../../ui/node_modules/typescript");
  const texts = [];
  for (const path of listSources(root)) {
    const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.ES2022, true);
    const visit = (node) => {
      const isText = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);
      if (isText) {
        const context = contextOf(ts, node);
        const value = ts.isStringLiteral(node) ? node.text : templateText(ts, node);
        if (context !== "skip" && looksLikeText(value, context === "sink")) {
          const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
          texts.push({ file: relative(root, path), line, text: value });
        }
        if (!ts.isTemplateExpression(node)) return;
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return texts;
}
