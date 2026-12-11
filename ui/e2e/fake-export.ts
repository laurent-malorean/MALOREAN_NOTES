// Export simulé pour les parcours : la fenêtre d'enregistrement rend un fichier choisi d'avance,
// chaque fichier exporté est gardé en mémoire, chaque impression et chaque copie aussi. Les vraies règles sont testées côté Rust.

type Handler = (args: Record<string, string>) => unknown;

/** La partie de la doublure qui exporte. */
export interface FakeExports {
  notes: Record<string, { content: string }>;
  /** Le fichier que rendra la prochaine fenêtre d'enregistrement ; `null` : l'utilisateur annule ;
   * absent : le nom proposé, dans le dossier où elle s'ouvre. */
  nextExport?: string | null;
  /** Chaque fenêtre d'enregistrement ouverte : le nom proposé et le dossier demandé. */
  saveDialogs: { name: string; folder: string | null }[];
  /** Les emplacements choisis dans la fenêtre d'enregistrement et pas encore utilisés : comme Rust,
   * un export n'écrit qu'à l'un d'eux, une fois. */
  chosenExports: string[];
  /** Les fichiers exportés, par emplacement : le texte d'un Markdown, le HTML imprimé d'un PDF. */
  exported: Record<string, string>;
  /** Les images PNG exportées, par emplacement : leurs octets. */
  exportedImages: Record<string, Uint8Array>;
  /** Chaque fenêtre d'impression ouverte : le HTML de la feuille d'impression à ce moment. */
  printed: string[];
  /** Chaque copie mise en forme posée dans le presse-papiers : ses deux formats. */
  copied: { html: string; text: string }[];
  /** Chaque texte Markdown posé seul dans le presse-papiers, en texte brut. */
  copiedMarkdown: string[];
  /** Ce qu'une autre application a posé dans le presse-papiers après la dernière copie ; absent sinon. */
  clipboard?: string;
}

const sheet = () => document.querySelector(".print-sheet")?.innerHTML ?? "";
const DOCUMENTS = "/Users/moi/Documents";
const WORKSPACE = "/Users/moi/Notes";
const EXTENSIONS: Record<string, string> = { pdf: "pdf", markdown: "md", png: "png" };

/** Comme Rust : refuse l'emplacement que l'utilisateur n'a pas choisi, et consomme celui qu'il a choisi. */
export function takeChosen(exports: Pick<FakeExports, "chosenExports">, destination: string) {
  const at = exports.chosenExports.indexOf(destination);
  if (at < 0) {
    throw {
      message: `l'emplacement « ${destination} » n'a pas été choisi dans la fenêtre d'enregistrement : rien n'est écrit`,
    };
  }
  exports.chosenExports.splice(at, 1);
}

export function fakeExport(exports: FakeExports): Record<string, Handler> {
  return {
    choose_export_file: ({ title = "", format = "", folder, near }) => {
      const name = `${title}.${EXTENSIONS[format] ?? ""}`;
      // Comme Rust : la note donnée (`near`) prime, son dossier est celui de l'espace de travail.
      const start = near
        ? `${WORKSPACE}${near.includes("/") ? `/${near.slice(0, near.lastIndexOf("/"))}` : ""}`
        : (folder ?? null);
      exports.saveDialogs.push({ name, folder: start });
      const path =
        exports.nextExport === undefined ? `${start ?? DOCUMENTS}/${name}` : exports.nextExport;
      if (path === null) return null;
      exports.chosenExports.push(path);
      return { path, folder: path.slice(0, path.lastIndexOf("/")) };
    },
    export_markdown: ({ path = "", destination = "" }) => {
      takeChosen(exports, destination);
      exports.exported[destination] = exports.notes[path]?.content ?? "";
      return null;
    },
    export_pdf: ({ destination = "" }) => {
      takeChosen(exports, destination);
      exports.exported[destination] = sheet();
      return null;
    },
    print_page: () => {
      exports.printed.push(sheet());
      return null;
    },
    copy_rich_text: ({ html = "", text = "" }) => {
      exports.copied.push({ html, text });
      return null;
    },
    copy_plain_text: ({ text = "" }) => {
      exports.copiedMarkdown.push(text);
      delete exports.clipboard;
      return null;
    },
    // Le presse-papiers du Mac : la dernière copie de l'application, sauf si un parcours y pose autre chose.
    clipboard_plain_text: () => exports.clipboard ?? exports.copiedMarkdown.at(-1) ?? null,
  };
}
