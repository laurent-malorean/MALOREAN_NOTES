#!/usr/bin/env node
// Dérive du projet (doc/developpement/derive.md, fiche 0168) : une mesure reproductible du dépôt, et un avertissement
// quand un indicateur monte de plus de 15 % par rapport à la référence versionnée. Jamais un refus : en mode
// `--avertir` le code de sortie est toujours 0. Ne lit que le dépôt (aucun fichier hors dépôt), hors `worktrees/`,
// `node_modules/`, `target/`, dossiers générés. Appelé par scripts/mesure-derive.sh.
//   --racine DIR         dépôt à mesurer (défaut : celui du script)
//   (rien)               affiche la mesure
//   --json               affiche la mesure en JSON (déterministe : mêmes fichiers, mêmes octets)
//   --ecrire-reference   écrit la mesure dans doc/developpement/derive-reference.json (seul moyen de la changer)
//   --avertir            compare à la référence : une ligne par indicateur en hausse de plus de 15 %
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const ROOT_DEFAULT = new URL("../..", import.meta.url).pathname;
const REFERENCE = "doc/developpement/derive-reference.json";
const VERSION = 1;
/** Une hausse est signalée au-delà de ce pourcentage (strictement) de la référence. */
const THRESHOLD_PERCENT = 15;
const BIGGEST_COUNT = 10;
const SKIPPED_DIRS = new Set([".git", "node_modules", "target", "build", "bindings", "generated", "worktrees", "data_fake", "tmp", "_SECRET", "_DIST", ".history", ".trash"]);
const COMMANDS_FILE = "crates/api/src/commands.rs";
const TOOLS_FILE = "crates/domain/src/app_tools.rs";

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith("mutants.out")) yield* walk(join(dir, entry.name));
    } else if (entry.isFile() && /\.(rs|ts|css)$/.test(entry.name)) {
      yield join(dir, entry.name);
    }
  }
}

