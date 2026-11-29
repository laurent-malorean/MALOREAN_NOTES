#!/usr/bin/env node
// Repère les textes identiques répétés dans plusieurs clés du catalogue (doc/decisions/0110, spécification
// doc/specs/multilingue.md § 8) : candidats à la mise en commun dans `locales/<langue>/commun.ftl`.
// Les fichiers que lit un autre programme (`erreurs`, `fichiers`, `outils-mcp`) ne sont pas comparés.
//   node scripts/doublons-textes.mjs [--racine DIR] [--langue fr] [--courts]
// `--courts` : seulement les textes de moins de 3 mots (ceux que le contrôle de la CI refuse).
import { SHORT_TEXT_WORDS, findDuplicates, readLanguage } from "./lib/doublons-textes.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const root = option("--racine", new URL("..", import.meta.url).pathname);
const language = option("--langue", "fr");

const groups = findDuplicates(readLanguage(root, language)).filter((group) => !args.includes("--courts") || group.words < SHORT_TEXT_WORDS);
if (groups.length === 0) console.log(`aucun doublon dans locales/${language}`);
for (const { text, words, messages } of groups) {
  const keys = messages.map((message) => message.key).sort();
  console.log(`${messages.length}× « ${text} » (${words} mot${words > 1 ? "s" : ""}) : ${keys.join(", ")}`);
}
