#!/usr/bin/env node
// Toute exception à un contrôle automatique porte son motif écrit (doc/developpement/code.md, « Exceptions aux règles ») :
// une exception sans motif n'est qu'un contournement silencieux. Ce contrôle ne refuse pas l'existence d'une exception,
// seulement l'absence de son motif. Il lit, hors `worktrees/`, `node_modules/`, `target/` et les dossiers générés :
//   - Rust : `#[allow]` et `#[expect]` sans `reason = "…"` (aussi dans `cfg_attr`, et `#![…]`), `#[ignore]` sans texte,
//     `#[coverage(off)]`, `#[mutants::skip]` et marques `LCOV_EXCL` sans `// motif : …` ; `allow-…` de clippy.toml, lint à
//     `allow` dans Cargo.toml ;
//   - TypeScript et JavaScript : `eslint-disable*`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `istanbul|c8|v8 ignore`,
//     `Stryker disable`, `prettier-ignore`, `@vite-ignore` sans motif à la suite (` -- pourquoi`) ou en `// motif : …` ;
//     `it.skip`, `test.skip`, `describe.skip`, `*.fixme`, `xit`… sans condition suivie de son motif ni `// motif : …` ;
//     `ignores` et règles coupées (`"off"`) d'ESLint, `coverage.exclude` de Vite et de Vitest ;
//   - réglages : `exclude_globs`, `exclude_re`, `skip_calls` de `.cargo/mutants.toml`, avis ignorés de `deny.toml`,
//     `# shellcheck disable=`, listes de fichiers exclus de la couverture, `.prettierignore` : `# motif : …` sur la ligne d'avant ;
//   - Stryker (JSON, sans commentaire possible) : chaque exclusion de `mutate` a sa ligne « fichier | entrée | motif » dans
//     `scripts/exceptions-de-configuration.txt`, et une ligne qui ne correspond plus à rien est refusée.
// Une marque citée dans une phrase, une chaîne ou un document n'est pas une exception : elle doit commencer son commentaire.
// Un motif est valable s'il a au moins deux mots et dix caractères (« nécessaire » ne dit rien).
// Se tait quand tout est conforme.
//   node scripts/controle-exceptions.mjs [--racine DIR] [--inventaire]
// --inventaire : compte, par famille, les exceptions avec et sans motif, sans jamais échouer.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { validMotif } from "./lib/exceptions-lecture.mjs";
import { FAMILIES, isStrykerConfig, sitesOf, strykerExclusions } from "./lib/exceptions-sites.mjs";

const args = process.argv.slice(2);
const rootIndex = args.indexOf("--racine");
const root = rootIndex === -1 ? new URL("..", import.meta.url).pathname : args[rootIndex + 1];
const inventory = args.includes("--inventaire");
const CONFIG_EXCEPTIONS = "scripts/exceptions-de-configuration.txt";
const FORM_CONFIG = `une ligne « fichier | entrée | motif » dans ${CONFIG_EXCEPTIONS}`;

/** Dossiers jamais lus : dépendances, générés, autres branches (chacune a sa barrière), essais de l'utilisateur. */
const SKIPPED_DIRS = new Set([".git", "node_modules", "target", "build", "bindings", "worktrees", "data_fake", "tmp", "_SECRET", "_DIST", ".history", ".trash"]);
const MAX_BYTES = 2_000_000;

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith("mutants.out")) yield* walk(join(dir, entry.name));
    } else if (entry.isFile() && statSync(join(dir, entry.name)).size <= MAX_BYTES) {
      yield join(dir, entry.name);
    }
  }
}

const found = []; // { file, family, line, ok, expected }
const problems = [];
const strykerEntries = []; // { file, entry }

for (const path of walk(root)) {
  const file = relative(root, path);
  const sites = sitesOf(file, readFileSync(path, "utf8"));
  for (const site of sites) found.push({ file, ...site });
  if (isStrykerConfig(file)) {
    for (const { entry, line } of strykerExclusions(readFileSync(path, "utf8"))) strykerEntries.push({ file, entry, line });
  }
}

// Exclusions de Stryker : le motif est dans le fichier des exceptions de configuration (fichier | entrée | motif).
const configPath = join(root, CONFIG_EXCEPTIONS);
const configLines = existsSync(configPath)
  ? readFileSync(configPath, "utf8").split("\n").map((raw, index) => ({ raw, number: index + 1 })).filter(({ raw }) => !/^\s*(?:#|$)/.test(raw))
  : [];
const declared = configLines.map(({ raw, number }) => {
  const [file = "", entry = "", ...motif] = raw.split("|").map((part) => part.trim());
  return { file, entry, motif: motif.join("|").trim(), number };
});
for (const { file, entry, line } of strykerEntries) {
  const match = declared.find((item) => item.file === file && item.entry === entry);
  found.push({ file, family: "mutation", line, ok: Boolean(match) && validMotif(match.motif), expected: FORM_CONFIG });
}
for (const item of declared) {
  const label = `${CONFIG_EXCEPTIONS}:${item.number}`;
  if (!validMotif(item.motif)) problems.push(`${label} : exception de configuration « ${item.entry} » : le motif manque ou ne dit rien (une phrase d'au moins deux mots)`);
  if (!strykerEntries.some((e) => e.file === item.file && e.entry === item.entry)) {
    problems.push(`${label} : exception périmée : ${item.file} n'exclut plus « ${item.entry} » (retirer la ligne)`);
  }
}

if (inventory) {
  for (const [family, label] of Object.entries(FAMILIES)) {
    const mine = found.filter((site) => site.family === family);
    const withMotif = mine.filter((site) => site.ok).length;
    const plural = mine.length === 1 ? "exception" : "exceptions";
    console.log(`${label} : ${mine.length} ${plural}, ${withMotif} avec motif, ${mine.length - withMotif} sans motif`);
  }
  process.exit(0);
}

for (const site of found.filter((item) => !item.ok)) {
  problems.push(`${site.file}:${site.line} : ${FAMILIES[site.family]} sans motif écrit ; forme attendue : ${site.expected}`);
}
if (problems.length > 0) {
  for (const problem of problems) console.error(`✗ ${problem}`);
  console.error(`✗ ${problems.length} exception(s) sans motif ou périmée(s) : une exception sans motif est un contournement silencieux (doc/developpement/code.md, « Exceptions aux règles »)`);
  process.exit(1);
}
