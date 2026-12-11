// Ce qui suit un changement des colonnes : l'éditeur machine à écrire, la disposition retenue, les notes
// récentes, le menu, les flèches du parcours, les colonnes Claude Code et Codex, la saisie vocale, l'écran de l'IN/OUT
// et celui de l'Inbox (et son compteur).
import type { Columns } from "../state/columns";

export interface ColumnFollowers {
  readonly writing: { showTypewriter(): void };
  readonly layoutMemory: { save(columns: Columns): void };
  readonly recent: { visited(columns: Columns): void };
  readonly menu: { follow(columns: Columns): void };
  readonly columnBars: { follow(columns: Columns): void };
  readonly claude: { follow(): void };
  readonly codex: { follow(): void };
  readonly voice: { follow(columns: Columns): void };
  readonly inOut: { follow(columns: Columns): void };
  readonly inbox: { follow(columns: Columns): void };
}

/** Les colonnes ont changé : chacun prend l'état `now`. */
export function followColumns(now: Columns, followers: ColumnFollowers): void {
  followers.writing.showTypewriter();
  followers.layoutMemory.save(now);
  followers.recent.visited(now);
  followers.menu.follow(now);
  followers.columnBars.follow(now);
  followers.claude.follow();
  followers.codex.follow();
  followers.voice.follow(now);
  followers.inOut.follow(now);
  followers.inbox.follow(now);
}
