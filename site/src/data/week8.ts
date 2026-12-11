// Week 8 has no metrics.json. The numbers that the page draws are kept here, as strings copied exactly as
// submissions/weeks/week_08/REPORT.md or the executed 08a notebook prints them. `npm run check` requires each
// string to appear in those sources (scripts/check.mjs, Week 8 section). Profile: taste, folds 18 and 19.

export interface W8Row {
  name: string;
  stage: string;
  held: string;
  gain: string;
  se: string;
  floor: string;
  verdict: "reference" | "better" | "tie" | "worse";
  ks: string;
  n: string;
  params: string;
}

// The development board (notebook cell 106), in its printed order: the reference first, then by gain.
export const W8_BOARD: W8Row[] = [
  { name: "reference", stage: "reference", held: "-55.8947", gain: "-0.0000", se: "0.0000", floor: "1.0019", verdict: "reference", ks: "0.0916", n: "0.074", params: "906" },
  { name: "base-hybrid", stage: "base", held: "-66.8497", gain: "+10.9551", se: "7.8713", floor: "7.8713", verdict: "better", ks: "0.0412", n: "0.074", params: "906" },
  { name: "base-parametric", stage: "base", held: "-65.8530", gain: "+9.9583", se: "11.1053", floor: "11.1053", verdict: "tie", ks: "0.0306", n: "0.950", params: "23" },
  { name: "capacity-w48d4", stage: "capacity", held: "-56.3178", gain: "+0.4232", se: "0.2917", floor: "1.0019", verdict: "tie", ks: "0.0960", n: "0.074", params: "1,274" },
  { name: "cond-amp", stage: "cond", held: "-56.0385", gain: "+0.1438", se: "0.5012", floor: "1.0019", verdict: "tie", ks: "0.0646", n: "0.074", params: "810" },
  { name: "mech-bias", stage: "mech", held: "-55.7058", gain: "-0.1889", se: "0.1242", floor: "1.0019", verdict: "tie", ks: "0.0787", n: "0.074", params: "762" },
  { name: "pool-saturating", stage: "pool", held: "-55.4455", gain: "-0.4492", se: "0.3607", floor: "1.0019", verdict: "tie", ks: "0.0957", n: "0.074", params: "906" },
  { name: "capacity-w96d3", stage: "capacity", held: "-55.1810", gain: "-0.7137", se: "0.8404", floor: "1.0019", verdict: "tie", ks: "0.1555", n: "0.074", params: "2,826" },
  { name: "hist-short", stage: "hist", held: "-54.4141", gain: "-1.4806", se: "1.1014", floor: "1.1014", verdict: "worse", ks: "0.0931", n: "0.038", params: "902" },
  { name: "hist-off", stage: "hist", held: "-52.7448", gain: "-3.1498", se: "2.7020", floor: "2.7020", verdict: "worse", ks: "0.0953", n: "0.000", params: "898" },
  { name: "encode-fourier", stage: "encode", held: "-48.9065", gain: "-6.9882", se: "7.4038", floor: "7.4038", verdict: "tie", ks: "0.0856", n: "0.074", params: "1,162" },
  { name: "capacity-w24d2", stage: "capacity", held: "-48.8962", gain: "-6.9984", se: "4.7625", floor: "4.7625", verdict: "worse", ks: "0.0909", n: "0.074", params: "210" },
  { name: "cond-none", stage: "cond", held: "-42.2413", gain: "-13.6533", se: "12.1894", floor: "12.1894", verdict: "worse", ks: "0.1927", n: "0.074", params: "618" },
  { name: "cond-amp_hemi_prev", stage: "cond", held: "-39.3947", gain: "-16.5000", se: "13.3563", floor: "13.3563", verdict: "worse", ks: "0.1259", n: "0.074", params: "1,002" },
  { name: "encode-fourier_lat", stage: "encode", held: "-38.2898", gain: "-17.6049", se: "18.3662", floor: "18.3662", verdict: "tie", ks: "0.2287", n: "0.074", params: "1,034" },
  { name: "mech-concat", stage: "mech", held: "-20.9317", gain: "-34.9629", se: "29.1575", floor: "29.1575", verdict: "worse", ks: "0.3358", n: "0.074", params: "650" },
  { name: "init-cold", stage: "init", held: "25.9762", gain: "-81.8708", se: "0.6597", floor: "1.0019", verdict: "worse", ks: "0.3852", n: "0.075", params: "906" },
];

export const W8 = {
  // the profile and the budget
  budget: "45",
  seedFloor: "1.0019",
  mark: "+0.02617",
  markSe: "0.00414",
  clears: "8 of 16",
  // Section 3
  prevWings: "16 of 18",
  peakS: "s = −0.4 yr",
  hybridEpoch0: "-41.2361",
  champInSample: "-41.4051",
  correctionMax: "0.21",
  nuSat: "24.007",
  meanWeight: "0.756",
  // Section 4
  refHeld: "-55.8947",
  menuMinutes: "17.5 min",
  menuSeconds: "827.6 s",
  // Section 5: the hybrid against the parametric champion, paired (REPORT.md †)
  hybVsPar: "−1.00 ± 3.23",
  parBaseShare: "6%",
  hybBaseShare: "93%",
  parN: "0.950",
  myKnobGain: "−81.87",
  // Section 6
  swingRef: "0.0004",
  swingHyb: "0.0006",
  swingPar: "0.0010",
  medianFloor: "2.702",
  circ360: "+1.2227",
  circ720: "+1.2236",
  circ1440: "+1.2239",
  massErr: "3.2×10⁻¹⁴",
  floorMassErr: "1.1×10⁻¹⁰",
  // Section 7
  leak: "+1.4137",
  leakSe: "1.2832",
  leakDays: "26.3",
  leak19: "+2.70",
  leak18: "+0.13",
  shift19: "45.4",
  shift18: "7.1",
  // Section 8
  gen18N: "1,117",
  real18N: "1,138",
  gen18S: "1,362",
  real18S: "1,133",
  gapModel: "0.77 yr",
  gap90: "0.97",
  gapSun: "0.49 yr",
  gapCycle18: "0.07 yr",
  gapSunRange: "0.07 to 1.63 yr",
  // Section 9
  rows: "17 rows of 30 fields",
  runSeconds: "361 s",
} as const;
