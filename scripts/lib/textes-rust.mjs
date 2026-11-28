// Détecte les textes français écrits dans le code Rust de production (crates/), pour l'inventaire du catalogue de
// textes (doc/decisions/0110). Lecture ligne à ligne, sans analyseur Rust : un fichier est lu jusqu'à son premier
// `#[cfg(test)]` ; les commentaires sont ignorés ; un texte est une chaîne avec une lettre accentuée, un guillemet
// français, ou au moins deux mots dont un mot français courant. Chaque texte reçoit une nature :
//   erreur     : le message d'un `#[error("…")]` (journaux et tests Rust, doit rester technique) ;
//   journal    : un message de `tracing::…` (journal de l'application, jamais traduit) ;
//   garde-fou  : un message de `unreachable!`, `expect`, `panic!`, `assert`, ou une raison de lint (jamais vu) ;
//   fichier    : un texte écrit dans les fichiers de l'utilisateur (nom « Sans titre ») ; les noms de pays se comptent à part ;
//   pour-ia    : un texte lu par une IA (description d'un outil MCP, refus d'un outil, consigne donnée à un modèle) ;
//   message    : tout autre texte, rendu à l'interface (erreurs de cas d'usage, refus, textes d'état).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/** Le tableau des noms de pays : compté à part (`countCountries`), pas texte par texte. */
const COUNTRY_NAMES = /^crates\/domain\/src\/agenda_12\/country_names\.rs$/;
/** Le code lu par les IA : le catalogue et les refus des outils MCP, les consignes des modèles. */
const FOR_AI = /^crates\/(api\/src\/session\/app_tools\/|domain\/src\/(app_tools|canvas_edit|canvas_edit_input|mind_map_editing|replacing|writing)\b)/;
const UNTITLED = /^(sans[- ]titre)(\.md)?$/i;
const STRING = /"((?:[^"\\]|\\.)*)"/g;
const FRENCH_WORD = /\b(le|la|les|un|une|des|du|de|est|pas|ne|n'|l'|d'|ce|cette|sans|pour|dans|sur|avec|vers|ou|et|en)\b/i;
const ACCENTED = /[À-ÖØ-öø-ÿŒœ«»…’]/u;

function isTestFile(path) {
  return /(^|\/)(tests?|testing)(\/|\.rs$)|_tests\.rs$/.test(path);
}

function listRustFiles(root) {
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".rs") && !isTestFile(relative(root, path))) found.push(path);
    }
  };
  walk(join(root, "crates"));
  return found.sort();
}

function isFrenchText(value) {
  if (ACCENTED.test(value)) return true;
  return value.trim().split(/\s+/).length >= 2 && FRENCH_WORD.test(value) && /^\p{Lu}|^\p{Ll}/u.test(value);
}

/** La nature d'un texte, d'après sa ligne et les lignes qui la précèdent dans la même instruction (au plus trois). */
export function natureOf(file, lines, index, text = "") {
  if (UNTITLED.test(text)) return "fichier";
  let near = lines[index] ?? "";
  for (let back = 1; back <= 3 && index - back >= 0; back += 1) {
    const previous = lines[index - back] ?? "";
    if (/[;{}]\s*$/.test(previous)) break;
    near = `${previous} ${near}`;
  }
  if (/#\[error\(/.test(near)) return "erreur";
  if (/tracing::|warn\(|\bwarning\b|cargo:/.test(near)) return "journal";
  if (/unreachable!|\.expect\(|panic!|assert|reason\s*=|debug_assert/.test(near)) return "garde-fou";
  if (FOR_AI.test(file)) return "pour-ia";
  return "message";
}

/** Les textes français du code Rust de production : `{ file, line, text, nature, crate }`, `file` relatif à `root`. */
export function detectRustTexts(root) {
  const texts = [];
  for (const path of listRustFiles(root)) {
    const file = relative(root, path);
    if (COUNTRY_NAMES.test(file)) continue;
    const lines = readFileSync(path, "utf8").split("\n");
    const end = lines.findIndex((line) => /^\s*#\[cfg\(test\)\]/.test(line));
    const production = end === -1 ? lines : lines.slice(0, end);
    production.forEach((line, index) => {
      if (/^\s*\/\//.test(line)) return;
      for (const match of line.matchAll(STRING)) {
        const text = match[1] ?? "";
        if (!isFrenchText(text) && !UNTITLED.test(text)) continue;
        texts.push({ file, line: index + 1, text, nature: natureOf(file, production, index, text), crate: file.split("/")[1] ?? "" });
      }
    });
  }
  return texts;
}

/** Le nombre de pays du domaine, dont le nom est écrit en français (une ligne `("AD", "Andorre"),` chacun). */
export function countCountries(root) {
  const source = readFileSync(join(root, "crates/domain/src/agenda_12/country_names.rs"), "utf8");
  return [...source.matchAll(/^\s*\("[A-Z]{2}",\s*"[^"]+"\),/gm)].length;
}

/** Le nombre d'attributs `#[error("…")]` du code de production (tous, qu'ils soient en français ou non). */
export function countErrorAttributes(root) {
  let total = 0;
  for (const path of listRustFiles(root)) {
    const lines = readFileSync(path, "utf8").split("\n");
    const end = lines.findIndex((line) => /^\s*#\[cfg\(test\)\]/.test(line));
    total += (end === -1 ? lines : lines.slice(0, end)).filter((line) => /^\s*#\[error\(/.test(line)).length;
  }
  return total;
}
