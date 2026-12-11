// Le titre d'une note tel que Rust le lit (`Title::of`, `doc/format/note.md`, « Titre ») : l'écran en garde une
// copie pour nommer un cahier de recherche ou une carte mentale sans aller-retour ; le corpus partagé
// `ui/test-support/note-title.json` est joué des deux côtés (`crates/api/tests/ui_rules.rs`).
import { withoutFrontMatter } from "../editor/front-matter";

/** Une ligne qui ouvre ou ferme un bloc de code : ``` ou ~~~, espaces de tête permises. */
const CODE_FENCE = /^\s*(?:```|~~~)/;
/** Une ligne de titre de niveau 1 : `#` en colonne 1, puis une espace (jamais une tabulation). */
const TITLE_LINE = /^# (.*)$/;
const LINE_BREAK = /\r\n|\r|\n/;
const CLOSING_MARKS = /#+$/;
const BLANKS = /\s+/;

/** Le texte d'une ligne de titre : espaces autour et `#` de fin retirés, blancs ramenés à une espace ; vide sinon. */
function titleText(line: string): string {
  const raw = TITLE_LINE.exec(line)?.[1] ?? "";
  return raw.trim().replace(CLOSING_MARKS, "").split(BLANKS).filter(Boolean).join(" ");
}

/** Le premier titre `#` du contenu, hors en-tête et hors bloc de code ; `null` s'il n'en a pas. */
export function noteTitle(content: string): string | null {
  let inCode = false;
  for (const line of withoutFrontMatter(content).split(LINE_BREAK)) {
    if (CODE_FENCE.test(line)) inCode = !inCode;
    else if (!inCode && titleText(line)) return titleText(line);
  }
  return null;
}
