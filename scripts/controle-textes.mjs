#!/usr/bin/env node
// Contrôles du catalogue de textes (doc/decisions/0110, spécification doc/specs/multilingue.md § 8), joués par
// scripts/ci.sh. La CI refuse :
//   - un fichier du catalogue illisible (ligne que Fluent ne comprend pas), une clé mal formée ou qui n'a pas le nom de
//     son fichier pour préfixe (`saisie-vocale-titre` dans `saisie-vocale.ftl`), une clé en double dans une langue ;
//   - une clé présente dans une langue et absente d'une autre (le français est la référence), ou en plus ;
//   - un texte à paramètres dont les paramètres ne sont pas les mêmes dans toutes les langues ;
//   - une clé utilisée dans le code (`t("clé")`) et absente du catalogue, ou un appel `t(…)` dont la clé n'est pas écrite en
//     toutes lettres ; une clé du catalogue que rien n'utilise (`outils-mcp.ftl` : contrôlé à part, voir ci-dessous) ;
//     (exception : la clé que Rust envoie, dans une erreur ou pour le résumé d'un outil, marquée
//     `// t-dynamique : clé envoyée par Rust (erreurs-…)` ou `(outils-mcp-…)`) ;
//   - un outil MCP déclaré en Rust (`crates/domain/src/app_tools.rs`) sans résumé dans une langue du catalogue
//     (`outils-mcp-` + son nom, tirets à la place des soulignés), ou un résumé qui ne correspond à aucun outil
//     (doc/specs/multilingue.md § 7) ;
//   - une erreur de Rust (`ErrorText::new("erreurs-…")`, fiche 0118) dont la clé n'est pas dans le catalogue fr, ou dont les
//     paramètres envoyés (`.with("nom", …)`) ne sont pas ceux du texte ;
//   - un texte de `fichiers.ftl` (lu par Rust, fiche 0119) qui n'est pas du texte brut sur une ligne ;
//   - un mot ou un court libellé (moins de 3 mots) écrit dans deux clés du catalogue de référence : il va une seule fois dans
//     `commun.ftl`, sauf exception justifiée dans `scripts/doublons-textes-exceptions.json` ; une exception qui ne correspond
//     plus à un doublon est refusée aussi (les erreurs, les noms de fichiers et les outils MCP ne sont pas comparés) ;
//   - un `t(…)` lu à l'import d'un module (hors d'une fonction) : le texte serait figé avant le choix de la langue ;
//   - un texte en dur de plus dans l'interface : un module ne peut avoir plus de textes que `scripts/textes-en-dur.json` ;
//     avec `--serre` (fin de fonction), il ne peut pas en avoir moins non plus : le seuil se baisse dans le même commit.
//   node scripts/controle-textes.mjs [--racine DIR] [--serre]
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { SHORT_TEXT_WORDS, findDuplicates, readExceptions, readLanguage } from "./lib/doublons-textes.mjs";
import { moduleOf } from "./lib/modules-de-textes.mjs";
import { detectInterfaceTexts } from "./lib/textes-interface.mjs";

const require = createRequire(import.meta.url);
const { FluentResource } = require("../ui/node_modules/@fluent/bundle");
const ts = require("../ui/node_modules/typescript");

const REFERENCE = "fr";
const KEY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Fichiers que Rust lit lui-même (doc/decisions/0119) : un texte brut sur une ligne, sans paramètre ni attribut. */
const READ_BY_RUST = new Set(["fichiers"]);
/** Fichiers dont les clés sont lues ailleurs que par `t("…")` : les résumés des outils MCP ont leur propre contrôle (`checkTools`). */
const UNCHECKED_FOR_USE = new Set(["outils-mcp"]);
/** Où Rust déclare les outils MCP (`Self::ReadNote => "read_note"`), et le préfixe de la clé du résumé de chacun. */
const TOOLS_FILE = "crates/domain/src/app_tools.rs";
const SUMMARY_PREFIX = "outils-mcp-";

const args = process.argv.slice(2);
const rootIndex = args.indexOf("--racine");
const root = rootIndex === -1 ? new URL("..", import.meta.url).pathname : args[rootIndex + 1];
const strict = args.includes("--serre");
const problems = [];
const problem = (text) => problems.push(text);

