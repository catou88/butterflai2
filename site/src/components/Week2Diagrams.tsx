import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { rateOnGrid, type Derived2, type Fit, type Week2Metrics } from "../data/week2";

// Diagrams for the Week 2 steps. All of them use the fitted values in metrics.json. Three of them also
// simulate events from the fitted 19N rate (the catalog event times are not on the site). Those events
// are artificial, and each diagram says so.

const EASE = [0.16, 1, 0.3, 1] as const;
const GRID = "#1d1a26";
const DAY = 1 / 365.25; // one day, in years

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−");
const sign = (v: number, d = 2) => (v >= 0 ? "+" : "") + num(v, d);

// Deterministic random numbers, so a picture is the same on every visit.
function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// The gamma rate of one fit as a function of s. The scale is set so that the rate integrates to `count`
// over [lo, hi] on a 4001-node trapezoid mesh, as in the notebook.
function rateFn(f: Pick<Fit, "k" | "theta" | "s_onset">, count: number, lo: number, hi: number) {
  const logShape = (s: number) => {
    const x = s - f.s_onset;
    return x > 0 ? (f.k - 1) * Math.log(x) - x / f.theta : -Infinity;
  };
  const peak = logShape(f.s_onset + (f.k - 1) * f.theta);
  const shape = (s: number) => Math.exp(logShape(s) - peak);
  const mesh = range(lo, hi, 4001);
  let integral = 0;
  for (let i = 1; i < mesh.length; i++) integral += ((shape(mesh[i]) + shape(mesh[i - 1])) / 2) * (mesh[i] - mesh[i - 1]);
  const a = count / integral;
  return (s: number) => a * shape(s);
}

function useFit(m: Week2Metrics, wing: string) {
  return m.fits.find((f) => f.hemicycle === wing)!;
}

// Thinning: proposals at the constant rate `bound`, each kept with probability rate(s) / bound.
// Proposals come from exponential gaps, so their number is exactly Poisson.
interface Proposal {
  s: number;
  u: number; // uniform height in [0, bound]
  keep: boolean;
}
function thin(rate: (s: number) => number, bound: number, lo: number, hi: number, seed: number): Proposal[] {
  const r = rng(seed);
  const out: Proposal[] = [];
  let s = lo;
  for (;;) {
    s += -Math.log(1 - r()) / bound;
    if (s >= hi) break;
    const u = r() * bound;
    out.push({ s, u, keep: u < rate(s) });
  }
  return out;
}

/* ── Step 3: the integral term is the area under the rate ─────────────────── */

const EXTRA = 5; // years added to the window in the "widened" view

