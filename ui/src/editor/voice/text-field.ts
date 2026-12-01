// Les champs de texte où la saisie vocale peut écrire (fiche 0140, spécification « saisie-vocale » § 6.2) : tout `<textarea>` et
// tout `<input>` de texte libre qui a le focus, reconnus à leur nature et non par une liste d'écrans. Un champ ajouté demain est
// donc dicté sans code de plus ; seuls les champs qui ne contiennent pas du texte libre s'écartent, de la façon décrite ici.

/** Un champ de texte : la zone de plusieurs lignes ou la ligne. */
export type TextField = HTMLTextAreaElement | HTMLInputElement;

/** Les types de ligne qui reçoivent du texte libre ; un mot de passe, un nombre, une case, un fichier n'en sont pas. */
const FREE_TEXT_TYPES: ReadonlySet<string> = new Set(["text", "search"]);

/** Les claviers de saisie qui disent qu'on tape un nombre ou un numéro, pas du texte libre. */
const NUMBER_KEYBOARDS: ReadonlySet<string> = new Set(["numeric", "decimal", "tel"]);

/**
 * Pose sur un champ pour que la saisie vocale ne l'écrive pas : une date, un chemin, un champ qui a sa propre dictée
 * (la zone de saisie d'un cahier de recherche). Les mots de passe, les nombres, les champs en lecture seule ou grisés
 * sont écartés sans rien poser.
 */
export const NO_DICTATION = "data-no-dictation";

/** Une ligne reçoit du texte libre : de type texte ou recherche, sans clavier de nombre. */
function freeTextLine(line: HTMLInputElement): boolean {
  return FREE_TEXT_TYPES.has(line.type) && !NUMBER_KEYBOARDS.has(line.inputMode);
}

/** Le champ de texte libre où écrire, si `element` en est un ; rien sinon (bouton, éditeur, mot de passe, nombre, lecture seule…). */
export function dictatableField(element: Element | null | undefined): TextField | null {
  const field =
    element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement ? element : null;
  if (field === null || field.readOnly || field.disabled || field.hasAttribute(NO_DICTATION))
    return null;
  return field instanceof HTMLInputElement && !freeTextLine(field) ? null : field;
}