/** Les variables (`$nom`) qu'utilise un motif Fluent, sélecteurs et fonctions compris. */
function variablesOf(node, found = new Set()) {
  if (Array.isArray(node)) node.forEach((child) => variablesOf(child, found));
  else if (node && typeof node === "object") {
    if (node.type === "var") found.add(node.name);
    Object.values(node).forEach((child) => variablesOf(child, found));
  }
  return found;
}

/** Un message qui n'est que du texte sur une ligne (le lecteur de Rust ne comprend rien de plus). */
function isPlainLine(message) {
  const attributes = message.attributes ? Object.keys(message.attributes).length : 0;
  return typeof message.value === "string" && !message.value.includes("\n") && attributes === 0;
}

/** Le catalogue : `{ langue: { clé: { file, variables } } }`, avec les problèmes de forme relevés au passage. */
function readCatalog() {
  const catalog = {};
  const base = join(root, "locales");
  if (!existsSync(base)) return catalog;
  const languages = readdirSync(base, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  for (const language of languages.sort()) {
    catalog[language] = {};
    for (const name of readdirSync(join(base, language)).filter((file) => file.endsWith(".ftl")).sort()) {
      const module = name.replace(/\.ftl$/, "");
      const path = `locales/${language}/${name}`;
      const source = readFileSync(join(base, language, name), "utf8");
      const messages = new FluentResource(source).body.filter((entry) => entry.id && !entry.id.startsWith("-"));
      const written = source.split("\n").filter((line) => /^[A-Za-z][\w-]*\s*=/.test(line)).length;
      if (written !== messages.length) problem(`${path} : ${written - messages.length} entrée(s) que Fluent ne comprend pas`);
      for (const message of messages) {
        if (!KEY.test(message.id)) problem(`${path} : clé « ${message.id} » mal formée (minuscules, chiffres et tirets, sans accent)`);
        else if (!message.id.startsWith(`${module}-`)) problem(`${path} : la clé « ${message.id} » doit commencer par « ${module}- »`);
        if (READ_BY_RUST.has(module) && !isPlainLine(message)) problem(`${path} : « ${message.id} » est lu par Rust : un texte sur une ligne, sans paramètre ni attribut`);
        if (message.id in catalog[language]) problem(`${path} : clé « ${message.id} » déjà écrite dans ${catalog[language][message.id].file}`);
        catalog[language][message.id] = { file: path, module, variables: [...variablesOf([message.value, message.attributes])].sort() };
      }
    }
  }
  return catalog;
}

function compareLanguages(catalog) {
  const reference = catalog[REFERENCE] ?? {};
  for (const [language, messages] of Object.entries(catalog)) {
    if (language === REFERENCE) continue;
    for (const key of Object.keys(reference)) {
      if (!(key in messages)) problem(`locales/${language} : la clé « ${key} » manque (elle est dans ${REFERENCE})`);
      else if (reference[key].variables.join() !== messages[key].variables.join()) {
        problem(`locales/${language} : « ${key} » a les paramètres [${messages[key].variables}] au lieu de [${reference[key].variables}] (${REFERENCE})`);
      }
    }
    for (const key of Object.keys(messages)) if (!(key in reference)) problem(`locales/${language} : la clé « ${key} » n'est pas dans ${REFERENCE}`);
  }
}

function listFiles(directory, extension, skip) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return skip(path) ? [] : listFiles(path, extension, skip);
    return entry.name.endsWith(extension) ? [path] : [];
  });
}

/** Les clés écrites dans un appel `t(…)` : le texte de la clé, ou de chaque branche d'une condition ; sinon `null`. */
function keysOfCall(argument) {
  if (!argument) return null;
  if (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)) return [argument.text];
  if (ts.isConditionalExpression(argument)) {
    const branches = [keysOfCall(argument.whenTrue), keysOfCall(argument.whenFalse)];
    return branches.includes(null) ? null : branches.flat();
  }
  if (ts.isParenthesizedExpression(argument)) return keysOfCall(argument.expression);
  return null;
}

