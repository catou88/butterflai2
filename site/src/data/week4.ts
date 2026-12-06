// Week 4: the shape of submissions/weeks/week_04/metrics.json, the values the page formats from it, and
// parsers for the notebook output that collect_metrics.py stored as text. scripts/check.mjs imports this
// file with Node's type stripping and requires every `text` from derived4() to appear verbatim in Week 4's
// REPORT.md. Keep this file free of imports and of TypeScript-only runtime syntax (enums, namespaces).

export type Kind = "reference" | "ablation" | "candidate" | "bound";

export interface Variant {
  name: string; // e.g. "profile-student_t__width-amplitude"; "baseline" is the Week 3 model
  kind: Kind;
  knobs: number;
  fitted_parameters: number;
  held_out_nll: number;
  between_wing_sd: number;
  paired_vs_baseline: number; // negative = better than the baseline
  paired_se: number;
  paired_median: number;
  wings_better: number;
  ks_median: number;
  ks_not_rejected_5pct: number;
  in_sample_nll: number;
  seconds: number;
  fitted_stage_params: Record<string, number[]>;
  question: string;
  same_fingerprint: boolean;
}

interface PlausibilityRow {
  hemicycle: string;
  predicted: number;
  observed: number;
  centroid_model: number;
  centroid_obs: number;
  spread_model: number;
  spread_obs: number;
}

export interface Week4Metrics {
  protocol_fingerprint: {
    recipe: { mesh: [number, number]; domain: [number, number]; window: [number, number]; folds: number[]; withheld: number[] };
    digest: string;
  };
  execution: { code_cells: number; errors: string[]; unexecuted_code_cells: number };
  variants_cached: number;
  leaderboard: Variant[];
  submission: {
    variant: string;
    question: string;
    fitted_parameters: number;
    my_knob: { stage: string; values: string[]; default: string; question: string; expected: string };
    plausibility: { cycle: number; table: PlausibilityRow[] };
    count_error_percent: number;
    ks_not_rejected: number;
    per_hemicycle: Record<string, number>; // held-out NLL of each wing, nats per hemicycle-year
    between_hemicycle_spread: number;
  };
  printed: { model_choice: string; knobs_vs_combination: string; gaming_table: string; plausibility: string };
}

export const WINGS = 18;

// "profile-student_t__width-amplitude" -> [["profile", "student_t"], ["width", "amplitude"]]
export function knobsOf(name: string): [string, string][] {
  if (name === "baseline") return [];
  return name.split("__").map((part) => {
    const cut = part.indexOf("-");
    return [part.slice(0, cut), part.slice(cut + 1)];
  });
}
export const variantLabel = (name: string) =>
  name === "baseline" ? "Week 3 baseline" : knobsOf(name).map(([stage, value]) => `${stage} = ${value}`).join(" · ");
export const variantShort = (name: string) =>
  name === "baseline" ? "baseline" : knobsOf(name).map(([, value]) => value).join(" + ");

export function variant(m: Week4Metrics, name: string): Variant {
  const row = m.leaderboard.find((r) => r.name === name);
  if (!row) throw new Error(`metrics.json: no variant "${name}"`);
  return row;
}

// ---------- notebook output stored as text ----------

export interface Violation {
  n: number;
  label: string;
  bought: number;
  se: number;
  better: number;
}