function linesOf(text) {
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Les scénarios de l'essai de l'application réelle (fiche 0054) : du test, côté Rust comme côté interface. */
const ESSAI_RUST = /^crates\/app\/src\/essai[^/]*\.rs$/;
const ESSAI_INTERFACE = "ui/src/essai/";

function isRustTestFile(path, segments) {
  const name = segments[segments.length - 1];
  return ESSAI_RUST.test(path) || segments.includes("tests") || segments.includes("testing") || name === "tests.rs" || name.endsWith("_tests.rs");
}

function isInterfaceTestFile(path, segments) {
  return path.startsWith(ESSAI_INTERFACE) || segments.includes("e2e") || segments.includes("test-support") || segments[segments.length - 1].endsWith(".test.ts");
}

/** Lignes d'un module de tests écrit dans le fichier (`#[cfg(test)]` puis `mod x {` jusqu'au `}` en colonne 0). */
function inlineTestLines(lines) {
  let count = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() !== "#[cfg(test)]") continue;
    let open = i + 1;
    while (open < lines.length && /^\s*#!?\[/.test(lines[open])) open += 1;
    if (!/^(pub(\([a-z]+\))? )?mod \w+ \{\s*$/.test(lines[open] ?? "")) continue;
    let close = open + 1;
    while (close < lines.length && lines[close].trimEnd() !== "}") close += 1;
    const last = Math.min(close, lines.length - 1);
    count += last - i + 1;
    i = last;
  }
  return count;
}

/** Production et test d'un fichier : par son chemin, et pour le Rust par ses modules de tests écrits dedans. */
function split(path, lines) {
  const segments = path.split("/");
  if (path.endsWith(".rs")) {
    if (isRustTestFile(path, segments)) return { production: 0, test: lines.length };
    const test = inlineTestLines(lines);
    return { production: lines.length - test, test };
  }
  return isInterfaceTestFile(path, segments) ? { production: 0, test: lines.length } : { production: lines.length, test: 0 };
}

function median(sorted) {
  if (sorted.length === 0) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Les entrées de `generate_handler![ … ]` : une commande chacune, commentaires exclus. */
function countCommands(root) {
  const file = join(root, COMMANDS_FILE);
  if (!existsSync(file)) return 0;
  const text = readFileSync(file, "utf8");
  const start = text.indexOf("generate_handler![");
  if (start === -1) return 0;
  const body = text.slice(start + "generate_handler![".length);
  const inner = body.slice(0, body.indexOf("]")).replace(/\/\/.*$/gm, "");
  return inner.split(",").filter((entry) => entry.trim() !== "").length;
}

/** Les variantes de `pub enum AppTool` : un outil MCP chacune. */
function countTools(root) {
  const file = join(root, TOOLS_FILE);
  if (!existsSync(file)) return 0;
  let inEnum = false;
  let count = 0;
  for (const line of linesOf(readFileSync(file, "utf8"))) {
    if (line.startsWith("pub enum AppTool {")) inEnum = true;
    else if (inEnum && line.startsWith("}")) break;
    else if (inEnum && /^ {4}[A-Z][A-Za-z0-9]*,?$/.test(line)) count += 1;
  }
  return count;
}

/** Le total de `scripts/controle-exceptions.mjs --inventaire` : sa logique reste chez lui. */
function countExceptions(root) {
  const control = new URL("../controle-exceptions.mjs", import.meta.url).pathname;
  const output = execFileSync("node", [control, "--inventaire", "--racine", root], { encoding: "utf8" });
  let total = 0;
  for (const match of output.matchAll(/: (\d+) exceptions?, /g)) total += Number(match[1]);
  return total;
}

export function measure(root) {
  const crates = {};
  const interfaceTotals = { production: 0, test: 0, css: 0 };
  const files = [];
  for (const full of walk(root)) {
    const path = relative(root, full).split("\\").join("/");
    const lines = linesOf(readFileSync(full, "utf8"));
    if (path.endsWith(".css")) {
      // Le CSS n'est ni du code ni du test : compté à part, hors du nombre et de la longueur des fichiers.
      if (path.startsWith("ui/")) interfaceTotals.css += lines.length;
      continue;
    }
    files.push({ fichier: path, lignes: lines.length });
    const parts = split(path, lines);
    const [top, name] = path.split("/");
    const target = top === "crates" && path.split("/").length > 2 ? (crates[name] ??= { production: 0, test: 0 }) : top === "ui" ? interfaceTotals : null;
    if (target) {
      target.production += parts.production;
      target.test += parts.test;
    }
  }
  files.sort((a, b) => b.lignes - a.lignes || (a.fichier < b.fichier ? -1 : 1));
  const sortedCrates = Object.fromEntries(Object.keys(crates).sort().map((name) => [name, crates[name]]));
  return {
    version: VERSION,
    crates: sortedCrates,
    interface: interfaceTotals,
    fichiers: {
      nombre: files.length,
      mediane: median(files.map((file) => file.lignes).sort((a, b) => a - b)),
      plus_gros: files.slice(0, BIGGEST_COUNT),
    },
    mcp_outils: countTools(root),
    commandes: countCommands(root),
    exceptions: countExceptions(root),
  };
}

function describe(measured) {
  const out = ["Dérive du projet : mesure", "", "Lignes de production / de test :"];
  for (const [name, totals] of Object.entries(measured.crates)) out.push(`- crate ${name} : ${totals.production} / ${totals.test}`);
  out.push(`- interface : ${measured.interface.production} / ${measured.interface.test}`);
  out.push(`- CSS de l'interface : ${measured.interface.css}`, "");
  out.push(`Fichiers (Rust et TypeScript) : ${measured.fichiers.nombre}, longueur médiane ${measured.fichiers.mediane} lignes`);
  out.push(`Les ${BIGGEST_COUNT} plus gros :`);
  for (const file of measured.fichiers.plus_gros) out.push(`- ${file.lignes} lignes : ${file.fichier}`);
  out.push("", `Outils MCP : ${measured.mcp_outils}`, `Commandes de l'interface : ${measured.commandes}`, `Exceptions aux règles : ${measured.exceptions}`);
  return out.join("\n");
}

const isCount = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isTotals = (value) => isObject(value) && isCount(value.production) && isCount(value.test);

function readableReference(reference) {
  return isObject(reference) && reference.version === VERSION && isObject(reference.crates) && Object.values(reference.crates).every(isTotals)
    && isTotals(reference.interface)
    && (reference.interface.css === undefined || isCount(reference.interface.css)) && isObject(reference.fichiers) && isCount(reference.fichiers.nombre) && isCount(reference.fichiers.mediane)
    && Array.isArray(reference.fichiers.plus_gros) && reference.fichiers.plus_gros.length > 0 && isCount(reference.fichiers.plus_gros[0].lignes)
    && isCount(reference.mcp_outils) && isCount(reference.commandes) && isCount(reference.exceptions);
}

/** Les indicateurs comparés : un libellé, la valeur de la référence et la valeur mesurée, et un complément de phrase. */
function indicators(reference, now) {
  const list = [];
  const crateNames = Object.keys(now.crates);
  for (const name of crateNames) {
    const before = reference.crates[name] ?? { production: 0, test: 0 };
    list.push([`les lignes de production de la crate ${name}`, before.production, now.crates[name].production, "", ""]);
    list.push([`les lignes de test de la crate ${name}`, before.test, now.crates[name].test, "", ""]);
  }
  list.push(["les lignes de production de l'interface", reference.interface.production, now.interface.production, "", ""]);
  list.push(["les lignes de test de l'interface", reference.interface.test, now.interface.test, "", ""]);
  // Une référence d'avant le compte du CSS n'a rien à comparer : aucune ligne plutôt qu'une hausse depuis 0.
  if (reference.interface.css !== undefined) list.push(["les lignes de CSS de l'interface", reference.interface.css, now.interface.css, "", ""]);
  list.push(["le nombre de fichiers", reference.fichiers.nombre, now.fichiers.nombre, "", ""]);
  list.push(["la longueur médiane des fichiers", reference.fichiers.mediane, now.fichiers.mediane, " lignes", ""]);
  const biggest = now.fichiers.plus_gros[0];
  list.push(["le plus gros fichier de l'application", reference.fichiers.plus_gros[0].lignes, biggest ? biggest.lignes : 0, " lignes", biggest ? ` (${biggest.fichier})` : ""]);
  list.push(["le nombre d'outils MCP", reference.mcp_outils, now.mcp_outils, "", ""]);
  list.push(["le nombre de commandes de l'interface", reference.commandes, now.commandes, "", ""]);
  list.push(["le nombre d'exceptions aux règles", reference.exceptions, now.exceptions, "", ""]);
  return list;
}

/** Une ligne par indicateur en hausse de plus de 15 % ; une référence de 0 signale toute hausse. */
export function warnings(reference, now) {
  const lines = [];
  for (const [label, before, after, unit, tail] of indicators(reference, now)) {
    if (after * 100 <= before * (100 + THRESHOLD_PERCENT)) continue;
    const percent = before > 0 ? ` (+${Math.round((after / before - 1) * 100)} %)` : "";
    const verb = label.startsWith("les ") ? "passent" : "passe";
    lines.push(`Dérive du projet : ${label} ${verb} de ${before} à ${after}${unit}${percent}${tail}`);
  }
  return lines;
}

function warn(root, now) {
  const path = join(root, REFERENCE);
  if (!existsSync(path)) return [`Dérive du projet : référence absente (${REFERENCE}) : scripts/mesure-derive.sh --ecrire-reference la crée`];
  let reference;
  try {
    reference = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return [`Dérive du projet : référence illisible (${REFERENCE}) : ce n'est pas du JSON ; scripts/mesure-derive.sh --ecrire-reference la refait`];
  }
  if (!readableReference(reference)) {
    return [`Dérive du projet : référence illisible (${REFERENCE}) : format inattendu ; scripts/mesure-derive.sh --ecrire-reference la refait`];
  }
  const lines = warnings(reference, now);
  return lines.length > 0 ? lines : [`Dérive du projet : aucune hausse de plus de ${THRESHOLD_PERCENT} % par rapport à la référence`];
}

function run(args) {
  const rootIndex = args.indexOf("--racine");
  const root = rootIndex === -1 ? ROOT_DEFAULT : args[rootIndex + 1];
  const known = new Set(["--racine", root, "--json", "--ecrire-reference", "--avertir"]);
  const unknown = args.find((arg) => !known.has(arg));
  if (unknown !== undefined) {
    console.error(`option inconnue : ${unknown} (--racine DIR, --json, --ecrire-reference, --avertir)`);
    return 2;
  }
  if (args.includes("--avertir")) {
    try {
      console.log(warn(root, measure(root)).join("\n"));
    } catch (error) {
      console.log(`Dérive du projet : mesure impossible (${error.message.split("\n")[0]})`);
    }
    return 0;
  }
  const measured = measure(root);
  if (args.includes("--ecrire-reference")) {
    mkdirSync(dirname(join(root, REFERENCE)), { recursive: true });
    writeFileSync(join(root, REFERENCE), `${JSON.stringify(measured, null, 2)}\n`);
    console.log(`Référence écrite : ${REFERENCE}`);
  } else {
    console.log(args.includes("--json") ? JSON.stringify(measured, null, 2) : describe(measured));
  }
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = run(process.argv.slice(2));
