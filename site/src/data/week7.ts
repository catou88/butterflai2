// Week 7 has no metrics.json. The numbers that the stats row and the diagrams draw are kept here, as
// strings copied exactly as REPORT.md or the executed notebook prints them. `npm run check` requires
// each string to appear in those sources (scripts/check.mjs, Week 7 section).

export const W7 = {
  // The board (REPORT.md, "The board"), in nats per event against the window-only baseline.
  aperture: "+1.2236",
  uniformTotal: "+1.2425",
  instrumentShare: "98.5%",
  ratio: "65",
  active: "−0.0028",
  activeSe: "0.0031",
  activeFold18: "+0.0003",
  activeFold19: "−0.0058",
  nest: "+0.0189",
  nestSe: "0.0029",
  nestW: "0.165",
  noReturns: "+0.0071",
  noReturnsSe: "0.0004",
  noReturnsW: "0.084",
  control: "−0.0007",
  controlSe: "0.0007",
  arrowA: "−0.0072",
  arrowSe: "0.0028",
  arrowNoRet: "+0.0015",
  arrowNoRetSe: "0.0008",
  // The ground process, printed under the board (cell 114).
  groundNll: "-65.8530",
  // Co-location at 0–1 days (REPORT.md §3).
  rawSameDay: "3.28",
  nullSameDay: "0.952",
  // The viewing window (REPORT.md §2) and the per-wing geometry of 19N (notebook cell 113).
  medianCmd: "64.3",
  eastPct: "83.0%",
  wing19Median: "66.0",
  wing19East: "82.8%",
  // The rotation law (REPORT.md §2): Ω = a − b sin²λ, sidereal, in degrees per day.
  omegaA: "14.508",
  omegaB: "2.991",
  carringtonSidereal: "14.1844",
  carringtonPeriod: "27.2753",
  driftAt5: "+8.2",
  driftAt25: "−5.7",
} as const;

export type W7Key = keyof typeof W7;

// The value of a stored string as a number. The minus sign is U+2212 on the page.
export const num = (k: W7Key) => parseFloat(W7[k].replace("−", "-").replace("%", ""));
