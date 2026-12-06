// Shape of submissions/weeks/week_01/metrics.json (only the fields the site uses).
export interface Week1Metrics {
  events: number;
  hemicycles: number;
  hemicycle_years: number;
  mean_events_per_hemicycle_year: number;
  legacy_finite_nll: number;
  legacy_impossible_events: number;
  legacy_full_nll: string;
  tied_gaps: number;
  gaps: number;
  tied_gap_fraction: number;
  delta_days: number[];
  fano: { north: number[]; south: number[] };
  poisson_mean_fano: number[];
  poisson_band_low: number[];
  poisson_band_high: number[];
  null_mean_fano: Record<string, number[]>;
  null_realizations: number;
  seed: number;
  catalog_rows: number;
  identified_rows: number;
  distinct_catalog_groups: number;
}
