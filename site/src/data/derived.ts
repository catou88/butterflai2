// Values the Week 1 page computes from metrics.json, each with the exact text the page shows.
// One source for the page and for the audit (scripts/check.mjs imports this file with Node's
// built-in type stripping), so a displayed number cannot drift from what the audit checks:
// the audit requires every `text` below to appear verbatim in REPORT.md.
// Keep this file free of imports and of TypeScript-only runtime syntax (enums, namespaces).

export interface MetricsForDerived {
  delta_days: number[];
  fano: { north: number[]; south: number[] };
  null_mean_fano: Record<string, number[]>;
  poisson_mean_fano: number[];
  legacy_impossible_events: number;
}

// Groups in the 1.0 peak-area table (REPORT.md, Task 1). Not in metrics.json.
export const PEAK_AREA_GROUPS = 22089;

interface Derived {
  value: number;
  text: string;
}

const v = (value: number, digits: number): Derived => ({ value, text: value.toFixed(digits) });

export function derived(m: MetricsForDerived) {
  const i1 = m.delta_days.indexOf(1);
  const i27 = m.delta_days.indexOf(27);
  const iLast = m.delta_days.length - 1;
  const nul = (name: string, h: "north" | "south") => m.null_mean_fano[`${name} / ${h}`];
  const excess = (name: string, h: "north" | "south") => v((m.fano[h][i1] / nul(name, h)[i1] - 1) * 100, 1);
  const r27 = (name: string, h: "north" | "south") => v(m.fano[h][i27] / nul(name, h)[i27], 3);
  const ex = {
    ex1yN: excess("1-year null", "north"),
    ex1yS: excess("1-year null", "south"),
    ex3mN: excess("3-month null", "north"),
    ex3mS: excess("3-month null", "south"),
  };
  const exValues = Object.values(ex).map((e) => e.value);
  return {
    f1N: v(m.fano.north[i1], 3),
    f1S: v(m.fano.south[i1], 3),
    fLastN: v(m.fano.north[iLast], 2),
    fLastS: v(m.fano.south[iLast], 2),
    ...ex,
    exMin: v(Math.min(...exValues), 1),
    exMax: v(Math.max(...exValues), 1),
    r27_1yN: r27("1-year null", "north"),
    r27_1yS: r27("1-year null", "south"),
    r27_3mN: r27("3-month null", "north"),
    r27_3mS: r27("3-month null", "south"),
    poissonMin: v(Math.min(...m.poisson_mean_fano), 3),
    poissonMax: v(Math.max(...m.poisson_mean_fano), 3),
    impossiblePct: v((m.legacy_impossible_events / PEAK_AREA_GROUPS) * 100, 2),
  };
}

export type DerivedValues = ReturnType<typeof derived>;
