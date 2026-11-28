// Un titre est unique dans son dossier (fiche 0115), simulé pour les parcours : un contenu qui arrive
// dans un dossier où un autre porte déjà son titre reçoit un numéro (`Plan 2`). Doublure simple ; la
// vraie règle (domain::unique_title) est testée côté Rust.

type Notes = Record<string, { content: string }>;

const folderOf = (path: string) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));
const inFolder = (folder: string, name: string) => (folder ? `${folder}/${name}` : name);
const stemOf = (path: string) => path.replace(/^.*\//, "").replace(/\.(md|canvas)$/, "");
const extensionOf = (path: string) => (path.endsWith(".canvas") ? ".canvas" : ".md");
const headingOf = (content: string) => /^# (.+)$/m.exec(content)?.[1]?.trim() ?? null;

/** Comparer sans majuscules, accents ni ponctuation : le nom de fichier du titre. */
export const titleKey = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "sans-titre";

/** Le titre affiché : le titre `#`, le nom d'un canvas, « Sans titre » (et son numéro) pour une note neuve, ou le nom du fichier. */
export function shownTitle(path: string, content: string): string {
  const stem = stemOf(path);
  if (path.endsWith(".canvas")) return stem;
  const heading = headingOf(content);
  if (heading !== null) return heading;
  const untitled = /^sans-titre(?:-(\d+))?$/.exec(stem);
  if (untitled === null) return stem;
  return untitled[1] === undefined ? "Sans titre" : `Sans titre ${untitled[1]}`;
}

/** Les titres pris dans `folder` : celui de chaque contenu et le nom de chaque fichier (sauf `except`). */
function takenIn(notes: Notes, folder: string, except?: string): Set<string> {
  const taken = new Set<string>();
  for (const [path, note] of Object.entries(notes)) {
    if (folderOf(path) !== folder || path === except) continue;
    taken.add(titleKey(shownTitle(path, note.content)));
    taken.add(titleKey(stemOf(path)));
  }
  return taken;
}

/** Le titre, ou le premier `Titre 2`, `Titre 3`… libre dans `folder`. */
export function numberedTitle(
  notes: Notes,
  folder: string,
  title: string,
  except?: string,
): string {
  const taken = takenIn(notes, folder, except);
  let candidate = title;
  for (let n = 2; taken.has(titleKey(candidate)); n++) candidate = `${title} ${n}`;
  return candidate;
}

/** Le chemin et le texte d'un contenu qui arrive dans `into`, son titre numéroté s'il est pris. */
export function arrival(notes: Notes, path: string, content: string, into: string) {
  const title = shownTitle(path, content);
  const numbered = numberedTitle(notes, into, title);
  if (numbered === title) {
    // Titre libre : seul le nom du fichier, s'il est pris, reçoit un suffixe.
    const stem = stemOf(path);
    let free = inFolder(into, `${stem}${extensionOf(path)}`);
    for (let n = 2; free in notes; n++) free = inFolder(into, `${stem}-${n}${extensionOf(path)}`);
    return { path: free, content };
  }
  const name = `${titleKey(numbered)}${extensionOf(path)}`;
  const text =
    headingOf(content) === null || path.endsWith(".canvas")
      ? content
      : content.replace(/^# .+$/m, `# ${numbered}`);
  return { path: inFolder(into, name), content: text };
}
