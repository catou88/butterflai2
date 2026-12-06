import { asset } from "../data/load";

// One clock for the About page's Sun and the white line on the butterfly strip. Time is in days since
// the index's epoch (1 Jan 1878, UTC). The clock runs at MS_PER_DAY and wraps at the end of the span;
// `hold` freezes it while the reader drags the line, and `set` moves it.

export const MS_PER_DAY = 1000;
const DAY_MS = 86_400_000;

export interface SunIndex {
  epoch: string; // ISO date
  first_year: number;
  last_year: number;
  days: number; // length of the replay, in days
  start_day: number; // where the replay begins
}

// One group: its catalog ID and its daily rows [day, latitude°, central-meridian distance°, area MSH].
export type Row = [day: number, lat: number, cmd: number, area: number];
export type Track = [id: string, rows: Row[]];

export interface SunClock {
  index: SunIndex;
  day(): number;
  set(day: number): void;
  hold(on: boolean): void;
}

export function createClock(index: SunIndex, running: boolean): SunClock {
  const wrap = (d: number) => ((d % index.days) + index.days) % index.days;
  let base = index.start_day;
  let since = performance.now();
  let held = false;
  const day = () => (held || !running ? base : wrap(base + (performance.now() - since) / MS_PER_DAY));
  return {
    index,
    day,
    set(d) {
      base = Math.min(Math.max(d, 0), index.days - 1e-3);
      since = performance.now();
    },
    hold(on) {
      if (on) base = day();
      since = performance.now();
      held = on;
    },
  };
}

const epochMs = (index: SunIndex) => Date.parse(`${index.epoch}T00:00:00Z`);
export const dateOf = (index: SunIndex, day: number) => new Date(epochMs(index) + Math.floor(day) * DAY_MS);
export const yearOf = (index: SunIndex, day: number) => dateOf(index, day).getUTCFullYear();
export const fmtDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Decimal year (the butterfly strip's time axis) ↔ replay day.
export function decimalYear(index: SunIndex, day: number) {
  const ms = epochMs(index) + day * DAY_MS;
  const y = new Date(ms).getUTCFullYear();
  return y + (ms - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
}
export function dayOfDecimalYear(index: SunIndex, t: number) {
  const y = Math.floor(t);
  const ms = Date.UTC(y, 0, 1) + (t - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
  return (ms - epochMs(index)) / DAY_MS;
}

// One file per year, each overlapping its neighbours by two days; fetched once and kept.
const years = new Map<number, Promise<Track[]>>();
export function loadYear(year: number): Promise<Track[]> {
  let p = years.get(year);
  if (!p) {
    p = fetch(asset(1, `sun/${year}.json`)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`sun/${year}.json: HTTP ${r.status}`))));
    p.catch(() => years.delete(year)); // let a later frame retry
    years.set(year, p);
  }
  return p;
}