// The Task 41 table, e.g. "1 · amplitude fitted on the held-out events   -25.6987     0.2794     0.0887  18/18   1".
export function violations(m: Week4Metrics): Violation[] {
  const rows: Violation[] = [];
  for (const line of m.printed.gaming_table.split("\n")) {
    const hit = /^(\d) · (.+?)\s{2,}(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(\d+)\/\d+/.exec(line.trim());
    if (hit) rows.push({ n: Number(hit[1]), label: hit[2], bought: Number(hit[4]), se: Number(hit[5]), better: Number(hit[6]) });
  }
  if (rows.length !== 3) throw new Error(`metrics.json: expected 3 protocol violations, parsed ${rows.length}`);
  return rows;
}

// The Task 40 comparisons, e.g. "shape-two_sided__width-amplitude: +0.1039 +/- 0.0418 vs ...".
export function challengers(m: Week4Metrics): { name: string; diff: number; se: number }[] {
  const rows: { name: string; diff: number; se: number }[] = [];
  for (const line of m.printed.model_choice.split("\n")) {
    const hit = /^\s+([\w-]+): ([+-][\d.]+) \+\/- ([\d.]+) vs /.exec(line);
    if (hit) rows.push({ name: hit[1], diff: Number(hit[2]), se: Number(hit[3]) });
  }
  if (rows.length === 0) throw new Error("metrics.json: no Task 40 comparisons in printed.model_choice");
  return rows;
}

// ---------- formatted values ----------

interface Derived {
  value: number;
  text: string;
}

// REPORT.md writes negative numbers with a typographic minus.
const fixed = (value: number, digits: number) => value.toFixed(digits).replace("-", "−");
const v = (value: number, digits: number): Derived => ({ value, text: fixed(value, digits) });
const signed = (value: number, digits: number): Derived => ({ value, text: `${value >= 0 ? "+" : ""}${fixed(value, digits)}` });
const count = (value: number): Derived => ({ value, text: `${value}/${WINGS}` });

export function derived4(m: Week4Metrics) {
  const mine = variant(m, m.submission.variant);
  const base = variant(m, "baseline");
  const knob = variant(m, `${m.submission.my_knob.stage}-${m.submission.my_knob.values[0]}`);
  const parts = ["shape-two_sided", "profile-student_t", "width-amplitude"].map((n) => -variant(m, n).paired_vs_baseline);
  const sum = parts.reduce((a, b) => a + b, 0);
  const vs = (name: string) => {
    const row = challengers(m).find((c) => c.name === name);
    if (!row) throw new Error(`metrics.json: no Task 40 comparison for ${name}`);
    return row;
  };
  const withoutKnob = vs("shape-two_sided__width-amplitude");
  const [amp, budget, rise] = violations(m);
  const width = mine.fitted_stage_params.width;
  return {
    variants: { value: m.variants_cached, text: `${m.variants_cached} variants` },
    codeCells: { value: m.execution.code_cells, text: `${m.execution.code_cells} code cells` },
    digest: { value: 0, text: m.protocol_fingerprint.digest },
    myNll: v(mine.held_out_nll, 4),
    baseNll: v(base.held_out_nll, 4),
    baseInSample: v(base.in_sample_nll, 4),
    myGain: signed(-mine.paired_vs_baseline, 3),
    mySe: v(mine.paired_se, 3),
    myMedian: signed(-mine.paired_median, 3),
    myBetter: count(mine.wings_better),
    myKs: v(mine.ks_median, 4),
    baseKs: v(base.ks_median, 4),
    knobGain: v(-knob.paired_vs_baseline, 3),
    knobSe: v(knob.paired_se, 3),
    knobZ: v(-knob.paired_vs_baseline / knob.paired_se, 1),
    knobMedian: v(knob.paired_median, 3),
    knobBetter: count(knob.wings_better),
    knobKs: v(knob.ks_median, 4),
    knobInside: v(withoutKnob.diff, 3),
    knobInsideSe: v(withoutKnob.se, 3),
    knobInsideZ: v(withoutKnob.diff / withoutKnob.se, 1),
    sumOfParts: v(sum, 3),
    shortfall: v(sum + mine.paired_vs_baseline, 3),
    nuAlone: v(knob.fitted_stage_params.profile[0], 1),
    nuCombined: v(mine.fitted_stage_params.profile[0], 0),
    width0: v(width[0], 2),
    widthExp: v(width[1], 2),
    baseWidth: v(base.fitted_stage_params.width[0], 2),
    ampAlone: v(-variant(m, "width-amplitude").paired_vs_baseline, 3),
    ampAloneMedian: v(-variant(m, "width-amplitude").paired_median, 3),
    piecewiseAlone: v(-variant(m, "width-piecewise").paired_vs_baseline, 3),
    piecewiseSe: v(variant(m, "width-piecewise").paired_se, 3),
    twoSidedKs: v(variant(m, "shape-two_sided").ks_median, 4),
    symmetricLoss: v(variant(m, "shape-symmetric").paired_vs_baseline, 3),
    directGain: v(-variant(m, "emission-direct").paired_vs_baseline, 3),
    directSe: v(variant(m, "emission-direct").paired_se, 3),
    ampBought: v(amp.bought, 3),
    ampSe: v(amp.se, 3),
    budgetBought: v(budget.bought, 3),
    budgetSe: v(budget.se, 3),
    riseBought: v(rise.bought, 3),
    riseSe: v(rise.se, 3),
    halfNat: v(0.5 / (m.protocol_fingerprint.recipe.window[1] - m.protocol_fingerprint.recipe.window[0]), 3),
    countError: { value: m.submission.count_error_percent, text: `${m.submission.count_error_percent.toFixed(1)}%` },
  };
}

export type Derived4 = ReturnType<typeof derived4>;
