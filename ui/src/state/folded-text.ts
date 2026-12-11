// Le texte sans majuscules ni accents, pour comparer ou chercher : la seule copie de l'écran de la
// règle de Rust (`domain::folded_text`), gardée par les mêmes cas joués des deux côtés
// (`ui/test-support/folded-text.json`).

/**
 * Le texte sans majuscules ni accents : chaque caractère en minuscules (un à un, comme Rust : un
 * sigma final reste « σ »), décomposé, ses marques ôtées ; les espaces et la ponctuation restent.
 */
export const folded = (text: string): string =>
  Array.from(text, (char) => char.toLowerCase())
    .join("")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
