// Entrée de l'interface : l'apparence (clair ou sombre, thème chargé ici) et la langue se choisissent avant tout, puis l'assemblage (main.ts) se charge (fiche 0122). Le choix
// est lu dans la copie gardée par le stockage (Rust ne répond qu'après le chargement) ; changer de langue recharge la
// fenêtre, donc cette copie est toujours à jour.
import { setLanguage, supportedLanguages } from "./i18n";
import { saveLanguageChoice, startLanguage } from "./i18n/language-choice";
import { startAppearance } from "./screens/display";
import { connectTooltips } from "./components/base/tooltip";
import "./theme.css";

// L'essai de l'application réelle joue ses scénarios en français : le choix est fixé, quelle que soit la langue du Mac.
if (__ESSAI__) saveLanguageChoice(localStorage, "fr");
const language = startLanguage(localStorage, navigator.languages, supportedLanguages());
setLanguage(language);
document.documentElement.lang = language;
// Même copie locale que la langue : l'apparence gardée est posée avant le premier affichage (le sombre est le défaut).
startAppearance(
  document.documentElement,
  localStorage,
  matchMedia("(prefers-color-scheme: dark)").matches,
);
// Les bulles d'aide (fiche 0136) : une seule écoute pour tout contrôle qui porte un nom d'aide, présent ou à venir.
connectTooltips(document);
void import("./main");
