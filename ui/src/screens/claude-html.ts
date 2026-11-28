// Un texte du catalogue écrit dans un gabarit HTML (contenu ou attribut entre guillemets) : ses caractères
// spéciaux ne doivent jamais être lus comme du HTML, quelle que soit la langue.

/** Le texte, prêt à être écrit dans un gabarit HTML. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
