// Week 5: the shape of submissions/weeks/week_05/metrics.json, the values the page formats from it, and
// parsers for the notebook output that collect_metrics.py stored as text. scripts/check.mjs imports this
// file with Node's type stripping and requires every `text` from derived5() to appear verbatim in Week 5's
// REPORT.md. Keep this file free of imports and of TypeScript-only runtime syntax (enums, namespaces).

export interface Row {
  // Neural rows: "concat__seed42__folds18-19__ep12__lr3e-03__w16x3__wsd3ed2f". Others: a Week 4 variant name.
  name: string;
  kind: "neural" | "candidate" | "ablation";
  fitted_parameters: number;
  seed: number | null;
  epochs: number | null;
  lr: number | null;
  scored_wings: string[];
  held_out_nll: number;
  per_wing_nll: Record<string, number>;
  paired_vs_champion: number; // positive = worse than the champion
  paired_se: number | null;
  wings_better_than_champion: number;
  ks_median: number;
  ks_not_rejected_5pct: number;
  in_sample_nll: number;
  seconds: number;
  same_fingerprint: boolean;
}

export interface Week5Metrics {
  profile: string;
  protocol_fingerprint: {
    recipe: { mesh: [number, number]; window: [number, number]; wings: string[]; folds: number[]; withheld: number[] };
    digest: string;
  };
  execution: { code_cells: number; errors: string[]; unexecuted_code_cells: number; live_raise_not_implemented: number };
  results: Row[];
  printed: Record<
    | "agreement" | "warm_start" | "unconditional" | "budget_and_leak" | "learning_rate_and_budgets" | "chosen_field_counts"
    | "neural_runs_and_seed_spread" | "board" | "plausibility" | "field_diagnostics" | "extension",
    string
  >;
}

// public/data/week05/amplitudes.json, read by scripts/extract.py from the notebook's Task 50 table.
export type Amplitudes = Record<string, [number, number]>; // wing -> [area-record amplitude A, events]

// The course's Week 4 champion, and my own Week 4 submission refitted on these folds (the extension).
export const CHAMPION = "gate-tanh_x__profile-asymmetric__shift-from_amplitude_1p__width-instantaneous";
export const MY_WEEK4 = "profile-student_t__shape-two_sided__width-amplitude";
export const BASELINE = "baseline";
export const NEURAL = ["concat", "film", "none"] as const;
export type Neural = (typeof NEURAL)[number];
export const NEURAL_LABEL: Record<Neural, string> = { none: "none", concat: "concat", film: "FiLM" };
export const NEURAL_QUESTION: Record<Neural, string> = {
  none: "One field for every wing. Is amplitude needed?",
  concat: "The wing's log A and hemisphere are added to the coordinates.",
  film: "log A reshapes every layer. Does that help?",
};

export function row(m: Week5Metrics, name: string): Row {
  const r = m.results.find((x) => x.name === name);
  if (!r) throw new Error(`metrics.json: no result "${name}"`);
  return r;
}

const part = (name: string, key: string) => name.split("__").find((p) => p.startsWith(key))?.slice(key.length);
const isNeural = (r: Row) => r.kind === "neural";

// Neural runs scored on both folds, one per variant and seed, ordered by seed.
export function seedRuns(m: Week5Metrics, v: Neural): Row[] {
  const runs = m.results
    .filter((r) => isNeural(r) && r.name.split("__")[0] === v && part(r.name, "folds") === m.protocol_fingerprint.recipe.folds.join("-"))
    .sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0));
  if (runs.length !== 3) throw new Error(`metrics.json: expected 3 seeds of ${v}, found ${runs.length}`);
  return runs;
}

// The notebook's own seed check: concat on the first fold only.
export function seedCheck(m: Week5Metrics): Row[] {
  const first = String(m.protocol_fingerprint.recipe.folds[0]);
  return m.results.filter((r) => isNeural(r) && r.name.startsWith("concat__") && part(r.name, "folds") === first).sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
// Sample standard deviation (n − 1), as pandas and the notebook compute it.
export const sd = (xs: number[]) => {
  const mu = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - mu) ** 2, 0) / (xs.length - 1));
};

