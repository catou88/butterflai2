// Week 2: the shape of submissions/weeks/week_02/metrics.json, the values the page formats from
// it, and the fitted gamma rate. scripts/check.mjs imports this file with Node's type stripping
// and requires every `text` from derived2() to appear verbatim in Week 2's REPORT.md.
// Keep this file free of imports and of TypeScript-only runtime syntax (enums, namespaces).

export interface Fit {
  hemicycle: string; // e.g. "19N"
  n: number;
  k: number;
  theta: number;
  s_onset: number;
  s_peak: number;
  width: number;
  expected: number;
  nll: number;
}

interface Recovery {
  truth: number;
  mean: number;
  sd: number;
  sem: number;
  bias: number;
  rmse: number;
}

export interface Week2Metrics {
  events: number;
  hemicycles: number;
  seed: number;
  development_cycles: number[];
  withheld_cycles: number[];
  observation_window_years: [number, number];
  quadrature_nodes: number;
  catalog_sha256: string;
  in_sample_nll_nats_per_hemicycle_year: { gamma: number; constant: number; improvement: number };
  recovery_trials: number;
  recovery: Record<"n" | "k" | "theta" | "s_onset" | "s_peak" | "width", Recovery>;
  ks_median: Record<string, number>;
  ks_pooled: Record<string, number>;
  naive_fitted_ks_p_above_005_count: number;
  onset_at_lower_bound_count: number;
  plausibility_correlations: { peak: number; count_amplitude: number; width_amplitude: number };
  peak_difference_sd_years: number;
  fits: Fit[];
  // Fields read by the Week 2 page and its diagrams (Tasks 12, 15, 16 and 18).
  count_identity_max_abs_error: number;
  optimizer_development_max_start_nll_spread: number;
  mesh_refinement_ratio_last_four: number[];
  tied_gap_fraction_median: number;
  pooled_gap_mean: Record<string, number>;
  peak_difference_mean_years: number;
  broken_fit: { log10_scale_increase: number; expected_count: string };
  wrong_window_records: { fit: string; integration_span: string; k: number; s_peak: number; width: number; count_in_true_window: number }[];
  profile_records: Record<"19N" | "13N", { s_onset: number; nll: number; k: number; theta: number; s_peak: number; width: number }[]>;
  profile_comparison: { quantity: string; across_hemicycles: number; "ridge 19N": number; "ratio 19N": number; "ridge 13N": number; "ratio 13N": number }[];
  full_notebook_execution_seconds: number;
  modeling_stage_seconds_from_task11: number;
  package_versions: Record<string, number | string>;
}

// The three observation-time policies scored in Tasks 16-17, in the notebook's key order.
export const KS_POLICIES = ["gamma + jitter", "gamma, ties kept", "constant + jitter"] as const;

interface Derived {
  value: number;
  text: string;
}

const v = (value: number, digits: number): Derived => ({ value, text: value.toFixed(digits) });
const signed = (value: number, digits: number): Derived => ({ value, text: `${value >= 0 ? "+" : ""}${value.toFixed(digits)}` });
const DAYS_PER_YEAR = 365.25;

export function derived2(m: Week2Metrics) {
  const nll = m.in_sample_nll_nats_per_hemicycle_year;
  const r = m.recovery;
  const c = m.plausibility_correlations;
  return {
    events: { value: m.events, text: m.events.toLocaleString("en-US") },
    nllGamma: v(nll.gamma, 4),
    nllConstant: v(nll.constant, 4),
    nllGain: v(nll.improvement, 4),
    peakRmse: v(r.s_peak.rmse, 6),
    peakRmseDays: v(r.s_peak.rmse * DAYS_PER_YEAR, 2),
    widthRmse: v(r.width.rmse, 6),
    widthRmseDays: v(r.width.rmse * DAYS_PER_YEAR, 2),
    peakBias: signed(r.s_peak.bias, 5),
    widthBias: signed(r.width.bias, 5),
    onsetBias: signed(r.s_onset.bias, 5),
    ksJitter: v(m.ks_median[KS_POLICIES[0]], 5),
    ksTies: v(m.ks_median[KS_POLICIES[1]], 5),
    ksConstant: v(m.ks_median[KS_POLICIES[2]], 5),
    ksPooled: v(m.ks_pooled[KS_POLICIES[0]], 5),
    rCount: signed(c.count_amplitude, 4),
    rPeak: signed(c.peak, 4),
    rWidth: signed(c.width_amplitude, 4),
    peakDiffSd: v(m.peak_difference_sd_years, 4),
    runSeconds: v(m.full_notebook_execution_seconds, 2),
    modelSeconds: v(m.modeling_stage_seconds_from_task11, 2),
  };
}

export type Derived2 = ReturnType<typeof derived2>;

// REPORT.md: an onset "within 0.001 years of −6" counts as sitting on the window's lower bound.
export const atLowerBound = (f: Fit, lower: number) => Math.abs(f.s_onset - lower) < 0.001;

// The fitted rate λ(s) = a·(s − s0)^(k−1)·exp(−(s − s0)/θ) on a grid of s values.
// The scale a is set so that λ integrates (trapezoid rule, on this grid) to the fitted expected
// count over the grid's span: the same identity the notebook enforces on its 4001-node mesh.
export function rateOnGrid(f: Fit, grid: number[]): number[] {
  const logShape = grid.map((s) => {
    const x = s - f.s_onset;
    return x > 0 ? (f.k - 1) * Math.log(x) - x / f.theta : -Infinity;
  });
  const top = Math.max(...logShape);
  const shape = logShape.map((l) => Math.exp(l - top));
  let integral = 0;
  for (let i = 1; i < grid.length; i++) integral += ((shape[i] + shape[i - 1]) / 2) * (grid[i] - grid[i - 1]);
  return shape.map((y) => (y * f.expected) / integral);
}
