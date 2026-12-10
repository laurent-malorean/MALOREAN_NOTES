// Des chiffres d'IN/OUT faits à la main pour les tests de l'écran : un mois avec ses chiffres, un IN ou un OUT, et l'IN/OUT
// d'une période (trois mois de 2026, le mois courant étant mars).
import type { InOrOutItem, InOutItem, InOutMonthItem, InOutTallyItem } from "../src/bridge";

export const tally = (pointsIn: number, pointsOut: number): InOutTallyItem => {
  const total = pointsIn + pointsOut;
  const percentIn = total === 0 ? null : Math.round((pointsIn * 100) / total);
  return {
    ...{ pointsIn, pointsOut, countIn: [pointsIn, 0, 0], countOut: [pointsOut, 0, 0] },
    ...{ percentIn, percentOut: percentIn === null ? null : 100 - percentIn },
  };
};

export const month = (
  m: number,
  counted: InOutTallyItem | null,
  future = false,
  year = 2026,
): InOutMonthItem => ({ year, month: m, future, tally: counted });

export const inOrOut = (over: Partial<InOrOutItem> = {}): InOrOutItem => ({
  ...{ path: "IN-OUT/2026-03 Signé.md", title: "Signé", kind: "in", size: "small" },
  ...{ month: 3, year: 2026, link: null, text: "", points: 1 },
  ...over,
});

/** L'IN/OUT de janvier à avril 2026, mars étant le mois courant : un IN en mars, un OUT en janvier. */
export const inOutOf = (over: Partial<InOutItem> = {}): InOutItem => ({
  ...{ currentYear: 2026, currentMonth: 3, weights: { small: 1, medium: 3, large: 10 } },
  total: tally(1, 3),
  months: [month(1, tally(0, 3)), month(2, null), month(3, tally(1, 0)), month(4, null, true)],
  entries: [
    inOrOut(),
    inOrOut({
      ...{ path: "IN-OUT/2026-01 Panne.md", title: "Panne", kind: "out", size: "medium" },
      ...{ month: 1, points: 3, link: "Serveur", text: "Deux jours" },
    }),
  ],
  ...{ unreadable: [], years: [2026, 2025] },
  ...over,
});
