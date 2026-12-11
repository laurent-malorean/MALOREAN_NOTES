// Des éléments de l'Inbox faits à la main pour les tests de l'écran : un élément de chaque sorte, une semaine, une Inbox.
// Nous sommes le jeudi 10 décembre 2026 (semaine 50), comme sur la maquette validée.
import type { InboxItemItem, InboxViewItem, InboxWeekItem } from "../src/bridge";

/** Le « maintenant » des tests : jeudi 10 décembre 2026, 10:00, heure locale. */
export const NOW = new Date(2026, 11, 10, 10, 0);

const empty = {
  ...{ text: null, preview: [], address: null, title: null, summary: null, site: null },
  ...{ image: null, file: null, fileName: null },
};

export const textItem = (over: Partial<InboxItemItem> = {}): InboxItemItem => ({
  ...empty,
  ...{ path: "inbox/2026-12-10-0815.md", kind: "text", added: "2026-12-10T08:15" },
  text: "# Idée : trier par couleur\n\nPouvoir trier la liste.\n- garder l'ordre",
  preview: ["# Idée : trier par couleur", "Pouvoir trier la liste.", "- garder l'ordre"],
  ...over,
});

export const webItem = (over: Partial<InboxItemItem> = {}): InboxItemItem => ({
  ...empty,
  ...{ path: "inbox/2026-12-10-0942.md", kind: "webAddress", added: "2026-12-10T09:42" },
  ...{ address: "https://www.inkandswitch.com/local-first/", title: "Local-first software" },
  ...{ summary: "Cloud apps like Google Docs are popular.", site: "inkandswitch.com" },
  image: "inbox/2026-12-10-0942.assets/apercu.png",
  ...over,
});

export const imageItem = (over: Partial<InboxItemItem> = {}): InboxItemItem => ({
  ...empty,
  ...{ path: "inbox/2026-12-08-1830.md", kind: "image", added: "2026-12-08T18:30" },
  ...{ file: "inbox/2026-12-08-1830.assets/capture.png", fileName: "capture.png" },
  ...over,
});

export const pdfItem = (over: Partial<InboxItemItem> = {}): InboxItemItem => ({
  ...empty,
  ...{ path: "inbox/2026-12-04-1210.md", kind: "pdf", added: "2026-12-04T12:10" },
  ...{ file: "inbox/2026-12-04-1210.assets/facture.pdf", fileName: "facture.pdf" },
  ...over,
});

/** Le lundi et le dimanche des semaines des tests, comme Rust les donne. */
const DAYS: Readonly<Record<string, readonly [string, string]>> = {
  "2026-50": ["2026-12-07", "2026-12-13"],
  "2026-49": ["2026-11-30", "2026-12-06"],
  "2026-1": ["2025-12-29", "2026-01-04"],
  "2025-52": ["2025-12-22", "2025-12-28"],
};

/** Une semaine des tests ; la semaine 50 de 2026 est la semaine en cours, comme Rust le dit le 10 décembre 2026. */
export const week = (year: number, number: number, items: InboxItemItem[]): InboxWeekItem => {
  const [monday, sunday] = DAYS[`${year}-${number}`] ?? ["", ""];
  return { year, number, monday, sunday, current: year === 2026 && number === 50, items };
};

/** Une Inbox de cinq éléments : trois cette semaine, un la semaine 49, un en décembre 2025. */
export const inboxOf = (over: Partial<InboxViewItem> = {}): InboxViewItem => ({
  count: 5,
  weeks: [
    week(2026, 50, [webItem(), textItem(), imageItem()]),
    week(2026, 49, [pdfItem()]),
    week(2025, 52, [
      textItem({
        ...{ path: "inbox/2025-12-22-1003.md", added: "2025-12-22T10:03" },
        preview: ["Liste de lectures 2026", "1. Crafting Interpreters"],
      }),
    ]),
  ],
  unreadable: [],
  ...over,
});
