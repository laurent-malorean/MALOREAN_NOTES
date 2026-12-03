// Où sont les exceptions aux règles (scripts/controle-exceptions.mjs) : une fonction par sorte de fichier, qui rend les
// exceptions trouvées sous la forme { family, line, ok, expected } (ok : un motif valable est écrit ; expected : la forme
// à écrire, dite à l'échec).
import { closing, commentTable, hashTable, lineOf, motifNear, scan, splitArguments, validMotif } from "./exceptions-lecture.mjs";

export const FAMILIES = {
  rust: "Rust : lint levé",
  interface: "interface : lint ou compilateur désactivé",
  test: "test ignoré",
  coverage: "couverture exclue",
  mutation: "mutation exclue",
  other: "autre contrôle assoupli",
};

const FORM_RUST = '#[expect(lint, reason = "pourquoi, en une phrase")]';
const FORM_IGNORE = '#[ignore = "pourquoi, en une phrase"]';
const FORM_SLASH = "// motif : pourquoi, en une phrase (en fin de ligne ou sur la ligne d'avant)";
const FORM_HASH = "# motif : pourquoi, en une phrase (sur la ligne d'avant)";
const FORM_DIRECTIVE = "-- pourquoi, en une phrase, à la suite de la directive (ou // motif : … sur la ligne d'avant)";
const FORM_SKIP = 'test.skip(condition, "pourquoi") ou // motif : pourquoi, sur la ligne d\'avant';

/** Un motif valable écrit avec la directive elle-même, ou à côté. */
const directive = (family, line, inline, table, expected) => ({ family, line, ok: validMotif(inline) || motifNear(table, line), expected });

// ───────────────────────────── Rust ─────────────────────────────

/** Les éléments d'un attribut : `allow(…)`, `expect(…)`, `ignore = …`, `coverage(off)`, `mutants::skip`, y compris dans `cfg_attr`. */
function attributeItems(scanned, from, to) {
  const code = scanned.code.slice(from, to);
  const head = /^\s*([A-Za-z_][\w:]*)/.exec(code);
  if (!head) return [];
  const name = head[1];
  const afterName = from + head[0].length;
  if (name === "cfg_attr") {
    const open = scanned.code.indexOf("(", afterName);
    const close = closing(scanned, open);
    return splitArguments(scanned, open + 1, close).slice(1).flatMap((part) => attributeItems(scanned, part.from, part.to));
  }
  return [{ name, rest: scanned.plain.slice(afterName, to), restCode: scanned.code.slice(afterName, to) }];
}

function rustSites(text) {
  const scanned = scan(text, "rust");
  const table = commentTable(scanned);
  const sites = [];
  const pattern = /#!?\s*\[/g;
  for (let found = pattern.exec(scanned.code); found; found = pattern.exec(scanned.code)) {
    const open = found.index + found[0].length - 1;
    const close = closing(scanned, open);
    if (close === -1) continue;
    const line = lineOf(text, found.index);
    for (const item of attributeItems(scanned, open + 1, close)) {
      if (item.name === "allow" || item.name === "expect") {
        const reason = /\breason\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(item.rest);
        sites.push({ family: "rust", line, ok: validMotif(reason?.[1]), expected: FORM_RUST });
      } else if (item.name === "ignore") {
        const reason = /^\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(item.rest);
        sites.push({ family: "test", line, ok: validMotif(reason?.[1]), expected: FORM_IGNORE });
      } else if (item.name === "coverage" && /\boff\b/.test(item.restCode)) {
        sites.push({ family: "coverage", line, ok: motifNear(table, line), expected: FORM_SLASH });
      } else if (item.name === "mutants::skip") {
        sites.push({ family: "mutation", line, ok: motifNear(table, line), expected: FORM_SLASH });
      }
    }
  }
  const marks = /^\s*(?:cov-excl|LCOV_EXCL|GCOVR_EXCL|grcov:\s*ignore)/;
  for (const found of scanned.comments) {
    if (marks.test(found.body)) sites.push({ family: "coverage", line: found.line, ok: motifNear(table, found.line), expected: FORM_SLASH });
  }
  return sites;
}

