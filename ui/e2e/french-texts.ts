// Les textes français du catalogue (`locales/fr/`) qui n'ont pas la même valeur en anglais : un écran en anglais qui en
// montre un est mal traduit (fiche 0122). Lus sur le disque, les mêmes que ceux de l'application.
import { readFileSync, readdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

export const LOCALES = new URL("../../locales/", import.meta.url);
/** Sous ce nombre de lettres un texte français peut se trouver dans un mot anglais sans être du français. */
export const MIN_LENGTH = 4;
/** Les noms par défaut (« Sans titre ») sont écrits par Rust, que le faux ne rejoue pas : hors de la recherche. */
export const SKIPPED_FILES = new Set(["fichiers.ftl"]);

/** Les textes d'un fichier du catalogue qui tiennent sur une ligne et sans paramètre : clé, puis texte. */
export function plainTexts(language: string, file: string): Map<string, string> {
  const texts = new Map<string, string>();
  const content = readFileSync(new URL(`${language}/${file}`, LOCALES), "utf8");
  for (const line of content.split("\n")) {
    const match = /^([a-z][\w-]*) = (.+)$/.exec(line);
    if (match?.[1] && match[2] && !match[2].includes("{")) texts.set(match[1], match[2]);
  }
  return texts;
}

/** Chaque texte français dont la valeur anglaise est autre, avec sa clé. */
export function frenchOnlyTexts(): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of readdirSync(new URL("fr/", LOCALES))) {
    if (SKIPPED_FILES.has(file)) continue;
    const english = plainTexts("en", file);
    for (const [key, text] of plainTexts("fr", file)) {
      if (text.length >= MIN_LENGTH && english.get(key) !== text) found.set(text, key);
    }
  }
  return found;
}

/** Le texte, tel quel et entier : « Clos » ne se trouve pas dans « Closed ». */
export function wholeText(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "u");
}

/** Ce que l'écran dit à l'utilisateur : son texte visible, et les noms que lisent les lecteurs d'écran et les info-bulles. */
export async function screenTexts(page: Page): Promise<string> {
  return page.evaluate(() => {
    const names = [
      ...document.querySelectorAll("[title], [aria-label], [placeholder], [alt]"),
    ].flatMap((element) =>
      ["title", "aria-label", "placeholder", "alt"].map((name) => element.getAttribute(name) ?? ""),
    );
    return [document.body.innerText, ...names].join("\n");
  });
}

/** Échoue si l'écran montre un texte français du catalogue ; `where` dit de quel écran il s'agit. */
export async function expectNoFrench(page: Page, where: string): Promise<void> {
  const shown = await screenTexts(page);
  const leaks = [...frenchOnlyTexts()]
    .filter(([text]) => wholeText(text).test(shown))
    .map(([text, key]) => `${key} = « ${text} »`);
  expect(leaks, `texte français à l'écran en anglais : ${where}`).toEqual([]);
}
