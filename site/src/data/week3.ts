// Week 3: the shape of the site's copy of submissions/weeks/week_03/metrics.json (scripts/extract.py
// drops the per-event and optimizer-audit keys), the values the page formats from it, and the latent-belt
// model itself, so the page can redraw the fitted intensity. scripts/check.mjs imports this file with
// Node's type stripping and requires every `text` from derived3() to appear verbatim in Week 3's
// REPORT.md. Keep this file free of imports and of TypeScript-only runtime syntax (enums, namespaces).

export interface Shared {
  k: number;
  theta: number;
  mu_a: number; // drift: mu(s) = mu_a * exp(-s / mu_b), degrees
  mu_b: number; // years
  width_params: number[];
  c: number; // emission scale
}

export interface PooledFit {
  shared: Shared;
  amplitudes: Record<string, number>;
  nll: number;
}

interface Paired {
  model: string;
  "mean NLL difference": number;
  "median NLL difference": number;
  "SE over 9 cycle averages": number;
  "better wings": number;
  wings: number;
  "better cycle averages": number;
  "best difference": number;
}

interface WidthRow {
  model: string;
  "in sample logL/yr": number;
  "held logL/yr": number;
  w0: number;
  "extra width parameter": number | null;
}

export interface Week3Metrics {
  events: number;
  seed: number;
  catalog_sha256: string;
  development_cycles: number[];
  withheld_cycles: number[];
  observation_window_years: [number, number];
  latitude_domain_degrees: [number, number];
  mesh_shape: [number, number];
  B_CRIT: number;
  ALPHA: number;
  alignment: { mu_b: number; mu_b_se: number; delta_se: number[] };
  origins: {
    index: string;
    t0_crossing: number; // Task 20: the wing's own 15-degree crossing, decimal year
    t0_legacy: number; // ButterflAI 1.0's epoch, fitted on all wings together
    "crossing - legacy": number;
    delta: number; // Task 21: fitted shift, years
    delta_se: number;
    t0_fitted: number;
  }[];
  pooled: PooledFit;
  zero_field_expected_count_per_wing: number;
  amplitude_map: [number, number]; // log a_hc = [0] + [1] log A, fitted on the 18 development wings
  in_sample_nll_nats_per_hemicycle_year: number;
  simulation: { events: number; expected_events: number; mean_relative_intensity_l1: number };
  loco_score_mean: number;
  loco_score_sd: number;
  area_vs_own_amplitude_cost: { mean: number; se_9_cycle_means: number };
  heldout_plausibility: {
    index: string;
    observed: number;
    predicted: number;
    "count error %": number;
    "centroid obs": number;
    "centroid model": number;
    "spread obs": number;
    "spread model": number;
  }[];
  timing_ks_medians: { belt: number; gamma: number };
  gaming: { index: string; "moved by": number }[];
  coarse_mesh_diagnostics: { mesh: string; nodes: number; own_mesh: number; on_reference: number; flattery: number; per_hc_year: number }[];
  width_slopes: { sigma_residual: number; sigma_raw: number };
  width_comparison: WidthRow[];
  paired_width_comparison: Paired[];
  width_fits: Record<string, PooledFit>;
  full_notebook_execution_seconds: number;
}

// ---------- the model (notebook cells 24, 34, 37, 38 and 90) ----------

// The three width rules. Keys of folds.json are `${variant}:cycle${n}`; width_fits uses the labels.
export const VARIANTS = ["constant", "amplitude", "latitude"] as const;
export type Variant = (typeof VARIANTS)[number];
export const VARIANT_LABEL: Record<Variant, string> = { constant: "constant w", amplitude: "w(a_hc)", latitude: "w = w0 + w1 mu" };

export interface FoldRow {
  hemicycle: string;
  cycle: number;
  n: number;
  "a (area record)": number;
  "nll/yr (area record)": number;
  "predicted (area record)": number;
  "nll/yr (own events)": number;
  delta: number; // the held-out wing's own shift, fitted with the fold's timescale
  t0: number; // the held-out wing's clock origin inside the fold, decimal year
  train_events: number;
  train_cycles: string; // e.g. "13,14,15,17,18,19,21,23"
}
export interface Fold {
  shared: Shared;
  reference: number; // amplitude reference of the w(a_hc) rule, from the fold's training fit
  rows: FoldRow[];
}
export type Folds = Record<string, Fold>;
export type HeldEvents = Record<string, [number[], number[]]>; // wing -> [|latitude| deg, s yr]

