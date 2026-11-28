#!/usr/bin/env node
// Inventaire des textes vus de l'utilisateur (doc/decisions/0110, spécification doc/specs/multilingue.md) : liste et
// compte, par module, les textes écrits en dur dans l'interface (ui/src) et dans le Rust (erreurs, messages, textes
// écrits dans les fichiers de l'utilisateur, noms de pays). Il fixe la liste des fichiers de `locales/fr/`.
//   node scripts/inventaire-textes.mjs [--racine DIR] [--detail] [--json]
// Sans option : les chiffres. `--detail` : chaque texte avec son fichier et sa ligne. `--json` : tout, lisible par un programme.
import { catalogFiles, moduleOf } from "./lib/modules-de-textes.mjs";
import { detectInterfaceTexts } from "./lib/textes-interface.mjs";
import { countCountries, countErrorAttributes, detectRustTexts } from "./lib/textes-rust.mjs";

const arguments_ = process.argv.slice(2);
const flag = (name) => arguments_.includes(name);
const rootIndex = arguments_.indexOf("--racine");
const root = rootIndex === -1 ? new URL("..", import.meta.url).pathname : arguments_[rootIndex + 1];

/** Regroupe `items` par la clé que donne `keyOf`, comptée. */
export function countBy(items, keyOf) {
  const counts = new Map();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return counts;
}

/** Le bilan chiffré de l'inventaire. */
export function inventory(rootDirectory) {
  const interfaceTexts = detectInterfaceTexts(rootDirectory).map((text) => ({ ...text, module: moduleOf(text.file) }));
  const rustTexts = detectRustTexts(rootDirectory);
  const modules = {};
  for (const text of interfaceTexts) {
    const entry = (modules[text.module] ??= { texts: 0, files: new Set() });
    entry.texts += 1;
    entry.files.add(text.file);
  }
  return {
    interface: {
      texts: interfaceTexts.length,
      files: new Set(interfaceTexts.map((text) => text.file)).size,
      modules: Object.fromEntries(Object.entries(modules).sort().map(([name, { texts, files }]) => [name, { texts, files: files.size }])),
    },
    rust: {
      errorAttributes: countErrorAttributes(rootDirectory),
      byNature: Object.fromEntries([...countBy(rustTexts, (text) => text.nature)].sort()),
      byCrateAndNature: Object.fromEntries([...countBy(rustTexts, (text) => `${text.crate}/${text.nature}`)].sort()),
      userFileTexts: rustTexts.filter((text) => text.nature === "fichier").map(({ file, line, text }) => ({ file, line, text })),
      countries: countCountries(rootDirectory),
    },
    catalogFiles: catalogFiles(),
    interfaceTexts,
    rustTexts,
  };
}

function report(result) {
  const lines = [`Interface (ui/src) : ${result.interface.texts} textes dans ${result.interface.files} fichiers`];
  for (const [name, { texts, files }] of Object.entries(result.interface.modules)) lines.push(`  ${name} : ${texts} textes (${files} fichiers)`);
  lines.push("", `Rust (crates/) : ${result.rust.errorAttributes} attributs #[error] de production`);
  for (const [nature, count] of Object.entries(result.rust.byNature)) lines.push(`  ${nature} : ${count} textes`);
  lines.push("  par crate :");
  for (const [key, count] of Object.entries(result.rust.byCrateAndNature)) lines.push(`    ${key} : ${count}`);
  lines.push("", `Textes écrits dans les fichiers de l'utilisateur : ${result.rust.userFileTexts.length} (${result.rust.userFileTexts.map(({ file, line, text }) => `${file}:${line} « ${text} »`).join(" ; ")})`);
  lines.push(`Noms de pays écrits en français dans le domaine : ${result.rust.countries}`);
  lines.push("", `Fichiers de locales/fr/ : ${result.catalogFiles.map((name) => `${name}.ftl`).join(", ")}`);
  return lines.join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = inventory(root);
  if (flag("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(report(result));
    if (flag("--detail")) {
      console.log("\nDétail de l'interface :");
      for (const text of result.interfaceTexts) console.log(`${text.module}\t${text.file}:${text.line}\t${text.text.replace(/\n/g, "\\n")}`);
      console.log("\nDétail du Rust :");
      for (const text of result.rustTexts) console.log(`${text.nature}\t${text.file}:${text.line}\t${text.text}`);
    }
    const unclassified = result.interface.modules["a-classer"];
    if (unclassified) {
      console.error(`\n✗ ${unclassified.texts} textes dans des fichiers sans module (scripts/lib/modules-de-textes.mjs)`);
      process.exit(1);
    }
  }
}
