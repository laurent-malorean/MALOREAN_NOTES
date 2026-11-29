// Les textes d'une autre langue du catalogue qu'un écran ne doit pas montrer (étape 3 du multilingue) : pour le portugais
// du Brésil, les textes français et anglais dont la valeur est autre. Même principe que `french-texts.ts`, pour toute langue.
import { readdirSync } from "node:fs";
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

/** Les langues dont un texte est étranger à l'écran d'une langue : le français et l'anglais, sauf elle-même. */
const OTHERS = ["fr", "en"];

/**
 * Chaque texte (d'une ligne, sans paramètre, de 4 lettres au moins) d'une autre langue que `language`, dont la valeur
 * n'est pas celle de la même clé dans `language`, ni celle d'aucune clé de `language` (un mot qui s'écrit pareil dans
 * deux langues, « Status », n'est pas une fuite) ; avec sa langue et sa clé.
 */
export function foreignTexts(language: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of readdirSync(new URL("fr/", LOCALES))) {
    if (SKIPPED_FILES.has(file)) continue;
    const own = plainTexts(language, file);
    const ownValues = new Set(own.values());
    for (const other of OTHERS.filter((code) => code !== language)) {
      for (const [key, text] of plainTexts(other, file)) {
        if (text.length >= MIN_LENGTH && own.get(key) !== text && !ownValues.has(text)) {
          found.set(text, `${other}:${key}`);
        }
      }
    }
  }
  return found;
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