export const foldKey = (variant: Variant, cycle: number) => `${variant}:cycle${cycle}`;

// g(s): Week 2's gamma shape with its onset at the window start, normalized to peak 1.
export function timeShape(s: number, k: number, theta: number, onset: number): number {
  const x = s - onset;
  if (x <= 0) return 0;
  const peak = (k - 1) * theta;
  return Math.exp((k - 1) * Math.log(x / peak) - (x - peak) / theta);
}

export const drift = (s: number, sh: Shared) => sh.mu_a * Math.exp(-s / sh.mu_b);

// Belt width in degrees. Every rule depends on time only (through mu(s)) or on the wing (through a).
export function widthAt(variant: Variant, sh: Shared, reference: number, mu: number, a: number): number {
  const [w0, w1] = sh.width_params;
  if (variant === "amplitude") return w0 * (a / reference) ** w1;
  if (variant === "latitude") return w0 + w1 * mu;
  return w0;
}

// softplus(x) = log(1 + e^x), stable for large x (np.logaddexp(0, x) in the notebook).
export const softplus = (x: number) => (x > 30 ? x : Math.log1p(Math.exp(x)));

export interface Belt {
  variant: Variant;
  shared: Shared;
  reference: number;
  a: number; // the wing's amplitude, in multiples of the critical field
  onset: number;
}

// B(|lat|, s) = a g(s) exp(-(|lat| - mu(s))^2 / 2 w^2), and Lambda = c softplus(B - B_crit)^alpha with
// B_crit = 1 and alpha = 1 (fixed in this homework). Lambda is in groups per degree per year.
export function field(b: Belt, lat: number, s: number): number {
  const mu = drift(s, b.shared);
  const w = widthAt(b.variant, b.shared, b.reference, mu, b.a);
  return b.a * timeShape(s, b.shared.k, b.shared.theta, b.onset) * Math.exp(-0.5 * ((lat - mu) / w) ** 2);
}
export const intensity = (b: Belt, lat: number, s: number) => b.shared.c * softplus(field(b, lat, s) - 1);

// Held-out gain of each wing under a width rule: constant-width NLL minus the rule's NLL, in nats per
// hemicycle-year. Positive means the rule gave that wing's events a lower NLL. Same events, same clocks.
export function wingGains(m: Week3Metrics, folds: Folds, variant: Exclude<Variant, "constant">) {
  const score = (v: Variant, wing: string) => {
    const row = folds[foldKey(v, Number(wing.slice(0, -1)))].rows.find((r) => r.hemicycle === wing);
    if (!row) throw new Error(`folds.json: no ${v} row for ${wing}`);
    return row["nll/yr (area record)"];
  };
  return m.origins.map(({ index: wing }) => ({ wing, gain: score("constant", wing) - score(variant, wing) }));
}

// Where B >= B_crit at time s: |lat| = mu ± w sqrt(2 ln(a g)). Null when the whole column is below.
export function thresholdBand(b: Belt, s: number): [number, number] | null {
  const ag = b.a * timeShape(s, b.shared.k, b.shared.theta, b.onset);
  if (ag <= 1) return null;
  const mu = drift(s, b.shared);
  const half = widthAt(b.variant, b.shared, b.reference, mu, b.a) * Math.sqrt(2 * Math.log(ag));
  return [mu - half, mu + half];
}

// ---------- formatted values ----------

interface Derived {
  value: number;
  text: string;
}

// REPORT.md writes negative numbers with a typographic minus.
const fixed = (value: number, digits: number) => value.toFixed(digits).replace("-", "−");
const v = (value: number, digits: number): Derived => ({ value, text: fixed(value, digits) });
const grouped = (value: number): Derived => ({ value, text: Math.round(value).toLocaleString("en-US") });
const percent = (value: number, digits: number): Derived => ({ value, text: `${value.toFixed(digits)}%` });
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const rms = (xs: number[]) => Math.sqrt(mean(xs.map((x) => x * x)));

const byIndex = <T extends { index: string }>(rows: T[], index: string) => {
  const row = rows.find((r) => r.index === index);
  if (!row) throw new Error(`metrics.json: no row "${index}"`);
  return row;
};
const byModel = <T extends { model: string }>(rows: T[], model: string) => {
  const row = rows.find((r) => r.model === model);
  if (!row) throw new Error(`metrics.json: no model "${model}"`);
  return row;
};