// ───────────────────────── TypeScript et JavaScript ─────────────────────────

const after = (body, marker) => body.slice(marker.length).replace(/^[\s:\-–]+/, "");
const dashDashMotif = (body) => /\s--\s+(\S.*)$/.exec(body)?.[1];

/** Une directive écrite dans un commentaire : { family, inline } si le commentaire en commence une, sinon null. */
function commentDirective(rawBody) {
  const body = rawBody.replace(/^[\s*/]+/, "").trim();
  let found;
  if ((found = /^eslint-disable(?:-next-line|-line)?(?=\s|$)/.exec(body))) return { family: "interface", inline: dashDashMotif(body), expected: FORM_DIRECTIVE };
  if ((found = /^@ts-(?:ignore|expect-error|nocheck)\b/.exec(body))) return { family: "interface", inline: after(body, found[0]), expected: FORM_DIRECTIVE };
  if ((found = /^biome-ignore\s+\S+\s*:\s*(\S.*)$/.exec(body))) return { family: "interface", inline: found[1], expected: FORM_DIRECTIVE };
  if (/^biome-ignore\b/.test(body)) return { family: "interface", inline: null, expected: FORM_DIRECTIVE };
  if (/^(?:istanbul|c8|v8) ignore\b/.test(body)) return { family: "coverage", inline: dashDashMotif(body), expected: FORM_DIRECTIVE };
  if (/^Stryker\s+disable\b/.test(body)) return { family: "mutation", inline: /:\s*(\S.*)$/.exec(body)?.[1], expected: "// Stryker disable next-line all: pourquoi, en une phrase" };
  if (/^(?:prettier-ignore|@vite-ignore)\b/.test(body)) return { family: "other", inline: dashDashMotif(body), expected: FORM_DIRECTIVE };
  return null;
}