/** Ce que le code de l'interface demande au catalogue (`t("clé")`) et toutes ses chaînes (pour les clés lues autrement). */
function readUses() {
  const asked = [];
  const strings = new Set();
  const files = listFiles(join(root, "ui", "src"), ".ts", (path) => path.includes("/bridge/generated"));
  for (const path of files) {
    const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.ES2022, true);
    const production = !/\.test\.ts$/.test(path);
    const visit = (node, inFunction = false) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) strings.add(node.text);
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t" && production) {
        const keys = keysOfCall(node.arguments[0]);
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        if (!inFunction) problem(`${relative(root, path)}:${line} : t(…) est lu à l'import du module : le texte serait figé avant le choix de la langue, l'écrire dans une fonction`);
        const lines = source.text.split("\n");
        const sentByRust = /t-dynamique : clé envoyée par Rust \((erreurs|outils-mcp)-/.test(`${lines[line - 2] ?? ""}${lines[line - 1] ?? ""}`);
        if (keys === null && sentByRust) return ts.forEachChild(node, (child) => visit(child, inFunction));
        if (keys === null) problem(`${relative(root, path)}:${line} : la clé de t(…) doit être écrite en toutes lettres`);
        else keys.forEach((key) => asked.push({ key, where: `${relative(root, path)}:${line}` }));
      }
      // Une propriété d'instance se lit à la construction, pas à l'import ; une propriété statique, si.
      const later = inFunction || ts.isFunctionLike(node) || (ts.isPropertyDeclaration(node) && !(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Static));
      ts.forEachChild(node, (child) => visit(child, later));
    };
    visit(source);
  }
  for (const path of listFiles(join(root, "crates"), ".rs", () => false)) {
    for (const match of readFileSync(path, "utf8").matchAll(/"([a-z][a-z0-9]*(?:-[a-z0-9]+)+)"/g)) strings.add(match[1]);
  }
  return { asked, strings };
}

function checkUses(catalog) {
  const reference = catalog[REFERENCE] ?? {};
  const { asked, strings } = readUses();
  for (const { key, where } of asked) if (!(key in reference)) problem(`${where} : la clé « ${key} » n'est pas dans le catalogue ${REFERENCE}`);
  for (const [key, { module, file }] of Object.entries(reference)) {
    if (!UNCHECKED_FOR_USE.has(module) && !strings.has(key)) problem(`${file} : la clé « ${key} » n'est utilisée nulle part`);
  }
}

/** La fin de la parenthèse ouverte en `open` dans `source` (les chaînes sont sautées) ; `-1` si elle ne se ferme pas. */
function closingParenthesis(source, open) {
  let depth = 0;
  for (let at = open; at < source.length; at += 1) {
    const char = source[at];
    if (char === '"') {
      at += 1;
      while (at < source.length && source[at] !== '"') at += source[at] === "\\" ? 2 : 1;
    } else if (char === "(") depth += 1;
    else if (char === ")" && (depth -= 1) === 0) return at;
  }
  return -1;
}