export function IntegralDiagram({ m }: { m: Week2Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [model, setModel] = useState<"gamma" | "const">("gamma");
  const [win, setWin] = useState<"std" | "wide">("std");
  const f = useFit(m, "19N");
  const [lo, hi] = m.observation_window_years;
  const T = hi - lo;
  const end = win === "wide" ? hi + EXTRA : hi;
  const Tw = end - lo;
  const gamma = useMemo(() => rateFn(f, f.expected, lo, hi), [f, lo, hi]);
  const c = f.n / Tw; // best constant rate for this window: n / T

  // Extra expected events that the fixed gamma rate puts in the five added years.
  const extra = useMemo(() => {
    const g = range(hi, hi + EXTRA, 801);
    let a = 0;
    for (let i = 1; i < g.length; i++) a += ((gamma(g[i]) + gamma(g[i - 1])) / 2) * (g[i] - g[i - 1]);
    return a;
  }, [gamma, hi]);

  const integral = model === "gamma" ? f.expected + (win === "wide" ? extra : 0) : c * Tw;
  const logL = model === "gamma" ? -f.nll - (win === "wide" ? extra : 0) : f.n * Math.log(c) - c * Tw;
  const perYear = -logL / Tw;

  const narrow = W < 560;
  const H = narrow ? 260 : 300;
  const M = { top: 26, right: 16, bottom: 44, left: narrow ? 44 : 56 };
  const x = lin(lo, hi + EXTRA, M.left, W - M.right);
  const peak = gamma(f.s_peak);
  const yMax = Math.ceil((peak * 1.12) / 50) * 50;
  const y = lin(0, yMax, H - M.bottom, M.top);
  const ss = range(lo, hi + EXTRA, 300);
  const rateAt = (s: number) => (model === "gamma" ? gamma(s) : s <= end ? c : 0);
  const curve = (fn: (s: number) => number) => pathOf(ss.map((s) => [x(s), y(fn(s))]));
  const inWin = ss.filter((s) => s <= end);
  const area = `${pathOf(inWin.map((s) => [x(s), y(rateAt(s))]))}L${x(end)},${y(0)}L${x(lo)},${y(0)}Z`;
  const yTicks = range(0, yMax, yMax / 50 + 1).filter((v) => v % 100 === 0);

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Rate model"
          value={model}
          onChange={setModel}
          options={[
            { v: "gamma", label: "Fitted gamma rate" },
            { v: "const", label: "Best constant rate" },
          ]}
        />
        <Toggle
          label="Observation window"
          value={win}
          onChange={setWin}
          options={[
            { v: "std", label: "Window −6 to +11" },
            { v: "wide", label: "Five empty years added" },
          ]}
        />
        <span className="chart-hint">Real fit: the north wing of cycle 19.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="The fitted rate of wing 19N with the area under it shaded over the observation window">
        {yTicks.map((v) => (
          <g key={v} className="axis">
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <rect x={x(hi)} y={M.top} width={x(hi + EXTRA) - x(hi)} height={H - M.bottom - M.top} fill="rgba(181,156,255,.06)" />
        <text className="axis-title" x={(x(hi) + x(hi + EXTRA)) / 2} y={M.top + 14} textAnchor="middle" style={{ fill: "var(--violet)" }}>
          {narrow ? "added" : "5 added years, no events"}
        </text>
        <motion.path
          initial={false}
          animate={{ d: area }}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
          fill={model === "gamma" ? "rgba(255,197,107,.22)" : "rgba(102,198,228,.2)"}
        />
        <path d={curve(gamma)} fill="none" stroke="var(--gold)" strokeWidth={model === "gamma" ? 2.6 : 1.2} opacity={model === "gamma" ? 1 : 0.35} />
        <motion.path
          initial={false}
          animate={{ d: curve((s) => (s <= end ? c : 0)) }}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
          fill="none"
          stroke="var(--south)"
          strokeWidth={model === "const" ? 2.6 : 1.2}
          opacity={model === "const" ? 1 : 0.35}
        />
        <motion.line initial={false} animate={{ x1: x(end), x2: x(end) }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} y1={M.top} y2={H - M.bottom} stroke="var(--ink)" strokeDasharray="4 4" opacity={0.6} />
        <line x1={x(lo)} x2={x(lo)} y1={M.top} y2={H - M.bottom} stroke="var(--ink)" strokeDasharray="4 4" opacity={0.6} />
        <text className="diag-label" x={x(f.s_peak) + 10} y={y(peak * 0.45)} style={{ fill: model === "gamma" ? "var(--gold)" : "var(--south)" }}>
          ∫λ ds = {num(integral, 1)}
        </text>
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} stroke="var(--line)" />
        <g className="axis">
          {[-6, -3, 0, 3, 6, 9, 12, 15].map((v) => (
            <text key={v} x={x(v)} y={H - M.bottom + 17} textAnchor="middle">
              {num(v, 0)}
            </text>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
          s, years →
        </text>
        <text className="axis-title" x={M.left} y={14}>
          rate λ(s), events per year
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Window length</dt>
          <dd>{num(Tw, 0)} yr</dd>
        </div>
        <div>
          <dt>Observed events n</dt>
          <dd>{f.n}</dd>
        </div>
        <div>
          <dt>Integral term ∫λ ds</dt>
          <dd className="hot">{num(integral, 1)}</dd>
        </div>
        <div>
          <dt>log L</dt>
          <dd>{num(logL, 1)} nats</dd>
        </div>
        <div>
          <dt>NLL per year of window</dt>
          <dd>{num(perYear, 2)} nats</dd>
        </div>
      </dl>
      <p className="chart-hint" style={{ margin: 0 }}>
        The gamma rate keeps its fitted values in the wider window. The constant rate is fitted again: c = n / T. The window length T is {num(T, 0)} years or {num(T + EXTRA, 0)} years.
      </p>
    </div>
  );
}

/* ── Step 7: thinning ─────────────────────────────────────────────────────── */

export function ThinningDiagram({ m }: { m: Week2Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [seed, setSeed] = useState(42);
  const [bound, setBound] = useState<"exact" | "low">("exact");
  const f = useFit(m, "19N");
  const [lo, hi] = m.observation_window_years;
  const rate = useMemo(() => rateFn(f, f.expected, lo, hi), [f, lo, hi]);
  const lamMax = rate(f.s_peak);
  const b = bound === "exact" ? lamMax : lamMax * 0.75;
  const props = useMemo(() => thin(rate, b, lo, hi, seed), [rate, b, lo, hi, seed]);
  const kept = props.filter((p) => p.keep).length;

  const narrow = W < 560;
  const H = narrow ? 290 : 330;
  const RUG = 26;
  const M = { top: 26, right: 16, bottom: 44 + RUG, left: narrow ? 44 : 56 };
  const x = lin(lo, hi, M.left, W - M.right);
  const yMax = lamMax * 1.12;
  const y = lin(0, yMax, H - M.bottom, M.top);
  const ss = range(lo, hi, 300);
  const curve = pathOf(ss.map((s) => [x(s), y(rate(s))]));
  const dots = (keep: boolean) => props.filter((p) => p.keep === keep).map((p) => `M${x(p.s).toFixed(1)},${y(p.u).toFixed(1)}h1.8v1.8h-1.8z`).join("");
  const rug = props.filter((p) => p.keep).map((p) => `M${x(p.s).toFixed(1)},${H - 44 - RUG + 8}v${RUG - 10}`).join("");
  // Where the rate is above a bound that is too low, every proposal is kept, and the rate is cut off.
  const over = ss.filter((s) => rate(s) > b);
  const overPath = over.length ? `${pathOf(over.map((s) => [x(s), y(rate(s))]))}L${x(over[over.length - 1])},${y(b)}L${x(over[0])},${y(b)}Z` : "";

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Bound for thinning"
          value={bound}
          onChange={setBound}
          options={[
            { v: "exact", label: "λ_max = peak of the rate" },
            { v: "low", label: "Bound below the peak" },
          ]}
        />
        <button type="button" className="diag-btn" onClick={() => setSeed((v) => v + 1)}>
          ↻ Draw again
        </button>
        <span className="chart-hint">Simulated events from the real 19N fit. Each draw uses a new seed.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Thinning: proposals at a constant rate under a bound. Proposals under the rate curve are kept.">
        <path d={dots(false)} fill="rgba(142,134,152,.45)" />
        <path d={dots(true)} fill="var(--gold)" opacity={0.85} />
        {overPath && <path d={overPath} fill="rgba(232,69,44,.35)" stroke="var(--halpha)" />}
        <path d={curve} fill="none" stroke="var(--ink)" strokeWidth={2.2} />
        <motion.line initial={false} animate={{ y1: y(b), y2: y(b) }} transition={{ duration: reduce ? 0 : 0.5, ease: EASE }} x1={M.left} x2={W - M.right} stroke={bound === "exact" ? "var(--gold)" : "var(--halpha)"} strokeWidth={1.6} strokeDasharray="6 4" />
        <motion.text initial={false} animate={{ y: y(b) - 6 }} transition={{ duration: reduce ? 0 : 0.5, ease: EASE }} className="diag-label" x={W - M.right} textAnchor="end" style={{ fill: bound === "exact" ? "var(--gold)" : "var(--halpha)" }}>
          {bound === "exact" ? `λ_max = ${num(lamMax, 1)} per year` : "bound too low"}
        </motion.text>
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} stroke="var(--line)" />
        <path d={rug} stroke="var(--gold)" strokeWidth={0.6} opacity={0.7} />
        <text className="axis-title" x={M.left} y={H - 44 - 2}>
          kept events: one simulated wing
        </text>
        <g className="axis">
          {[-6, -3, 0, 3, 6, 9].map((v) => (
            <text key={v} x={x(v)} y={H - 44 + 17} textAnchor="middle">
              {num(v, 0)}
            </text>
          ))}
          {[0, 100, 200, 300].map((v) => (
            <g key={v}>
              <line x1={M.left - 4} x2={M.left} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
          s, years →
        </text>
        <text className="axis-title" x={M.left} y={14}>
          rate, events per year
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Proposals</dt>
          <dd>{props.length.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Kept</dt>
          <dd className="hot">{kept.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Fraction kept</dt>
          <dd>{((kept / props.length) * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Expected count of the fit</dt>
          <dd>{num(f.expected, 1)}</dd>
        </div>
        <div>
          <dt>Bound check</dt>
          <dd className={bound === "exact" ? undefined : "inf"}>{bound === "exact" ? "valid" : "error: rate above bound"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Steps 10 and 11: time-rescaling and the KS distance ─────────────────── */

// One simulated wing from the 19N fit, with times rounded down to whole days (as in the catalog), and
// the same times with a uniform position inside the day.
function useSimWing(m: Week2Metrics) {
  const f = useFit(m, "19N");
  const [lo, hi] = m.observation_window_years;
  return useMemo(() => {
    const rate = rateFn(f, f.expected, lo, hi);
    const sim = thin(rate, rate(f.s_peak), lo, hi, 2026)
      .filter((p) => p.keep)
      .map((p) => p.s);
    const days = sim.map((s) => lo + Math.floor((s - lo) / DAY) * DAY).sort((a, b) => a - b);
    const r = rng(7);
    const jittered = days.map((s) => s + r() * DAY).sort((a, b) => a - b);
    // Compensator of the gamma rate on the 4001-node mesh; linear interpolation between nodes.
    const mesh = range(lo, hi, 4001);
    const cum = [0];
    for (let i = 1; i < mesh.length; i++) cum.push(cum[i - 1] + ((rate(mesh[i]) + rate(mesh[i - 1])) / 2) * (mesh[i] - mesh[i - 1]));
    const step = (hi - lo) / (mesh.length - 1);
    const gammaL = (s: number) => {
      const j = Math.min(mesh.length - 2, Math.max(0, Math.floor((s - lo) / step)));
      return cum[j] + ((s - mesh[j]) / step) * (cum[j + 1] - cum[j]);
    };
    const c = sim.length / (hi - lo);
    const constL = (s: number) => c * (s - lo);
    return { f, lo, hi, days, jittered, gammaL, constL, n: sim.length };
  }, [f, lo, hi]);
}

const gapsOf = (times: number[], L: (s: number) => number) => {
  const out: number[] = [];
  let prev = 0;
  for (const s of times) {
    const v = L(s);
    out.push(v - prev);
    prev = v;
  }
  return out;
};

function ksExp1(gaps: number[]) {
  const g = [...gaps].sort((a, b) => a - b);
  const n = g.length;
  let best = 0;
  let at = 0;
  g.forEach((v, i) => {
    const cdf = 1 - Math.exp(-v);
    const d = Math.max(Math.abs((i + 1) / n - cdf), Math.abs(i / n - cdf));
    if (d > best) [best, at] = [d, v];
  });
  return { D: best, at, sorted: g };
}

export function RescaleDiagram({ m }: { m: Week2Metrics }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [model, setModel] = useState<"gamma" | "const">("gamma");
  const sim = useSimWing(m);
  const L = model === "gamma" ? sim.gammaL : sim.constL;
  const times = sim.jittered;

  const narrow = W < 560;
  const H = narrow ? 300 : 340;
  const RUG = 18;
  const M = { top: 24, right: 16, bottom: 40 + RUG, left: (narrow ? 44 : 56) + RUG };
  const x = lin(sim.lo, sim.hi, M.left, W - M.right);
  const y = lin(0, sim.n * 1.04, H - M.bottom, M.top);
  const ss = range(sim.lo, sim.hi, 300);
  const curve = pathOf(ss.map((s) => [x(s), y(L(s))]));
  const xRug = times.map((s) => `M${x(s).toFixed(1)},${H - 40 - RUG + 3}v${RUG - 6}`).join("");
  const yRug = times.map((s) => `M${M.left - RUG + 3},${y(L(s)).toFixed(1)}h${RUG - 6}`).join("");
  // Guide lines for every 80th event: up from the time axis to the curve, then left to the Λ axis.
  const guides = times.filter((_, i) => i % 80 === 40);
  const gaps = gapsOf(times, L);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const color = model === "gamma" ? "var(--gold)" : "var(--south)";

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Rate used for the new clock"
          value={model}
          onChange={setModel}
          options={[
            { v: "gamma", label: "Gamma rate (correct)" },
            { v: "const", label: "Constant rate (wrong)" },
          ]}
        />
        <span className="chart-hint">Simulated events from the real 19N fit, with day jitter. Not the catalog events.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="The compensator maps each event time on the s axis to a new time on the vertical axis">
        {[0, 500, 1000, 1500].map((v) => (
          <g key={v} className="axis">
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={M.left - RUG - 6} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {guides.map((s, i) => (
          <motion.path
            key={i}
            initial={false}
            animate={{ d: `M${x(s)},${y(0)}L${x(s)},${y(L(s))}L${M.left},${y(L(s))}` }}
            transition={{ duration: reduce ? 0 : 0.7, ease: EASE }}
            fill="none"
            stroke={color}
            strokeWidth={1}
            strokeDasharray="2 3"
            opacity={0.7}
          />
        ))}
        <motion.path initial={false} animate={{ d: curve }} transition={{ duration: reduce ? 0 : 0.7, ease: EASE }} fill="none" stroke={color} strokeWidth={2.6} />
        <path d={xRug} stroke="var(--ink)" strokeWidth={0.5} opacity={0.6} />
        <motion.path initial={false} animate={{ d: yRug }} transition={{ duration: reduce ? 0 : 0.7, ease: EASE }} stroke={color} strokeWidth={0.5} opacity={0.8} />
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} stroke="var(--line)" />
        <g className="axis">
          {[-6, -3, 0, 3, 6, 9].map((v) => (
            <text key={v} x={x(v)} y={H - 40 + 17} textAnchor="middle">
              {num(v, 0)}
            </text>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 4} textAnchor="end">
          event time s, years →
        </text>
        <text className="axis-title" x={M.left - RUG} y={14}>
          new time Λ(s): expected events so far
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Simulated events</dt>
          <dd>{sim.n.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Mean rescaled gap</dt>
          <dd className="hot">{mean.toFixed(3)}</dd>
        </div>
        <div>
          <dt>Exp(1) mean</dt>
          <dd>1</dd>
        </div>
      </dl>
    </div>
  );
}

type Policy = "jitter" | "ties" | "const";

export function KsDiagram({ m, d }: { m: Week2Metrics; d: Derived2 }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [policy, setPolicy] = useState<Policy>("jitter");
  const sim = useSimWing(m);
  const times = policy === "ties" ? sim.days : sim.jittered;
  const L = policy === "const" ? sim.constL : sim.gammaL;
  const gaps = useMemo(() => gapsOf(times, L), [times, L]);
  const { D, at, sorted } = useMemo(() => ksExp1(gaps), [gaps]);
  const zero = gaps.filter((g) => g === 0).length / gaps.length;
  const real = { jitter: d.ksJitter, ties: d.ksTies, const: d.ksConstant }[policy];

  const narrow = W < 560;
  const H = narrow ? 270 : 300;
  const M = { top: 24, right: 16, bottom: 40, left: narrow ? 44 : 56 };
  const XMAX = 4;
  const x = lin(0, XMAX, M.left, W - M.right);
  const y = lin(0, 1, H - M.bottom, M.top);
  const n = sorted.length;
  const ecdf = pathOf(
    sorted.filter((v) => v <= XMAX).flatMap((v, i): [number, number][] => [
      [x(v), y(i / n)],
      [x(v), y((i + 1) / n)],
    ]),
  );
  const exp1 = pathOf(range(0, XMAX, 200).map((v) => [x(v), y(1 - Math.exp(-v))]));
  const iAt = sorted.indexOf(at);
  const fAt = 1 - Math.exp(-at);
  const eAt = Math.abs((iAt + 1) / n - fAt) >= Math.abs(iAt / n - fAt) ? (iAt + 1) / n : iAt / n;
  const color = policy === "jitter" ? "var(--gold)" : policy === "ties" ? "var(--north)" : "var(--south)";

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Rate and time policy"
          value={policy}
          onChange={setPolicy}
          options={[
            { v: "jitter", label: "Gamma, day jitter" },
            { v: "ties", label: "Gamma, ties kept" },
            { v: "const", label: "Constant, day jitter" },
          ]}
        />
        <span className="chart-hint">Simulated events from the real 19N fit. The last value below is from the catalog.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Cumulative distribution of the rescaled gaps against the Exp(1) curve, with the largest vertical distance marked">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v} className="axis">
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <path d={exp1} fill="none" stroke="var(--ink)" strokeWidth={2} strokeDasharray="6 4" />
        <motion.path initial={false} animate={{ d: ecdf }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} fill="none" stroke={color} strokeWidth={2} />
        <motion.line initial={false} animate={{ x1: x(at), x2: x(at), y1: y(fAt), y2: y(eAt) }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} stroke="var(--halpha)" strokeWidth={3} />
        <motion.text initial={false} animate={{ x: x(at) + 10, y: y((fAt + eAt) / 2) + 4 }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} className="diag-label" style={{ fill: "var(--halpha)" }}>
          D = {D.toFixed(3)}
        </motion.text>
        <text className="axis-title" x={x(2.2)} y={y(1 - Math.exp(-2.2)) + 22}>
          Exp(1): 1 − e^(−τ)
        </text>
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} stroke="var(--line)" />
        <g className="axis">
          {[0, 1, 2, 3, 4].map((v) => (
            <text key={v} x={x(v)} y={H - M.bottom + 17} textAnchor="middle">
              {v}
            </text>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 4} textAnchor="end">
          rescaled gap τ →
        </text>
        <text className="axis-title" x={M.left} y={14}>
          fraction of gaps ≤ τ
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>KS distance D, this simulation</dt>
          <dd className="hot">{D.toFixed(3)}</dd>
        </div>
        <div>
          <dt>Gaps exactly zero</dt>
          <dd>{(zero * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Median D, catalog, 18 wings</dt>
          <dd>{real.text}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Step 12: the onset profile (identifiability) ─────────────────────────── */

interface ProfileRow {
  s_onset: number;
  nll: number;
  k: number;
  theta: number;
  s_peak: number;
  width: number;
}

export function ProfileDiagram({ m }: { m: Week2Metrics }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [wing, setWing] = useState<"19N" | "13N">("19N");
  const rows: ProfileRow[] = m.profile_records[wing];
  const f = useFit(m, wing);
  const best = rows.reduce((a, r) => (r.nll < a.nll ? r : a), rows[0]);
  const bestI = rows.indexOf(best);
  const [pick, setPick] = useState<Record<string, number>>({ "19N": 7, "13N": 3 });
  const i = pick[wing];
  const row = rows[i];
  const [lo, hi] = m.observation_window_years;

  const narrow = W < 680;
  const gap = narrow ? 30 : 48;
  const H = 270;
  const wA = narrow ? W : Math.round((W - gap) * 0.44);
  const wB = narrow ? W : W - wA - gap;
  const bx = narrow ? 0 : wA + gap;
  const by = narrow ? H + gap : 0;
  const totalH = narrow ? 2 * H + gap : H;
  const M = { top: 30, right: 14, bottom: 40, left: 44 };

  const dMax = Math.max(...rows.map((r) => r.nll - best.nll));
  const xA = lin(rows[0].s_onset, rows[rows.length - 1].s_onset, M.left, wA - M.right);
  const yA = lin(0, dMax * 1.08, H - M.bottom, M.top);
  const prof = pathOf(rows.map((r) => [xA(r.s_onset), yA(r.nll - best.nll)]));

  const grid = useMemo(() => range(lo, hi, 341), [lo, hi]);
  const curveOf = (r: ProfileRow) => rateOnGrid({ ...f, k: r.k, theta: r.theta, s_onset: r.s_onset, expected: f.n }, grid);
  const bestC = useMemo(() => curveOf(best), [best, grid]); // eslint-disable-line react-hooks/exhaustive-deps
  const selC = useMemo(() => curveOf(row), [row, grid]); // eslint-disable-line react-hooks/exhaustive-deps
  const peakY = Math.max(...bestC, ...selC);
  const xB = lin(lo, hi, bx + M.left, bx + wB - M.right);
  const yB = lin(0, peakY * 1.1, by + H - M.bottom, by + M.top);
  const rateP = (c: number[]) => pathOf(c.map((v, j) => [xB(grid[j]), yB(v)]));
  const dNll = row.nll - best.nll;
  const inBand = dNll <= 4;

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Wing"
          value={wing}
          onChange={setWing}
          options={[
            { v: "19N", label: "19N: onset at the edge" },
            { v: "13N", label: "13N: onset inside" },
          ]}
        />
        <input
          className="diag-range"
          type="range"
          min={0}
          max={rows.length - 1}
          step={1}
          value={i}
          aria-label="Fixed onset"
          aria-valuetext={`onset s0 = ${num(row.s_onset)}`}
          onChange={(e) => setPick((p) => ({ ...p, [wing]: Number(e.target.value) }))}
        />
        <span className="chart-hint">Real profile from the notebook. Move the slider to fix the onset.</span>
      </div>
      <svg width={W} height={totalH} role="img" aria-label="Left: the profile of the NLL against the fixed onset. Right: the rate at the selected onset and at the best onset.">
        <text className="axis-title" x={M.left} y={14}>
          1 · ΔNLL against the fixed onset s₀
        </text>
        <rect x={M.left} y={yA(Math.min(4, dMax * 1.08))} width={wA - M.left - M.right} height={yA(0) - yA(Math.min(4, dMax * 1.08))} fill="rgba(255,197,107,.08)" />
        <text className="axis-title" x={wA - M.right - 4} y={yA(Math.min(4, dMax * 1.08)) - 5} textAnchor="end" style={{ fill: "var(--gold)" }}>
          within 4 nats
        </text>
        <path d={prof} fill="none" stroke="var(--north)" strokeWidth={2} />
        {rows.map((r, j) => (
          <circle
            key={j}
            cx={xA(r.s_onset)}
            cy={yA(r.nll - best.nll)}
            r={j === i ? 7 : 3.5}
            fill={j === i ? "var(--gold)" : j === bestI ? "var(--ink)" : "var(--north)"}
            stroke="#07070b"
            strokeWidth={j === i ? 2 : 1}
            style={{ cursor: "pointer" }}
            onClick={() => setPick((p) => ({ ...p, [wing]: j }))}
          />
        ))}
        <line x1={M.left} x2={wA - M.right} y1={yA(0)} y2={yA(0)} stroke="var(--line)" />
        <g className="axis">
          {[rows[0].s_onset, best.s_onset, rows[rows.length - 1].s_onset]
            .filter((v, j, a) => a.indexOf(v) === j)
            .map((v) => (
              <text key={v} x={xA(v)} y={H - M.bottom + 17} textAnchor="middle">
                {num(v, 1)}
              </text>
            ))}
          {[0, Math.round(dMax / 2), Math.round(dMax)].map((v) => (
            <text key={v} x={M.left - 6} y={yA(v) + 4} textAnchor="end">
              {v}
            </text>
          ))}
        </g>
        <text className="axis-title" x={wA - M.right} y={H - 4} textAnchor="end">
          fixed onset s₀ →
        </text>

        <text className="axis-title" x={bx + M.left} y={by + 14}>
          {narrow ? "2 · Rate at this onset (gold), best (dashed)" : "2 · The rate at this onset (gold) and at the best onset (dashed)"}
        </text>
        <path d={rateP(bestC)} fill="none" stroke="var(--ink)" strokeWidth={1.6} strokeDasharray="5 4" opacity={0.8} />
        <motion.path initial={false} animate={{ d: rateP(selC) }} transition={{ duration: reduce ? 0 : 0.45, ease: EASE }} fill="none" stroke="var(--gold)" strokeWidth={2.4} />
        <motion.line initial={false} animate={{ x1: xB(row.s_onset), x2: xB(row.s_onset) }} transition={{ duration: reduce ? 0 : 0.45, ease: EASE }} y1={by + M.top} y2={by + H - M.bottom} stroke="var(--gold)" strokeDasharray="3 4" opacity={0.7} />
        <line x1={bx + M.left} x2={bx + wB - M.right} y1={yB(0)} y2={yB(0)} stroke="var(--line)" />
        <g className="axis">
          {[-6, -3, 0, 3, 6, 9].map((v) => (
            <text key={v} x={xB(v)} y={by + H - M.bottom + 17} textAnchor="middle">
              {num(v, 0)}
            </text>
          ))}
        </g>
        <text className="axis-title" x={bx + wB - M.right} y={by + H - 4} textAnchor="end">
          s, years →
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Onset s₀</dt>
          <dd>{num(row.s_onset)}</dd>
        </div>
        <div>
          <dt>ΔNLL</dt>
          <dd className={inBand ? "hot" : undefined}>{num(dNll, 2)} nats</dd>
        </div>
        <div>
          <dt>k (best {num(best.k)})</dt>
          <dd>{num(row.k)}</dd>
        </div>
        <div>
          <dt>θ (best {num(best.theta, 3)})</dt>
          <dd>{num(row.theta, 3)}</dd>
        </div>
        <div>
          <dt>Peak − best peak</dt>
          <dd>{sign(row.s_peak - best.s_peak, 3)} yr</dd>
        </div>
        <div>
          <dt>Width − best width</dt>
          <dd>{sign(row.width - best.width, 3)} yr</dd>
        </div>
      </dl>
    </div>
  );
}