const SKIPPED = /(?<![.\w$])(?:(?:test|it|describe|suite|specify)(?:\.(?:describe|serial|parallel))?\.(skip|fixme|skipIf)|x(?:it|describe|test))\s*\(/g;
const QUOTED = /^\s*(["'`])([\s\S]*)\1\s*$/;

function skippedTests(scanned, table) {
  const sites = [];
  for (let found = SKIPPED.exec(scanned.code); found; found = SKIPPED.exec(scanned.code)) {
    const open = found.index + found[0].length - 1;
    const close = closing(scanned, open);
    const args = close === -1 ? [] : splitArguments(scanned, open + 1, close).map((part) => scanned.plain.slice(part.from, part.to));
    const line = lineOf(scanned.text, found.index);
    const conditionThenMotif = found[1] === "skip" && args.length >= 2 && !QUOTED.test(args[0]) && validMotif(QUOTED.exec(args[1])?.[2]);
    sites.push({ family: "test", line, ok: conditionThenMotif || motifNear(table, line), expected: FORM_SKIP });
  }
  return sites;
}

const basename = (file) => file.slice(file.lastIndexOf("/") + 1);

function configSites(scanned, table, file) {
  const sites = [];
  const name = basename(file);
  if (/^(?:vite|vitest)(?:\..+)?\.config\.[mc]?[jt]s$/.test(name)) {
    const coverage = /\bcoverage\s*:\s*\{/.exec(scanned.code);
    if (coverage) {
      const open = coverage.index + coverage[0].length - 1;
      const close = closing(scanned, open);
      const inside = scanned.code.slice(open, close);
      for (const found of inside.matchAll(/\bexclude\s*:/g)) {
        const line = lineOf(scanned.text, open + found.index);
        sites.push({ family: "coverage", line, ok: motifNear(table, line), expected: FORM_SLASH });
      }
    }
  }
  if (/^eslint\.config\.[mc]?[jt]s$/.test(name)) {
    for (const found of scanned.code.matchAll(/\bignores\s*:/g)) {
      const line = lineOf(scanned.text, found.index);
      sites.push({ family: "interface", line, ok: motifNear(table, line), expected: FORM_SLASH });
    }
    for (const found of scanned.plain.matchAll(/[:[]\s*["']off["']/g)) {
      if (scanned.code[found.index] !== found[0][0]) continue;
      const line = lineOf(scanned.text, found.index);
      sites.push({ family: "interface", line, ok: motifNear(table, line), expected: FORM_SLASH });
    }
  }
  return sites;
}

function scriptSites(text, file) {
  const scanned = scan(text, "js");
  const table = commentTable(scanned);
  const sites = [];
  for (const found of scanned.comments) {
    const direct = commentDirective(found.body);
    if (direct) sites.push(directive(direct.family, found.line, direct.inline, table, direct.expected));
  }
  return [...sites, ...skippedTests(scanned, table), ...configSites(scanned, table, file)];
}

// ───────────────────────── Réglages commentés par `#` ─────────────────────────

const lineSite = (family, index, table) => ({ family, line: index + 1, ok: motifNear(table, index + 1), expected: FORM_HASH });

function tomlSites(text, file) {
  const table = hashTable(text);
  const sites = [];
  let section = "";
  text.split("\n").forEach((raw, index) => {
    const header = /^\s*\[+([^\]]+)\]+\s*$/.exec(raw);
    if (header) { section = header[1].trim(); return; }
    const key = /^\s*([\w:-]+)\s*=\s*(.*)$/.exec(raw);
    if (!key || /^\s*#/.test(raw)) return;
    const [, name, value] = key;
    const name0 = basename(file);
    if (name0 === "mutants.toml" && /^(?:exclude_globs|exclude_re|skip_calls)$/.test(name) && !/^\[\s*\]/.test(value)) sites.push(lineSite("mutation", index, table));
    if (name0 === "deny.toml" && ((section === "advisories" && name === "ignore") || (section === "licenses" && name === "exceptions") || (section === "bans" && /^skip(-tree)?$/.test(name))) && !/^\[\s*\]/.test(value)) sites.push(lineSite("other", index, table));
    if (name0 === "clippy.toml" && /^allow-/.test(name) && /^true\b/.test(value)) sites.push(lineSite("rust", index, table));
    if (name0 === "Cargo.toml" && /^(?:workspace\.)?lints(?:\.|$)/.test(section) && /["']allow["']/.test(value)) sites.push(lineSite("rust", index, table));
  });
  return sites;
}

function shellSites(text) {
  const table = hashTable(text);
  const sites = [];
  text.split("\n").forEach((raw, index) => {
    if (/^\s*#\s*shellcheck\s+disable=/.test(raw)) sites.push(lineSite("other", index, table));
    if (/^\s*(?:readonly\s+|export\s+)?[A-Z_]*(?:IGNORED|EXCLUDED)[A-Z_]*=/.test(raw)) sites.push(lineSite("coverage", index, table));
  });
  return sites;
}

function ignoreFileSites(text) {
  const table = hashTable(text);
  const sites = [];
  text.split("\n").forEach((raw, index) => { if (raw.trim() !== "" && !/^\s*#/.test(raw)) sites.push(lineSite("other", index, table)); });
  return sites;
}

// ───────────────────────── Stryker (JSON : pas de commentaire) ─────────────────────────

/** Les exclusions (`!motif`) de `mutate` : { entry, line }. */
export function strykerExclusions(text) {
  let mutate = [];
  try { mutate = JSON.parse(text).mutate ?? []; } catch { return []; }
  return mutate.filter((entry) => typeof entry === "string" && entry.startsWith("!"))
    .map((entry) => ({ entry, line: lineOf(text, text.indexOf(JSON.stringify(entry))) }));
}

export function isStrykerConfig(file) { return /^stryker\.conf(?:ig)?\.json$/.test(basename(file)); }

// ───────────────────────── Aiguillage ─────────────────────────

/** Les exceptions du fichier `file` (chemin relatif à la racine) de contenu `text`, ou [] si ce n'est pas un fichier lu. */
export function sitesOf(file, text) {
  const name = basename(file);
  if (name.endsWith(".rs")) return rustSites(text);
  if (/\.(?:[mc]?[jt]s|tsx)$/.test(name)) return scriptSites(text, file);
  if (name.endsWith(".toml")) return tomlSites(text, file);
  if (name.endsWith(".sh")) return shellSites(text);
  if (name === ".prettierignore") return ignoreFileSites(text);
  return [];
}
