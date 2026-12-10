// Les petites règles de texte du faux Rust des parcours (titre, nom de fichier, empreinte, étiquettes, ordre de
// l'arbre, texte replié) : sans état, partagées par `fake-backend.ts`.

export const titleOf = (content: string) => /^# (.+)$/m.exec(content)?.[1]?.trim() ?? null;
export const slug = (title: string | null) =>
  (title ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "sans-titre";

/** Empreinte d'un contenu : l'interface la renvoie telle quelle, sa forme ne compte pas. */
export const fingerprintOf = (content: string) =>
  [...content].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16);

/** Les étiquettes d'un en-tête, seulement sous la forme `tags: [a, b]` (Rust lit toutes les formes). */
export const tagsOf = (content: string) =>
  (/^---\n(?:.*\n)*?tags: \[(.*)\]\n(?:.*\n)*?---\n/.exec(content)?.[1] ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");

export const treeOrder = (a: string, b: string) =>
  a
    .toLowerCase()
    .split("/")
    .join("\u0000")
    .localeCompare(b.toLowerCase().split("/").join("\u0000"));

/** Sans majuscule ni accent, comme la vraie recherche. */
export const folded = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
