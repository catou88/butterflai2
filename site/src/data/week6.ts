// Week 6: the shape of submissions/weeks/week_06/metrics.json and the values the page formats from it.
// scripts/check.mjs imports this file with Node's type stripping and requires every `text` from derived6()
// and every cell of boardRows() to appear verbatim in Week 6's REPORT.md. Keep this file free of imports and
// of TypeScript-only runtime syntax (enums, namespaces).

export type Base = "champion" | "film";
export type Arm = "nohist" | "short" | "bank" | "bankleak";

export interface WingStats {
  events: number;
  from_base: number;
  from_history: number;
  ks: number;
  ks_p: number;
  nll: number;
  predicted: number;
}

export interface FoldFit {
  at_cap: boolean;
  cap: number;
  n: number; // branching ratio fitted in this fold
  nu: number[];
  top_channel: string | null;
  train: string[];
}

export interface Run {
  arm: Arm;
  base: Base;
  channels: string[];
  epochs: number | null;
  fitted_parameters: number;
  folds: Record<string, FoldFit>;
  held_out_nll: number;
  n_hat: number;
  nu: number[]; // mean over folds, one per channel in constants.channels
  question: string;
  wings: Record<string, WingStats>;
}

export interface BoardRow {
  arm: Arm;
  base: Base;
  delta: number; // gain over the same base's nohist row; positive = history helped
  epochs: number | null;
  fitted_parameters: number;
  floor: number | null;
  held_out_nll: number;
  ks_median: number;
  ks_p_median: number;
  n_hat: number;
  n_start?: number;
  nu_at_init: boolean;
  per_wing_gain?: Record<string, number>;
  se: number | null;
  wings: number;
  wings_better: number | null;
}

export interface Week6Metrics {
  profile: string;
  protocol_fingerprint: { recipe: { folds: number[]; wings: string[]; withheld: number[]; tau_days: number[]; ell_deg: number[] }; digest: string };
  execution: { code_cells: number; commented_raise_lines: number; errors: string[]; live_raise_not_implemented: number; unexecuted_code_cells: number };
  constants: { BEST_LR: number; NU_MAX_LEAK: number; NU_START: number; N_CAP: number; channels: string[]; neural_budgets: Record<string, number>; seed_spread: number };
  derived: {
    arrow_band: [number, number];
    film_bank_max_logit_move: number;
    film_bank_n_over_start: number;
    film_bank_n_start: number;
    leak_over_week4: number;
    leak_over_week5: number;
    seed_spread_difference_of_two_arms: number;
  };
  board: BoardRow[];
  history_runs: Record<string, Run>;
  printed: {
    arrow_of_time_cell71: {
      null_draws: number;
      null_mean: number;
      null_sd: number;
      per_wing: Record<string, { forward: number; backward: number; statistic: number }>;
      real_outside_2sd: number;
      simulated_mean: number;
      simulated_n: number;
      simulated_wings: number;
    };
    leak_cell91: { cap: number; leak: number; leaky: number; n: number; strict: number; times_week4: number; times_week5: number; week4: number; week5: number };
    mass_below_critical_cell81: Record<Base, { share_pct: number; lo_pct: number; hi_pct: number; plane_pct: number }>;
    mesh_vs_exact_cell46: { ratios: number[]; worst_channel: string; worst_ratio: number; events_error: number; nats_per_hemicycle_year: number };
    plausibility_cell96: {
      wing: string;
      champion_base: { observed: number; predicted: number; simulated: number; centroid_model: number; centroid_obs: number; spread_model: number; spread_obs: number };
      history: {
        observed: number;
        generated: number;
        predicted: number;
        from_base: number;
        from_history: number;
        centroid_gen: number;
        centroid_obs: number;
        spread_gen: number;
        spread_obs: number;
        gap_gen_days: number;
        gap_obs_days: number;
      };
    };
    ties_cell77: {
      catalog_zero_gaps_pct: number;
      gaps_half_day_or_less_pct: Record<string, number>;
      total_n: { as_recorded: number; ties_jittered: number; survives_pct: number };
      short_share_pct: { as_recorded: number; ties_jittered: number };
    };
    readings_cell87: { short_share_pct: number; arrow_verdict: string };
  };
}

export const BASE_LABEL: Record<Base, string> = { champion: "champion", film: "FiLM" };
export const ARM_LABEL: Record<Arm, string> = { nohist: "no history", short: "short", bank: "bank", bankleak: "bank, leaky (<=)" };

export function run(m: Week6Metrics, base: Base, arm: Arm): Run {
  const r = m.history_runs[`${base}/${arm}`];
  if (!r) throw new Error(`metrics.json: no history run ${base}/${arm}`);
  return r;
}

export function boardRow(m: Week6Metrics, base: Base, arm: Arm): BoardRow {
  const r = m.board.find((x) => x.base === base && x.arm === arm);
  if (!r) throw new Error(`metrics.json: no board row ${base}/${arm}`);
  return r;
}

// The scored wings, e.g. ["18N", "19N"], from the folds the profile scores.
export const scoredWings = (m: Week6Metrics) => m.protocol_fingerprint.recipe.folds.map((f) => `${f}N`);

// ---------- formatted values ----------

interface Derived {
  value: number;
  text: string;
}

// REPORT.md writes negative numbers with a typographic minus.
const fixed = (value: number, digits: number) => value.toFixed(digits).replace("-", "−");
const v = (value: number, digits: number): Derived => ({ value, text: fixed(value, digits) });
const signed = (value: number, digits: number): Derived => ({ value, text: `${value >= 0 ? "+" : ""}${fixed(value, digits)}` });
const pct = (value: number): Derived => ({ value, text: `${value}%` });

