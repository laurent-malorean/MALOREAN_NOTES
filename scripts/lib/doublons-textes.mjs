// Les textes identiques répétés dans un catalogue (doc/decisions/0110, spécification doc/specs/multilingue.md § 8) :
// un mot ou un court libellé qui a le même sens partout s'écrit une fois, dans `commun.ftl`.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { FluentResource } = require("../../ui/node_modules/@fluent/bundle");

/** Sous ce nombre de mots, un texte identique dans deux clés est un doublon à fusionner (sauf exception justifiée). */
export const SHORT_TEXT_WORDS = 3;

/** Le texte d'un motif Fluent, tel qu'on le lit : le texte tel quel, chaque `{ … }` écrit `{…}`. */
function patternText(pattern) {
  if (typeof pattern === "string") return pattern;
  if (!Array.isArray(pattern)) return "";
  return pattern.map((part) => (typeof part === "string" ? part : "{…}")).join("");
}

/** Les fichiers qu'un autre programme lit (erreurs envoyées par Rust, noms écrits dans les fichiers, outils MCP) : leurs textes ne sont pas comparés. */
export const NOT_COMPARED = new Set(["erreurs", "fichiers", "outils-mcp"]);

/** Le nombre de mots d'un texte (les espaces séparent ; un `{…}` compte pour un mot ; une ponctuation seule n'en est pas un). */
export function wordCount(text) {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]|\{…\}/u.test(word)).length;
}

/**
 * Les messages d'un fichier `.ftl` : `{ key, text, signature }`. `signature` identifie le message en entier (valeur,
 * paramètres et attributs compris) : deux messages sont identiques quand leurs signatures le sont.
 */
export function readMessages(source) {
  return new FluentResource(source).body
    .filter((entry) => entry.id && !entry.id.startsWith("-"))
    .map((message) => ({
      key: message.id,
      text: patternText(message.value),
      signature: JSON.stringify([message.value, message.attributes]),
    }));
}

/** Les messages à comparer de tous les fichiers d'une langue : `[{ key, file, text, signature }]`. */
export function readLanguage(root, language) {
  const directory = join(root, "locales", language);
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".ftl") && !NOT_COMPARED.has(name.replace(/\.ftl$/, "")))
    .sort()
    .flatMap((name) => readMessages(readFileSync(join(directory, name), "utf8")).map((message) => ({ ...message, file: `locales/${language}/${name}` })));
}

/**
 * Les groupes de messages qui ont la même valeur : `[{ text, words, messages }]`, du plus répété au moins répété.
 */
export function findDuplicates(messages) {
  const groups = new Map();
  for (const message of messages) {
    if (!groups.has(message.signature)) groups.set(message.signature, []);
    groups.get(message.signature).push(message);
  }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({ text: group[0].text, words: wordCount(group[0].text), messages: group }))
    .sort((a, b) => b.messages.length - a.messages.length || a.text.localeCompare(b.text));
}

/** Les exceptions justifiées : `{ "texte": "pourquoi on le garde en double" }` (scripts/doublons-textes-exceptions.json). */
export function readExceptions(root) {
  const path = join(root, "scripts", "doublons-textes-exceptions.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
}
