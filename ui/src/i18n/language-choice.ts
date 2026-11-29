// Le choix de la langue de l'interface (fiche 0122) : « Automatique » ou un code du catalogue (`fr`, `en`). Le choix
// vrai est gardé par Rust (`preferences.json`, pour toute l'application) ; l'interface en garde une copie dans le
// stockage du navigateur, lue avant tout le reste au démarrage (la langue doit être choisie avant que les écrans se
// construisent, et Rust ne répond qu'après). Changer de langue recharge la fenêtre, donc la copie suffit à la lecture.
import type { PreferenceStorage } from "../state/focus-preference";

/** Le choix « suivre le Mac » : c'est aussi ce que garde Rust quand il n'y a pas de choix (`null`). */
export const AUTOMATIC = "auto";

/** La langue de l'interface quand aucune des langues préférées du Mac n'est connue de l'application. */
export const FALLBACK_LANGUAGE = "en";

const KEY = "malorean.language";

const primary = (tag: string) => tag.split("-")[0]?.toLowerCase() ?? "";

/** La première des langues préférées que le catalogue parle (le code exact, puis la même langue de base), sinon l'anglais. */
export function automaticLanguage(
  preferred: readonly string[],
  supported: readonly string[],
): string {
  for (const tag of preferred) {
    const found =
      supported.find((code) => code.toLowerCase() === tag.toLowerCase()) ??
      supported.find((code) => primary(code) === primary(tag));
    if (found !== undefined) return found;
  }
  return FALLBACK_LANGUAGE;
}

/** La langue qu'un choix donne : celle choisie si le catalogue la parle, sinon la langue automatique. */
export function languageOfChoice(
  choice: string,
  preferred: readonly string[],
  supported: readonly string[],
): string {
  return supported.includes(choice) ? choice : automaticLanguage(preferred, supported);
}

/** La langue au démarrage : celle du choix gardé dans le stockage, d'après les langues préférées du Mac. */
export function startLanguage(
  storage: PreferenceStorage,
  preferred: readonly string[],
  supported: readonly string[],
): string {
  return languageOfChoice(loadLanguageChoice(storage), preferred, supported);
}

/** Le choix gardé dans le stockage ; automatique s'il n'y en a pas ou si le stockage est refusé. */
export function loadLanguageChoice(storage: PreferenceStorage): string {
  try {
    return storage.getItem(KEY) ?? AUTOMATIC;
  } catch {
    return AUTOMATIC;
  }
}

/** Garde le choix ; sans effet si le stockage est refusé (Rust le garde, la copie est refaite au lancement suivant). */
export function saveLanguageChoice(storage: PreferenceStorage, choice: string): void {
  try {
    storage.setItem(KEY, choice);
  } catch {
    // Copie de confort : la perdre n'empêche rien.
  }
}

/** Le choix tel que Rust le garde (`null` : automatique) et tel que l'interface le garde (`"auto"`). */
export const choiceOfKept = (kept: string | null): string => kept ?? AUTOMATIC;
export const keptOfChoice = (choice: string): string | null =>
  choice === AUTOMATIC ? null : choice;
