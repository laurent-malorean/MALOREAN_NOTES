// L'aperçu de l'affichage : un court extrait de note, écrit dans la police, la taille et la largeur choisies. Il lit
// les variables du thème que l'application pose déjà sur la racine (`--text-font`, `--text-size`, `--text-width`) :
// il suit donc les réglages sans rien recopier du thème.
import { t } from "../i18n";

/** Le texte avec ses mots entre `**` en gras, comme en Markdown : des nœuds de texte et des `<strong>`. */
export function emphasized(text: string): Node[] {
  return text.split("**").map((part, index) => {
    if (index % 2 === 0) return document.createTextNode(part);
    const strong = document.createElement("strong");
    strong.textContent = part;
    return strong;
  });
}

/** La partie « Aperçu » : son titre, puis l'extrait de note (un titre et une phrase avec un mot en gras). */
export function settingsPreview(): HTMLElement {
  const section = document.createElement("section");
  section.className = "settings-preview";
  const label = document.createElement("h4");
  label.id = "settings-preview-title";
  label.className = "settings-preview-label";
  label.textContent = t("reglages-apercu-titre");
  section.setAttribute("aria-labelledby", label.id);
  const title = document.createElement("p");
  title.className = "settings-preview-note-title";
  title.textContent = t("reglages-apercu-note-titre");
  const text = document.createElement("p");
  text.className = "settings-preview-note-text";
  text.append(...emphasized(t("reglages-apercu-note-texte")));
  section.append(label, title, text);
  return section;
}