/** Les erreurs que Rust envoie (`ErrorText::new("clé").with("nom", …)`) : `{ key, where, params }`, `params` vide pour une clé écrite sans `.with`. */
function readErrorKeys() {
  const found = [];
  const skipped = (path) => /(^|\/)(tests?|testing)(\/|\.rs$)|_tests?\.rs$/.test(relative(root, path));
  for (const path of listFiles(join(root, "crates"), ".rs", () => false)) {
    if (skipped(path)) continue;
    const lines = readFileSync(path, "utf8").split("\n");
    const end = lines.findIndex((line) => /^\s*#\[cfg\(test\)\]/.test(line));
    const source = (end === -1 ? lines : lines.slice(0, end)).join("\n");
    for (const match of source.matchAll(/"(erreurs-[a-z0-9]+(?:-[a-z0-9]+)*)"/g)) {
      const line = source.slice(0, match.index).split("\n").length;
      const params = [];
      if (/(?:ErrorText|Self)::new\(\s*$/.test(source.slice(0, match.index))) {
        let at = match.index + match[0].length + 1;
        for (;;) {
          const call = /^\s*\.with\(\s*"([a-z0-9]+)"/.exec(source.slice(at));
          if (!call) break;
          params.push(call[1]);
          const open = at + call[0].indexOf("(");
          at = closingParenthesis(source, open) + 1;
        }
      }
      found.push({ key: match[1], where: `${relative(root, path)}:${line}`, params: params.sort() });
    }
  }
  return found;
}

function checkErrors(catalog) {
  const reference = catalog[REFERENCE] ?? {};
  for (const { key, where, params } of readErrorKeys()) {
    if (!(key in reference)) problem(`${where} : la clé « ${key} » n'est pas dans locales/${REFERENCE}/erreurs.ftl`);
    else if (reference[key].variables.join() !== params.join()) {
      problem(`${where} : « ${key} » envoie les paramètres [${params}] au lieu de [${reference[key].variables}] (locales/${REFERENCE}/erreurs.ftl)`);
    }
  }
}

/** Deux clés du catalogue de référence qui disent la même chose en moins de 3 mots : une seule clé, ou une exception qui dit pourquoi. */
function checkDuplicates() {
  const exceptions = readExceptions(root);
  const path = "scripts/doublons-textes-exceptions.json";
  const keysOf = (keys) => [...keys].sort().join(", ");
  for (const exception of exceptions) {
    if (!Array.isArray(exception.cles) || exception.cles.length < 2) problem(`${path} : une exception doit nommer au moins deux clés`);
    if (typeof exception.pourquoi !== "string" || exception.pourquoi.trim() === "") problem(`${path} : l'exception [${exception.cles}] doit dire pourquoi`);
  }
  const groups = findDuplicates(readLanguage(root, REFERENCE));
  const allowed = new Set(exceptions.map((exception) => keysOf(exception.cles ?? [])));
  const found = new Set(groups.map((group) => keysOf(group.messages.map((message) => message.key))));
  for (const group of groups) {
    const keys = keysOf(group.messages.map((message) => message.key));
    if (group.words < SHORT_TEXT_WORDS && !allowed.has(keys)) {
      problem(`locales/${REFERENCE} : « ${group.text} » est écrit dans ${keys} : une seule clé dans locales/${REFERENCE}/commun.ftl (commun-…), ou une exception justifiée dans ${path}`);
    }
  }
  for (const exception of exceptions) {
    if (!found.has(keysOf(exception.cles ?? []))) problem(`${path} : l'exception [${keysOf(exception.cles ?? [])}] ne correspond plus à un doublon : la retirer`);
  }
}

/** Les noms des outils MCP déclarés en Rust : `Self::Variante => "nom_de_l_outil"`. */
function readToolNames() {
  const path = join(root, TOOLS_FILE);
  if (!existsSync(path)) return [];
  const names = [...readFileSync(path, "utf8").matchAll(/Self::\w+ => "([a-z][a-z0-9_]*)"/g)].map((match) => match[1]);
  return [...new Set(names)];
}

/** Chaque outil a un résumé dans chaque langue, et chaque résumé a son outil. */
function checkTools(catalog) {
  const tools = readToolNames();
  if (tools.length === 0) return;
  const keys = new Map(tools.map((name) => [`${SUMMARY_PREFIX}${name.replaceAll("_", "-")}`, name]));
  for (const [language, messages] of Object.entries(catalog)) {
    for (const [key, name] of keys) {
      if (!(key in messages)) problem(`locales/${language}/outils-mcp.ftl : l'outil « ${name} » n'a pas de résumé (clé « ${key} »)`);
    }
    for (const [key, { file }] of Object.entries(messages)) {
      if (key.startsWith(SUMMARY_PREFIX) && !keys.has(key)) problem(`${file} : le résumé « ${key} » ne correspond à aucun outil MCP`);
    }
  }
}

function checkHardCoded() {
  const limitsPath = join(root, "scripts", "textes-en-dur.json");
  const limits = existsSync(limitsPath) ? JSON.parse(readFileSync(limitsPath, "utf8")) : {};
  const counts = {};
  for (const text of detectInterfaceTexts(root)) counts[moduleOf(text.file)] = (counts[moduleOf(text.file)] ?? 0) + 1;
  for (const module of new Set([...Object.keys(counts), ...Object.keys(limits)])) {
    const count = counts[module] ?? 0;
    const limit = limits[module] ?? 0;
    if (count > limit) problem(`textes en dur, module « ${module} » : ${count} au lieu de ${limit} au plus (ils vont dans locales/${REFERENCE}/${module}.ftl)`);
    else if (strict && count < limit) problem(`textes en dur, module « ${module} » : ${count}, le seuil de scripts/textes-en-dur.json est à ${limit} : le baisser à ${count}`);
  }
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}

const catalog = readCatalog();
compareLanguages(catalog);
checkUses(catalog);
checkErrors(catalog);
checkDuplicates();
checkTools(catalog);
const hardCoded = checkHardCoded();
if (problems.length > 0) {
  console.error(`✗ catalogue de textes : ${problems.length} problème(s)\n${problems.map((text) => `  - ${text}`).join("\n")}`);
  process.exit(1);
}
const languages = Object.keys(catalog);
console.log(`✓ catalogue de textes : ${languages.join(", ") || "aucune langue"}, ${Object.keys(catalog[REFERENCE] ?? {}).length} clés, ${hardCoded} textes en dur (seuil respecté)`);
