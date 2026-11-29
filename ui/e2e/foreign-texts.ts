// Les textes d'une autre langue du catalogue qu'un écran ne doit pas montrer (étapes 3 et 4 du multilingue) : pour une
// langue, les textes de toutes les autres langues du catalogue dont la valeur est autre. Même principe que `french-texts.ts`.
import { readdirSync, readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import {
  LOCALES,
  MIN_LENGTH,
  plainTexts,
  SKIPPED_FILES,
  screenTexts,
  wholeText,
} from "./french-texts";

/**
 * Ce que l'écran montre sans que ce soit un texte du catalogue : le nom du produit, et le nom de l'espace de travail du
 * faux Rust (un dossier de l'utilisateur, `Notes`), et l'étape `Cancel` d'un CRM, valeur du format de fichier (`doc/format/`)
 * qui ne se traduit jamais. « Notes » ou « Cancel » n'y sont pas des textes anglais.
 */
const USER_TEXTS = ["MALOREAN Notes", "Notes", "Cancel"];

/** Les langues dont un texte est étranger à l'écran d'une langue : toutes celles du catalogue, sauf elle-même. */
const catalogLanguages = (): string[] =>
  readdirSync(LOCALES).filter((name) => !name.startsWith("."));

const found = new Map<string, Map<string, string>>();

/**
 * Les mots des textes de la langue (sans les commentaires, qui sont en français) : un mot d'une autre langue qui est aussi
 * un mot de celle-ci (« alle » allemand, « alle » italien ; « Medium » anglais, « Medium » allemand) n'est pas une fuite.
 */
function wordsOf(language: string, files: readonly string[]): Set<string> {
  const words = new Set<string>();
  for (const file of files) {
    const content = readFileSync(new URL(`${language}/${file}`, LOCALES), "utf8");
    for (const line of content.split("\n")) {
      if (line.startsWith("#")) continue;
      for (const word of line.replace(/^[a-z][\w-]* =/, "").match(/\p{L}[\p{L}'’-]*/gu) ?? [])
        words.add(word);
    }
  }
  return words;
}

/**
 * Chaque texte (d'une ligne, sans paramètre, de 4 lettres au moins) d'une autre langue que `language`, dont la valeur
 * n'est pas celle de la même clé dans `language`, ni celle d'aucune clé de `language` (un mot qui s'écrit pareil dans
 * deux langues, « Status », n'est pas une fuite) ; avec sa langue et sa clé.
 */
export function foreignTexts(language: string): Map<string, string> {
  const cached = found.get(language);
  if (cached !== undefined) return cached;
  const texts = new Map<string, string>();
  const files = readdirSync(new URL("fr/", LOCALES)).filter((file) => !SKIPPED_FILES.has(file));
  const ownWords = wordsOf(language, files);
  // Un mot qui s'écrit pareil dans deux fichiers (« Note » : l'anglais en un lieu, l'italien en un autre) n'est pas une fuite.
  const ownValues = new Set(files.flatMap((file) => [...plainTexts(language, file).values()]));
  for (const file of files) {
    const own = plainTexts(language, file);
    for (const other of catalogLanguages().filter((code) => code !== language)) {
      for (const [key, text] of plainTexts(other, file)) {
        const spelledAlike = ownValues.has(text) || ownWords.has(text);
        if (text.length >= MIN_LENGTH && own.get(key) !== text && !spelledAlike) {
          if (!texts.has(text)) texts.set(text, `${other}:${key}`);
        }
      }
    }
  }
  found.set(language, texts);
  return texts;
}

/** Échoue si l'écran montre un texte d'une autre langue du catalogue ; `where` dit de quel écran il s'agit. */
export async function expectNoForeignText(
  page: Page,
  language: string,
  where: string,
): Promise<void> {
  const shown = USER_TEXTS.reduce((text, own) => text.replaceAll(own, ""), await screenTexts(page));
  const leaks = [...foreignTexts(language)]
    .filter(([text]) => wholeText(text).test(shown))
    .map(([text, key]) => `${key} = « ${text} »`);
  expect(leaks, `texte d'une autre langue à l'écran en ${language} : ${where}`).toEqual([]);
}
