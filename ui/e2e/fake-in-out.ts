// L'IN/OUT simulé pour les parcours (`doc/specs/in-out.md`) : ses réglages et ses IN et OUT, gardés d'un rechargement à
// l'autre comme les fichiers et les préférences de Rust, et ses chiffres calculés à la lecture. Le mois courant est
// novembre 2026 (horloge figée des parcours). Version simplifiée des règles du domaine Rust, testées côté Rust.
interface Weights {
  small: number;
  medium: number;
  large: number;
}
interface Settings {
  active: boolean;
  weights: Weights;
}
interface Draft {
  title: string;
  kind: "in" | "out";
  size: keyof Weights;
  month: number;
  year: number;
  link: string | null;
  text: string;
}
interface Entry extends Draft {
  path: string;
}

const SETTINGS_KEY = "fake.in-out-settings";
const ENTRIES_KEY = "fake.in-out-entries";
const CURRENT = { year: 2026, month: 11 };
const SIZES = ["small", "medium", "large"] as const;

const stored = <T>(key: string, fallback: T): T => {
  const text = sessionStorage.getItem(key);
  return text === null ? fallback : (JSON.parse(text) as T);
};
const settings = () =>
  stored<Settings>(SETTINGS_KEY, { active: false, weights: { small: 1, medium: 3, large: 10 } });
const entries = () => stored<Entry[]>(ENTRIES_KEY, []);
const keep = (all: Entry[]) => sessionStorage.setItem(ENTRIES_KEY, JSON.stringify(all));

function tally(chosen: Entry[], weights: Weights) {
  const points = (kind: string) =>
    chosen.filter((e) => e.kind === kind).reduce((sum, e) => sum + weights[e.size], 0);
  const counts = (kind: string) =>
    SIZES.map((size) => chosen.filter((e) => e.kind === kind && e.size === size).length);
  const [pointsIn, pointsOut] = [points("in"), points("out")];
  const total = pointsIn + pointsOut;
  const percentIn = total === 0 ? null : Math.round((pointsIn * 100) / total);
  return {
    ...{ pointsIn, pointsOut, countIn: counts("in"), countOut: counts("out"), percentIn },
    percentOut: percentIn === null ? null : 100 - percentIn,
  };
}

function monthsOf(period: { kind: string; year?: number; months?: number } | null) {
  if (period?.kind === "rolling") {
    return Array.from({ length: period.months ?? 3 }, (_, index) => {
      const back = CURRENT.year * 12 + CURRENT.month - 1 - ((period.months ?? 3) - 1 - index);
      return { year: Math.floor(back / 12), month: (back % 12) + 1 };
    });
  }
  const year = period?.year ?? CURRENT.year;
  return Array.from({ length: 12 }, (_, index) => ({ year, month: index + 1 }));
}

function read(period: { kind: string; year?: number; months?: number } | null) {
  const { weights } = settings();
  const all = entries();
  const months = monthsOf(period).map(({ year, month }) => {
    const inMonth = all.filter((e) => e.year === year && e.month === month);
    const future = year * 12 + month > CURRENT.year * 12 + CURRENT.month;
    return { year, month, future, tally: inMonth.length === 0 ? null : tally(inMonth, weights) };
  });
  const shown = all
    .filter((e) => months.some((m) => m.year === e.year && m.month === e.month))
    .sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month));
  const years = [...new Set([CURRENT.year, ...all.map((e) => e.year)])].sort((a, b) => b - a);
  return {
    ...{ currentYear: CURRENT.year, currentMonth: CURRENT.month, weights },
    total: tally(shown, weights),
    months,
    entries: shown.map((e) => ({ ...e, points: weights[e.size] })),
    ...{ unreadable: [], years },
  };
}

const checked = (draft: Draft | undefined): Draft => {
  if (!draft || draft.title.trim() === "") throw { message: "Le titre est obligatoire." };
  return draft;
};

export function fakeInOut() {
  return {
    in_out_settings: () => settings(),
    set_in_out_settings: ({ settings: next }: { settings?: Settings }) => {
      const weights = next ? Object.values(next.weights) : [];
      if (!next || weights.some((w) => w < 1 || w > 100))
        throw { message: "Un poids va de 1 à 100." };
      sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return null;
    },
    read_in_out: ({
      period,
    }: {
      period?: { kind: string; year?: number; months?: number } | null;
    }) => read(period ?? null),
    add_in_or_out: ({ draft }: { draft?: Draft }) => {
      const kept = checked(draft);
      const path = `in-out/${kept.year}-${String(kept.month).padStart(2, "0")} ${kept.title}.md`;
      keep([...entries(), { ...kept, path }]);
      return { path };
    },
    change_in_or_out: ({ path, draft }: { path?: string; draft?: Draft }) => {
      const kept = checked(draft);
      keep(entries().map((e) => (e.path === path ? { ...kept, path } : e)));
      return null;
    },
    delete_in_or_out: ({ path }: { path?: string }) => {
      keep(entries().filter((e) => e.path !== path));
      return `.trash/${path ?? ""}`;
    },
  };
}