// The conditioning scaler: mean and population sd (numpy's default) of log A over the given wings.
export function scaler(amps: Amplitudes, wings: string[]) {
  const logs = wings.map((w) => Math.log(amps[w][0]));
  const mu = mean(logs);
  const sigma = Math.sqrt(logs.reduce((a, x) => a + (x - mu) ** 2, 0) / logs.length);
  return { mu, sigma, z: (wing: string) => (Math.log(amps[wing][0]) - mu) / sigma };
}

// The wings a fold trains on: every wing in the profile whose cycle is not the held-out one.
export const trainingWings = (m: Week5Metrics, heldOut: number) => m.protocol_fingerprint.recipe.wings.filter((w) => parseInt(w, 10) !== heldOut);

// ---------- notebook output stored as text ----------

function grab(text: string, re: RegExp, what: string): number {
  const hit = re.exec(text);
  if (!hit) throw new Error(`metrics.json: could not read ${what}`);
  return Number(hit[1]);
}

// "stopping on the scored wing instead of the budget: -1.8677 nats per hemicycle-year"
export const stoppingLeak = (m: Week5Metrics) => grab(m.printed.budget_and_leak, /instead of the budget: (-?[\d.]+)/, "the stopping leak");

// The extension's last table: centre at s = 0 and last ridge time on 19N, and the timing slope over 4 wings.
export interface FieldStage {
  label: string;
  centre: number;
  ridge: number;
  slope: number;
}
export function fieldStages(m: Week5Metrics): FieldStage[] {
  const rows: FieldStage[] = [];
  for (const line of m.printed.extension.split("\n")) {
    const hit = /^(.+?)\s{2,}(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*$/.exec(line);
    if (hit && !/variant|seed/.test(hit[1])) rows.push({ label: hit[1].trim(), centre: Number(hit[2]), ridge: Number(hit[3]), slope: Number(hit[4]) });
  }
  const stages = rows.filter((r) => /target|steps/.test(r.label));
  if (stages.length !== 3) throw new Error(`metrics.json: expected 3 field stages in printed.extension, parsed ${stages.length}`);
  return stages;
}

// "   champion            -1.706 yr per unit log A"
export const championSlope = (m: Week5Metrics) => grab(m.printed.field_diagnostics, /champion\s+(-?[\d.]+) yr per unit log A/, "the champion's timing slope");

// Task 51's budget table: "concat  log A and hemisphere …  training  -51.0097 · cycle 13   -9.5551 at   12 epochs".
// Each variant's training NLL on the budget wings, its best cycle-13 score, and the budget read from it.
export interface BudgetRun {
  variant: Neural;
  training: number;
  watched: number;
  epochs: number;
}
export function budgetRuns(m: Week5Metrics): BudgetRun[] {
  const out: BudgetRun[] = [];
  for (const line of m.printed.learning_rate_and_budgets.split("\n")) {
    const hit = /^(none|concat|film)\s.*training\s+(-?[\d.]+) · cycle 13\s+(-?[\d.]+) at\s+(\d+) epochs/.exec(line);
    if (hit) out.push({ variant: hit[1] as Neural, training: Number(hit[2]), watched: Number(hit[3]), epochs: Number(hit[4]) });
  }
  if (out.length !== 3) throw new Error(`metrics.json: expected 3 budget rows, parsed ${out.length}`);
  return out;
}

// Figure 7's printout: "19N: observed  1590 events · network expects   1490.9".
export function chosenCounts(m: Week5Metrics): { wing: string; observed: number; expected: number }[] {
  const out: { wing: string; observed: number; expected: number }[] = [];
  for (const line of m.printed.chosen_field_counts.split("\n")) {
    const hit = /^(\d+[NS]): observed\s+(\d+) events · network expects\s+([\d.]+)/.exec(line);
    if (hit) out.push({ wing: hit[1], observed: Number(hit[2]), expected: Number(hit[3]) });
  }
  if (out.length !== 2) throw new Error(`metrics.json: expected 2 chosen-field counts, parsed ${out.length}`);
  return out;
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

export function seedSummary(m: Week5Metrics, variant: Neural) {
  const runs = seedRuns(m, variant);
  const champ = row(m, CHAMPION);
  const nll = runs.map((r) => r.held_out_nll);
  const wins = runs.reduce((a, r) => a + r.scored_wings.filter((w) => r.per_wing_nll[w] < champ.per_wing_nll[w]).length, 0);
  const pairs = runs.reduce((a, r) => a + r.scored_wings.length, 0);
  return {
    mean: v(mean(nll), 2),
    sd: v(sd(nll), 2),
    vsChampion: signed(mean(nll) - champ.held_out_nll, 2),
    wins: { value: wins, text: `${wins}/${pairs}` },
  };
}

export function derived5(m: Week5Metrics, amps: Amplitudes) {
  const champ = row(m, CHAMPION);
  const base = row(m, BASELINE);
  const mine = row(m, MY_WEEK4);
  const [concat, film, none] = NEURAL.map((n) => seedRuns(m, n)[0]); // seed 42, the notebook's own runs
  const check = seedCheck(m).map((r) => r.held_out_nll);
  const [target, copy, trained] = fieldStages(m);
  const [first, last] = m.protocol_fingerprint.recipe.folds;
  const zFar = scaler(amps, trainingWings(m, last)).z(`${last}N`);
  const trainA = trainingWings(m, last).map((w) => amps[w][0]);
  return {
    digest: { value: 0, text: m.protocol_fingerprint.digest },
    champNll: v(champ.held_out_nll, 3),
    concatNll: v(concat.held_out_nll, 3),
    filmNll: v(film.held_out_nll, 3),
    noneNll: v(none.held_out_nll, 3),
    baseNll: v(base.held_out_nll, 3),
    mineNll: v(mine.held_out_nll, 3),
    mineShort: v(mine.held_out_nll, 1),
    baseShort: v(base.held_out_nll, 1),
    concatGap: signed(concat.paired_vs_champion, 2),
    concatGapSe: v(concat.paired_se ?? NaN, 2),
    concatGapShort: v(concat.paired_vs_champion, 1),
    mineGap: signed(mine.paired_vs_champion, 2),
    concatParams: { value: concat.fitted_parameters, text: String(concat.fitted_parameters) },
    champParams: { value: champ.fitted_parameters, text: String(champ.fitted_parameters) },
    concatKs: v(concat.ks_median, 3),
    champKs: v(champ.ks_median, 3),
    seedSpread: v(sd(check), 2),
    concatMean: seedSummary(m, "concat").mean,
    concatSd: seedSummary(m, "concat").sd,
    concatSeedGap: seedSummary(m, "concat").vsChampion,
    concatWins: seedSummary(m, "concat").wins,
    leak: v(stoppingLeak(m), 2),
    zFar: signed(zFar, 1),
    farA: v(amps[`${last}N`][0], 3),
    trainLo: v(Math.min(...trainA), 3),
    trainHi: v(Math.max(...trainA), 3),
    nearWing: { value: first, text: `${first}N` },
    farWing: { value: last, text: `${last}N` },
    slopeCopy: v(copy.slope, 3),
    slopeTrained: v(trained.slope, 3),
    slopeChampion: v(championSlope(m), 3),
    centreTarget: v(target.centre, 2),
    centreCopy: v(copy.centre, 2),
    centreTrained: v(trained.centre, 2),
    ridgeTarget: v(target.ridge, 1),
    ridgeCopy: v(copy.ridge, 1),
    ridgeTrained: v(trained.ridge, 1),
  };
}

export type Derived5 = ReturnType<typeof derived5>;
