#!/usr/bin/env node
// Contrôles du catalogue de textes (doc/decisions/0110, spécification doc/specs/multilingue.md § 8), joués par
// scripts/ci.sh. La CI refuse :
//   - un fichier du catalogue illisible (ligne que Fluent ne comprend pas), une clé mal formée ou qui n'a pas le nom de
//     son fichier pour préfixe (`saisie-vocale-titre` dans `saisie-vocale.ftl`), une clé en double dans une langue ;
//   - une clé présente dans une langue et absente d'une autre (le français est la référence), ou en plus ;
//   - un texte à paramètres dont les paramètres ne sont pas les mêmes dans toutes les langues ;
//   - une clé utilisée dans le code (`t("clé")`) et absente du catalogue, ou un appel `t(…)` dont la clé n'est pas écrite en
//     toutes lettres ; une clé du catalogue que rien n'utilise (`outils-mcp.ftl` : contrôlé à part, avec les outils MCP) ;
//   - un texte de `fichiers.ftl` (lu par Rust, fiche 0119) qui n'est pas du texte brut sur une ligne ;
//   - un texte en dur de plus dans l'interface : un module ne peut avoir plus de textes que `scripts/textes-en-dur.json` ;
//     avec `--serre` (fin de fonction), il ne peut pas en avoir moins non plus : le seuil se baisse dans le même commit.
//   node scripts/controle-textes.mjs [--racine DIR] [--serre]
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { moduleOf } from "./lib/modules-de-textes.mjs";
import { detectInterfaceTexts } from "./lib/textes-interface.mjs";

const require = createRequire(import.meta.url);
const { FluentResource } = require("../ui/node_modules/@fluent/bundle");
const ts = require("../ui/node_modules/typescript");

const REFERENCE = "fr";
const KEY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Fichiers que Rust lit lui-même (doc/decisions/0119) : un texte brut sur une ligne, sans paramètre ni attribut. */
const READ_BY_RUST = new Set(["fichiers"]);
/** Fichiers dont les clés sont lues ailleurs que par `t("…")` : leurs outils ont leur propre contrôle (étape 2). */
const UNCHECKED_FOR_USE = new Set(["outils-mcp"]);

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
  for (const language of readdirSync(base).sort()) {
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
    const visit = (node) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) strings.add(node.text);
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t" && production) {
        const keys = keysOfCall(node.arguments[0]);
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        if (keys === null) problem(`${relative(root, path)}:${line} : la clé de t(…) doit être écrite en toutes lettres`);
        else keys.forEach((key) => asked.push({ key, where: `${relative(root, path)}:${line}` }));
      }
      ts.forEachChild(node, visit);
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
const hardCoded = checkHardCoded();
if (problems.length > 0) {
  console.error(`✗ catalogue de textes : ${problems.length} problème(s)\n${problems.map((text) => `  - ${text}`).join("\n")}`);
  process.exit(1);
}
const languages = Object.keys(catalog);
console.log(`✓ catalogue de textes : ${languages.join(", ") || "aucune langue"}, ${Object.keys(catalog[REFERENCE] ?? {}).length} clés, ${hardCoded} textes en dur (seuil respecté)`);