// The board, in REPORT.md's order and formats: one text per cell, each checked against the report.
export const BOARD_ORDER: [Base, Arm][] = [["champion", "nohist"], ["champion", "short"], ["champion", "bank"], ["film", "nohist"], ["film", "bank"]];
export function boardRows(m: Week6Metrics) {
  return BOARD_ORDER.map(([base, arm]) => {
    const r = boardRow(m, base, arm);
    const nested = arm !== "nohist";
    return {
      base,
      arm,
      flagged: r.nu_at_init,
      cells: {
        params: String(r.fitted_parameters),
        nll: fixed(r.held_out_nll, 4),
        delta: nested ? signed(r.delta, 4).text : "—",
        se: nested && r.se !== null ? fixed(r.se, 4) : "—",
        floor: nested && r.floor !== null ? fixed(r.floor, 4) : "—",
        better: nested && r.wings_better !== null ? `${r.wings_better} of ${r.wings}` : "—",
        ks: fixed(r.ks_median, 4),
        nHat: r.n_hat === 0 ? "0" : fixed(r.n_hat, 4),
      },
    };
  });
}

export function derived6(m: Week6Metrics) {
  const cs = boardRow(m, "champion", "short");
  const cb = boardRow(m, "champion", "bank");
  const fb = boardRow(m, "film", "bank");
  const a = m.printed.arrow_of_time_cell71;
  const [w1, w2] = scoredWings(m);
  const bank = run(m, "champion", "bank");
  const [f1, f2] = m.protocol_fingerprint.recipe.folds.map(String);
  const leak = m.printed.leak_cell91;
  const mass = m.printed.mass_below_critical_cell81;
  const p = m.printed.plausibility_cell96;
  const ties = m.printed.ties_cell77;
  const mesh = m.printed.mesh_vs_exact_cell46;
  return {
    digest: { value: 0, text: m.protocol_fingerprint.digest },
    seedSpread: v(m.constants.seed_spread, 4),
    seedSpread2: v(m.derived.seed_spread_difference_of_two_arms, 4),
    shortGain: signed(cs.delta, 2),
    shortFloor: v(cs.floor ?? NaN, 2),
    bankGain: v(cb.delta, 2),
    bankSe: v(cb.se ?? NaN, 2),
    filmGain: signed(fb.delta, 2),
    bankKs: v(cb.ks_median, 4),
    bankKsP: v(cb.ks_p_median, 4),
    nohistKs: v(boardRow(m, "champion", "nohist").ks_median, 4),
    bankN: v(cb.n_hat, 4),
    cap: v(m.constants.N_CAP, 2),
    bandLo: v(m.derived.arrow_band[0], 4),
    bandHi: signed(m.derived.arrow_band[1], 4),
    nullMean: v(a.null_mean, 4),
    nullSd: v(a.null_sd, 4),
    nullDraws: { value: a.null_draws, text: `${a.null_draws} draws` },
    stat1: signed(a.per_wing[w1].statistic, 4),
    stat2: signed(a.per_wing[w2].statistic, 4),
    simMean: signed(a.simulated_mean, 4),
    simN: v(a.simulated_n, 2),
    outside: { value: a.real_outside_2sd, text: `${a.real_outside_2sd} of ${Object.keys(a.per_wing).length}` },
    fold1N: v(bank.folds[f1].n, 2),
    fold2N: v(bank.folds[f2].n, 4),
    base1: v(bank.wings[w1].from_base, 2),
    hist1: v(bank.wings[w1].from_history, 2),
    pred1: v(bank.wings[w1].predicted, 2),
    base2: v(bank.wings[w2].from_base, 2),
    hist2: v(bank.wings[w2].from_history, 2),
    pred2: v(bank.wings[w2].predicted, 2),
    massShare: pct(mass.champion.share_pct),
    massPlane: pct(mass.champion.plane_pct),
    massFilm: pct(mass.film.share_pct),
    filmN: v(fb.n_hat, 4),
    filmStart: v(m.derived.film_bank_n_start, 4),
    filmRatio: v(m.derived.film_bank_n_over_start, 4),
    filmMove: v(m.derived.film_bank_max_logit_move, 3),
    leakStrict: v(leak.strict, 4),
    leakLeaky: v(leak.leaky, 4),
    leak: signed(leak.leak, 4),
    leakN: v(leak.n, 4),
    week5Leak: signed(leak.week5, 4),
    week4Leak: signed(leak.week4, 2),
    timesWeek5: { value: leak.times_week5, text: `${leak.times_week5}×` },
    timesWeek4: { value: leak.times_week4, text: `${leak.times_week4}×` },
    genCentroid: v(p.history.centroid_gen, 3),
    genCentroidShort: v(p.history.centroid_gen, 1),
    obsCentroidShort: v(p.history.centroid_obs, 1),
    baseCentroidShort: v(p.champion_base.centroid_model, 1),
    meshWorst: v(mesh.worst_ratio, 3),
    meshNats: v(mesh.nats_per_hemicycle_year, 3),
    ties1: pct(ties.gaps_half_day_or_less_pct[w1]),
    ties2: pct(ties.gaps_half_day_or_less_pct[w2]),
    tiesCatalog: pct(ties.catalog_zero_gaps_pct),
    shortShare: { value: m.printed.readings_cell87.short_share_pct, text: `${m.printed.readings_cell87.short_share_pct.toFixed(1)}%` },
  };
}

export type Derived6 = ReturnType<typeof derived6>;
