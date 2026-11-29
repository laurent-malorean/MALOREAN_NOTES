// Le nom d'un pays dans la langue de l'interface (spécification multilingue § 4.2, fiche 0120). Rust donne, avec chaque pays,
// son nom français de la norme ISO 3166-1 (le domaine s'en sert pour chercher un événement par son pays) : en français,
// l'interface montre ce nom tel quel, car `Intl` en écrirait 18 autrement (« Birmanie » devient « Myanmar (Birmanie) ») et
// autrement d'un moteur web à l'autre. Dans une autre langue, `Intl.DisplayNames` écrit le nom d'après le code du pays.
import { currentLanguage, REFERENCE_LANGUAGE } from "./index";
import { compareText } from "./dates";

/** Un pays tel que Rust le donne : son code ISO 3166-1 et son nom français. */
export interface NamedCountry {
  readonly code: string;
  readonly name: string;
}

const displayNames = new Map<string, Intl.DisplayNames>();

/** Le nom du pays dans la langue de l'interface ; le nom français si la langue n'en sait pas. */
export function countryName(country: NamedCountry): string {
  const language = currentLanguage();
  if (language === REFERENCE_LANGUAGE) return country.name;
  let names = displayNames.get(language);
  if (names === undefined) {
    names = new Intl.DisplayNames(language, { type: "region", fallback: "none" });
    displayNames.set(language, names);
  }
  return names.of(country.code) ?? country.name;
}

/**
 * Les pays rangés par nom dans la langue de l'interface. En français, la liste est celle de Rust (déjà rangée par nom,
 * sans compter les accents) ; ailleurs, les noms d'`Intl` se rangent dans l'ordre alphabétique de la langue.
 */
export function sortedCountries<T extends NamedCountry>(countries: readonly T[]): T[] {
  if (currentLanguage() === REFERENCE_LANGUAGE) return [...countries];
  return [...countries].sort((a, b) => compareText(countryName(a), countryName(b)));
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * La recherche par les mots lit le nom français du pays d'un événement (`Allemagne`, fiche 0120) : une recherche écrite
 * avec le nom du pays dans la langue de l'interface (« Germany ») est réécrite avec son nom français avant de partir. Le
 * nom le plus long passe d'abord (« Niger » ne défait pas « Nigeria »). En français, rien ne change.
 */
export function searchedWithFrenchCountries(
  query: string,
  countries: readonly NamedCountry[],
): string {
  if (currentLanguage() === REFERENCE_LANGUAGE) return query;
  const named = countries
    .map((country) => ({ shown: countryName(country), french: country.name }))
    .filter(({ shown, french }) => shown !== french)
    .sort((a, b) => b.shown.length - a.shown.length);
  let rewritten = query;
  for (const { shown, french } of named) {
    const whole = new RegExp(`(?<![\\p{L}\\p{N}])${escaped(shown)}(?![\\p{L}\\p{N}])`, "giu");
    rewritten = rewritten.replace(whole, () => french);
  }
  return rewritten;
}