export function derived3(m: Week3Metrics) {
  const sh = m.pooled.shared;
  const amps = Object.values(m.pooled.amplitudes);
  const hp = m.heldout_plausibility;
  const countErr = hp.map((r) => Math.abs(r["count error %"]));
  const amp = byModel(m.paired_width_comparison, VARIANT_LABEL.amplitude);
  const lat = byModel(m.paired_width_comparison, VARIANT_LABEL.latitude);
  const ampRow = byModel(m.width_comparison, VARIANT_LABEL.amplitude);
  const latRow = byModel(m.width_comparison, VARIANT_LABEL.latitude);
  const frozen = m.coarse_mesh_diagnostics.find((r) => r.mesh === `${m.mesh_shape[0]} x ${m.mesh_shape[1]}`);
  if (!frozen) throw new Error("metrics.json: no diagnostic for the frozen mesh");
  return {
    events: grouped(m.events),
    clockTau: v(m.alignment.mu_b, 4),
    clockTauSe: v(m.alignment.mu_b_se, 4),
    shiftSe: v(mean(m.alignment.delta_se), 4),
    zeroFloor: v(m.zero_field_expected_count_per_wing, 4),
    k: v(sh.k, 4),
    theta: v(sh.theta, 4),
    muA: v(sh.mu_a, 4),
    muB: v(sh.mu_b, 4),
    width: v(sh.width_params[0], 4),
    c: v(sh.c, 7),
    ampMin: grouped(Math.min(...amps)),
    ampMax: grouped(Math.max(...amps)),
    nllInSample: v(m.in_sample_nll_nats_per_hemicycle_year, 4),
    simEvents: grouped(m.simulation.events),
    simL1: v(m.simulation.mean_relative_intensity_l1, 5),
    simL1Pct: percent(m.simulation.mean_relative_intensity_l1 * 100, 2),
    locoMean: v(m.loco_score_mean, 4),
    locoSd: v(m.loco_score_sd, 4),
    areaCost: v(m.area_vs_own_amplitude_cost.mean, 4),
    areaCostSe: v(m.area_vs_own_amplitude_cost.se_9_cycle_means, 4),
    countErrMean: percent(mean(countErr), 2),
    countErrMax: percent(Math.max(...countErr), 2),
    centroidRmse: v(rms(hp.map((r) => r["centroid model"] - r["centroid obs"])), 3),
    spreadRmse: v(rms(hp.map((r) => r["spread model"] - r["spread obs"])), 3),
    ksBelt: v(m.timing_ks_medians.belt, 5),
    ksGamma: v(m.timing_ks_medians.gamma, 5),
    coarseMesh: v(byIndex(m.gaming, "coarse 101 x 31")["moved by"], 5),
    lat90: v(byIndex(m.gaming, "latitude domain 90 deg")["moved by"], 5),
    time15: v(byIndex(m.gaming, "time window to +15 yr")["moved by"], 5),
    frozenMesh: v(frozen.per_hc_year, 6),
    slopeRaw: v(m.width_slopes.sigma_raw, 4),
    slopeResid: v(m.width_slopes.sigma_residual, 4),
    ampHeld: v(-ampRow["held logL/yr"], 4),
    ampGain: v(-amp["mean NLL difference"], 4),
    ampMedian: v(-amp["median NLL difference"], 4),
    ampSe: v(amp["SE over 9 cycle averages"], 4),
    ampBest: v(-amp["best difference"], 4),
    ampExponent: v(ampRow["extra width parameter"] ?? NaN, 4),
    latHeld: v(-latRow["held logL/yr"], 4),
    latGain: v(-lat["mean NLL difference"], 4),
    latMedian: v(-lat["median NLL difference"], 4),
    latSe: v(lat["SE over 9 cycle averages"], 4),
    latW0: v(latRow.w0, 4),
    latW1: v(latRow["extra width parameter"] ?? NaN, 5),
    runSeconds: v(m.full_notebook_execution_seconds, 2),
  };
}

export type Derived3 = ReturnType<typeof derived3>;

// "15 of 18 wings", "7 of 9 cycle averages": counts the page states for each width rule.
export function signCounts(m: Week3Metrics, variant: Exclude<Variant, "constant">) {
  const p = byModel(m.paired_width_comparison, VARIANT_LABEL[variant]);
  return { wings: `${p["better wings"]} of ${p.wings}`, cycles: `${p["better cycle averages"]} of ${m.development_cycles.length}` };
}
