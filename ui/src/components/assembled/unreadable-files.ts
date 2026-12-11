// Encadré des fichiers illisibles (fiche 0164, `doc/developpement/design-system.md` § 4.2) : ce que Rust a laissé de
// côté parce qu'il ne se lit pas (un élément de l'Inbox, un IN ou un OUT, un événement d'un agenda 12). Un titre qui
// dit leur nombre, puis un lien par fichier, avec sa raison ; un clic l'ouvre comme une note, pour le corriger. Il est
// lu par les lecteurs d'écran comme une remarque (`note`). Le seul encadré des fichiers illisibles de l'interface.
import { textButton } from "../base/button";
import { h } from "../base/element";
import "./unreadable-files.css";

/** Un fichier illisible : son chemin, et la ligne qui le dit dans la langue de l'interface (chemin et raison). */
export interface UnreadableFile {
  readonly path: string;
  readonly text: string;
}

export interface UnreadableFilesOptions {
  /** Le titre, avec leur nombre : « 2 fichiers illisibles ». */
  readonly title: string;
  readonly files: readonly UnreadableFile[];
  /** Ouvre le fichier `path` comme une note. */
  readonly open: (path: string) => void;
  /** La classe de l'écran, pour placer l'encadré. */
  readonly className?: string;
}

/** L'encadré ; rien quand aucun fichier n'est illisible. */
export function unreadableFiles(options: UnreadableFilesOptions): HTMLElement | null {
  if (options.files.length === 0) return null;
  const box = h("div", ["unreadable-files", options.className].filter(Boolean).join(" "));
  box.setAttribute("role", "note");
  const list = h("ul", "unreadable-files-list");
  for (const file of options.files) {
    const open = textButton(file.text, { look: "link", className: "unreadable-files-file" });
    open.addEventListener("click", () => options.open(file.path));
    const line = h("li", "");
    line.append(open);
    list.append(line);
  }
  box.append(h("p", "unreadable-files-title", options.title), list);
  return box;
}
