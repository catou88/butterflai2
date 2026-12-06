import { useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { useJson } from "../data/load";

// Diagrams for the Week 6 steps, in the style of Week1Diagrams.tsx.
// HistoryDiagram and PairDiagram use real event times of the north wing of cycle 18 (week03/events.json,
// on Week 3's clock). Their history coefficient is prescribed, not fitted. CompensatorDiagram computes the
// exact latitude factor of the notebook's formula. ReverseDiagram is a schematic.

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { a: "var(--north)", b: "var(--south)", ink: "var(--ink)", muted: "var(--muted)", grid: "#1d1a26", gold: "var(--gold)", red: "var(--halpha)", violet: "var(--violet)" };
const YEAR = 365.25;

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  return [ref, seen] as const;
}

// Error function (Abramowitz and Stegun 7.1.26, absolute error below 1.5e-7).
function erf(x: number) {
  const s = Math.sign(x);
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}

/* ── Real events of 18N ─────────────────────────────────────────────────── */

type HeldEvents = Record<string, [number[], number[]]>;
const WING = "18N";
const TAUS = [2, 5, 15, 60] as const;
type Tau = (typeof TAUS)[number];
const N_PRESCRIBED = 0.16; // the prescribed branching ratio of the notebook's Figure 3

function useWingTimes(): number[] | null {
  const ev = useJson<HeldEvents>(3, "events.json");
  return useMemo(() => {
    if (ev.status !== "ready") return null;
    const w = ev.metrics[WING];
    return w ? [...w[1]].sort((a, b) => a - b) : null;
  }, [ev]);
}

// Smooth rate of the whole wing (a Gaussian running mean, 0.25 yr wide), in events per day. This is a
// stand-in for a smooth base: it knows the envelope of the wing, but not where each event is.
function smoothRate(times: number[], s: number) {
  const h = 0.25;
  let sum = 0;
  for (const t of times) {
    const u = (s - t) / h;
    if (u > -5 && u < 5) sum += Math.exp(-0.5 * u * u);
  }
  return sum / (h * Math.sqrt(2 * Math.PI)) / YEAR;
}

// History rate at s (events per day): each earlier event adds n/τ · exp(−Δ/τ), Δ in days.
// `inclusive` counts events at exactly s (the leaky ≤ rule).
function historyRate(times: number[], s: number, tau: number, inclusive: boolean) {
  let sum = 0;
  for (const t of times) {
    if (t > s || (!inclusive && t === s)) continue;
    const dd = (s - t) * YEAR;
    if (dd > tau * 12) continue;
    sum += Math.exp(-dd / tau);
  }
  return (N_PRESCRIBED / tau) * sum;
}

const WIN_DAYS = 90;
const fmtS = (s: number) => `${s >= 0 ? "+" : "−"}${Math.abs(s).toFixed(2)} yr`;

/* ── Diagram: a history term on real events (shared cause, triggering, and the leak) ─ */

export function HistoryDiagram({ mode }: { mode: "mechanism" | "leak" }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const times = useWingTimes();
  const [tau, setTau] = useState<Tau>(mode === "leak" ? 2 : 5);
  const [hist, setHist] = useState<"base" | "hist">("hist");
  const [rule, setRule] = useState<"strict" | "leaky">("strict");
  const [start, setStart] = useState(0.5);

  const withHist = mode === "leak" || hist === "hist";
  const inclusive = mode === "leak" && rule === "leaky";
  const end = start + WIN_DAYS / YEAR;

  const model = useMemo(() => {
    if (!times) return null;
    const rate = (s: number, incl: boolean) => {
      const b = smoothRate(times, s);
      return withHist ? (1 - N_PRESCRIBED) * b + historyRate(times, s, tau, incl) : b;
    };
    const inWin = times.filter((t) => t >= start && t < end);
    // The curve: a grid plus each event time, with the value just before and just after each event.
    const grid = range(start, end, 360);
    const pts: [number, number][] = [];
    const ev = new Set(inWin);
    const xs = [...grid, ...inWin].sort((a, b) => a - b);
    for (const x of xs) {
      if (ev.has(x) && withHist) {
        pts.push([x, rate(x, false)]);
        pts.push([x, rate(x, true)]);
      } else pts.push([x, rate(x, false)]);
    }
    const atEvent = inWin.map((t) => rate(t, inclusive));
    const atEventStrict = inWin.map((t) => rate(t, false));
    const atEventLeaky = inWin.map((t) => rate(t, true));
    // Expected count in the window: trapezoid on a fine grid. The ≤ rule changes the rate only at the
    // event instants, so this number is the same for both rules.
    const fine = range(start, end, 1500);
    let comp = 0;
    for (let i = 1; i < fine.length; i++) comp += 0.5 * (rate(fine[i - 1], false) + rate(fine[i], false)) * (fine[i] - fine[i - 1]) * YEAR;
    const sumLog = (v: number[]) => v.reduce((a, r) => a + Math.log(r), 0);
    const ties = inWin.filter((t, i) => i > 0 && t === inWin[i - 1]).length;
    return { pts, inWin, atEvent, comp, strictSum: sumLog(atEventStrict), leakySum: sumLog(atEventLeaky), ties };
  }, [times, start, end, tau, withHist, inclusive]);

  const narrow = W < 560;
  const H = narrow ? 260 : 300;
  const M = { top: 20, right: 16, bottom: 52, left: narrow ? 46 : 56 };
  const xd = lin(0, WIN_DAYS, M.left, W - M.right);
  const xOf = (s: number) => xd((s - start) * YEAR);
  const yMax = model ? Math.max(0.5, ...model.pts.map((p) => p[1])) * 1.08 : 1;
  const y = lin(0, yMax, H - M.bottom, M.top);
  const ticksY = range(0, yMax, 5).slice(0, 4);

  if (!times || !model)
    return (
      <div className="diagram" ref={box}>
        <p className="chart-note">Loading the events…</p>
      </div>
    );

  const curve = pathOf(model.pts.map(([s, v]) => [xOf(s), y(v)]));
  const base = pathOf(range(start, end, 120).map((s) => [xOf(s), y((withHist ? 1 - N_PRESCRIBED : 1) * smoothRate(times, s))]));

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        {mode === "mechanism" ? (
          <Toggle
            label="Model for the rate"
            value={hist}
            onChange={setHist}
            options={[
              { v: "base", label: "Smooth base only" },
              { v: "hist", label: "Base + history" },
            ]}
          />
        ) : (
          <Toggle
            label="Which events count"
            value={rule}
            onChange={setRule}
            options={[
              { v: "strict", label: "sᵢ < s (strictly past)" },
              { v: "leaky", label: "sᵢ ≤ s (leaky)" },
            ]}
          />
        )}
        <Toggle
          label="Timescale of the history term"
          value={String(tau) as `${Tau}`}
          onChange={(v) => setTau(Number(v) as Tau)}
          options={TAUS.map((t) => ({ v: String(t) as `${Tau}`, label: `τ = ${t} d` }))}
        />
      </div>
      <div className="chart-controls">
        <input
          className="diag-range"
          type="range"
          min={-3}
          max={4.5}
          step={0.05}
          value={start}
          aria-label="Start of the 90-day window, in years of s"
          aria-valuetext={fmtS(start)}
          onChange={(e) => setStart(Number(e.target.value))}
        />
        <span className="chart-hint">
          Real event times of {WING}, on the Week 3 clock. Latitude is added up. The history strength n = {N_PRESCRIBED} is prescribed, not fitted.
        </span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="Rate of new groups in a 90-day window of a real wing, with and without a history term">
          {ticksY.map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={C.grid} />
              <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          <text className="axis-title" x={M.left - (narrow ? 40 : 50)} y={M.top - 6}>
            rate, events per day
          </text>
          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--line)" />
          {[0, 30, 60, 90].map((v) => (
            <g key={v} className="axis">
              <line x1={xd(v)} x2={xd(v)} y1={H - M.bottom} y2={H - M.bottom + 5} stroke="var(--line)" />
              <text x={xd(v)} y={H - M.bottom + 17} textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <text className="axis-title" x={W - M.right} y={H - M.bottom + 36} textAnchor="end">
            days after s = {fmtS(start)} →
          </text>

          {/* Event ticks under the axis. */}
          {model.inWin.map((t, i) => (
            <line key={`${t}-${i}`} x1={xOf(t)} x2={xOf(t)} y1={H - M.bottom + 22} y2={H - M.bottom + 28} stroke={C.gold} strokeWidth={1.4} />
          ))}

          <path d={base} fill="none" stroke={C.b} strokeWidth={1.6} strokeDasharray="5 5" opacity={withHist ? 0.9 : 0} />
          <motion.path
            d={curve}
            initial={false}
            animate={{ pathLength: seen || reduce ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : 1.4, ease: EASE }}
            fill="none"
            stroke={C.a}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {/* The rate that each event sees: the value that enters Σ log Λ. */}
          {model.inWin.map((t, i) => (
            <motion.circle
              key={`d${t}-${i}`}
              cx={xOf(t)}
              initial={false}
              animate={{ cy: y(model.atEvent[i]) }}
              transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
              r={3.4}
              fill={inclusive ? C.red : C.gold}
              stroke="#07070b"
              strokeWidth={1.2}
            />
          ))}
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Events in the window</dt>
          <dd>{model.inWin.length}</dd>
        </div>
        <div>
          <dt>Same time as the previous event</dt>
          <dd>{model.ties}</dd>
        </div>
        <div>
          <dt>Expected count ∫Λ ds</dt>
          <dd>{model.comp.toFixed(1)}</dd>
        </div>
        {mode === "leak" ? (
          <>
            <div>
              <dt>Σ log Λ, strictly past</dt>
              <dd>{model.strictSum.toFixed(1)}</dd>
            </div>
            <div>
              <dt>Σ log Λ, leaky</dt>
              <dd className="inf">{model.leakySum.toFixed(1)}</dd>
            </div>
            <div>
              <dt>Gain from the leak</dt>
              <dd className="hot">+{(model.leakySum - model.strictSum).toFixed(1)} nats</dd>
            </div>
          </>
        ) : (
          <div>
            <dt>History strength n</dt>
            <dd className="hot">{withHist ? N_PRESCRIBED.toFixed(2) : "none"}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/* ── Diagram: the latitude factor of the compensator ───────────────────── */

const LAT_MAX = 60;

export function CompensatorDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ell, setEll] = useState<"3" | "10">("10");
  const [bracket, setBracket] = useState<"erf" | "full">("erf");
  const [lat, setLat] = useState(3);
  const l = Number(ell);

  const kept = (erf((LAT_MAX - lat) / (l * Math.SQRT2)) + erf(lat / (l * Math.SQRT2))) / 2;
  const inflation = 1 / kept;

  const narrow = W < 560;
  const H = narrow ? 230 : 260;
  const M = { top: 22, right: 16, bottom: 44, left: 16 };
  const LO = -30;
  const HI = 45;
  const x = lin(LO, HI, M.left, W - M.right);
  const y = lin(0, 1.08, H - M.bottom, M.top);
  const g = (v: number) => Math.exp(-((v - lat) ** 2) / (2 * l * l));
  const vs = range(LO, HI, 300);
  const curve = pathOf(vs.map((v) => [x(v), y(g(v))]));
  const area = (a: number, b: number) => {
    const pts = range(Math.max(a, LO), Math.min(b, HI), 160).map((v): [number, number] => [x(v), y(g(v))]);
    if (pts.length < 2) return "";
    return `${pathOf(pts)}L${pts[pts.length - 1][0]},${y(0)}L${pts[0][0]},${y(0)}Z`;
  };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Latitude width of the channel"
          value={ell}
          onChange={setEll}
          options={[
            { v: "3", label: "ℓ = 3°" },
            { v: "10", label: "ℓ = 10°" },
          ]}
        />
        <Toggle
          label="Latitude factor used"
          value={bracket}
          onChange={setBracket}
          options={[
            { v: "erf", label: "erf pair (exact)" },
            { v: "full", label: "full √(2π) (wrong)" },
          ]}
        />
      </div>
      <div className="chart-controls">
        <input
          className="diag-range"
          type="range"
          min={0}
          max={25}
          step={0.5}
          value={lat}
          aria-label="Latitude of the parent event"
          aria-valuetext={`${lat} degrees`}
          onChange={(e) => setLat(Number(e.target.value))}
        />
        <span className="chart-hint">Drag to move the parent event. The curve is the exact Gaussian of the formula.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="A Gaussian kernel in latitude around a parent event, with the part below the equator outside the domain">
        <rect x={x(LO)} y={M.top - 6} width={x(0) - x(LO)} height={H - M.bottom - M.top + 6} fill="rgba(232,69,44,.07)" />
        <text className="axis-title" x={x(LO) + 6} y={M.top + 8}>
          outside the domain
        </text>
        <motion.path
          d={area(0, LAT_MAX)}
          initial={false}
          animate={{ d: area(0, LAT_MAX) }}
          transition={{ duration: reduce ? 0 : 0.3 }}
          fill="rgba(255,197,107,.22)"
        />
        <motion.path
          d={area(LO, 0)}
          initial={false}
          animate={{ d: area(LO, 0), opacity: bracket === "full" ? 1 : 0.35 }}
          transition={{ duration: reduce ? 0 : 0.3 }}
          fill="rgba(232,69,44,.35)"
        />
        <path d={curve} fill="none" stroke={C.gold} strokeWidth={2} />
        <line x1={x(0)} x2={x(0)} y1={M.top - 6} y2={H - M.bottom} stroke={C.red} strokeDasharray="4 4" />
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} stroke="var(--line)" />
        {[-30, -15, 0, 15, 30, 45].map((v) => (
          <g key={v} className="axis">
            <line x1={x(v)} x2={x(v)} y1={y(0)} y2={y(0) + 5} stroke="var(--line)" />
            <text x={x(v)} y={y(0) + 17} textAnchor="middle">
              {v}°
            </text>
          </g>
        ))}
        <circle cx={x(lat)} cy={y(0)} r={5.5} fill={C.a} stroke="#07070b" strokeWidth={2} />
        <text className="diag-label" x={x(lat)} y={y(1) - 8} textAnchor="middle" style={{ fill: C.a }}>
          parent at {lat}°
        </text>
        <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
          |λ| →
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Mass inside 0° to 60°</dt>
          <dd className="hot">{(kept * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Mass outside the domain</dt>
          <dd>{((1 - kept) * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Compensator of this parent</dt>
          <dd className={bracket === "full" ? "inf" : undefined}>{bracket === "full" ? `${inflation.toFixed(2)} × too large` : "correct"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram: pair counts forwards and backwards ───────────────────────── */

const PAIR_START = 1.0;
const PAIR_DAYS = 30;

export function PairDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const times = useWingTimes();
  const [dir, setDir] = useState<"fwd" | "bwd">("fwd");
  const [delta, setDelta] = useState(3);

  const days = useMemo(() => (times ? times.filter((t) => t >= PAIR_START && t < PAIR_START + PAIR_DAYS / YEAR).map((t) => (t - PAIR_START) * YEAR) : []), [times]);
  // Forward: (earlier i, later j) with 0 < tⱼ − tᵢ < δ. Backward: (later i, earlier j) with 0 < tᵢ − tⱼ < δ.
  const pairs = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < days.length; i++)
      for (let j = 0; j < days.length; j++) {
        const g = days[j] - days[i];
        if (g > 0 && g < delta) out.push([i, j]);
      }
    return out;
  }, [days, delta]);
  const fwd = pairs.length;
  const bwd = pairs.map(([i, j]) => [j, i]).filter(([i, j]) => days[i] - days[j] > 0 && days[i] - days[j] < delta).length;

  const narrow = W < 560;
  const H = narrow ? 220 : 240;
  const M = { top: 16, right: 16, bottom: 44, left: 16 };
  const x = lin(0, PAIR_DAYS, M.left, W - M.right);
  const base = H - M.bottom;

  if (!times)
    return (
      <div className="diagram" ref={box}>
        <p className="chart-note">Loading the events…</p>
      </div>
    );

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Direction of the count"
          value={dir}
          onChange={setDir}
          options={[
            { v: "fwd", label: "Forwards: later event j" },
            { v: "bwd", label: "Backwards: earlier event j" },
          ]}
        />
        <input
          className="diag-range"
          type="range"
          min={0.5}
          max={8}
          step={0.5}
          value={delta}
          aria-label="Largest separation δ, in days"
          aria-valuetext={`${delta} days`}
          onChange={(e) => setDelta(Number(e.target.value))}
        />
        <span className="chart-hint">Real event times of {WING}: 30 days from s = +1.00 yr. δ = {delta} days.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Events on a time line, with an arc for each pair closer than delta. The arrows change direction, but the arcs do not change.">
        <defs>
          <marker id="w6-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={dir === "fwd" ? C.gold : C.b} />
          </marker>
        </defs>
        <line x1={M.left} x2={W - M.right} y1={base} y2={base} stroke="var(--line)" />
        {[0, 10, 20, 30].map((v) => (
          <g key={v} className="axis">
            <line x1={x(v)} x2={x(v)} y1={base} y2={base + 5} stroke="var(--line)" />
            <text x={x(v)} y={base + 17} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <text className="axis-title" x={W - M.right} y={H - 4} textAnchor="end">
          days →
        </text>
        {pairs.map(([i, j]) => {
          const [a, b] = dir === "fwd" ? [i, j] : [j, i];
          const xa = x(days[a]);
          const xb = x(days[b]);
          const hgt = Math.min(base - M.top - 6, 14 + Math.abs(xb - xa) * 0.6);
          const mid = (xa + xb) / 2;
          return (
            <motion.path
              key={`${i}-${j}`}
              d={`M${xa},${base - 4} Q${mid},${base - 4 - 2 * hgt} ${xb},${base - 4}`}
              initial={false}
              animate={{ stroke: dir === "fwd" ? "rgba(255,197,107,.75)" : "rgba(102,198,228,.75)" }}
              transition={{ duration: reduce ? 0 : 0.4 }}
              fill="none"
              strokeWidth={1.3}
              markerEnd="url(#w6-arrow)"
            />
          );
        })}
        {days.map((d, i) => (
          <circle key={i} cx={x(d)} cy={base} r={4} fill={C.a} stroke="#07070b" strokeWidth={1.5} />
        ))}
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Events</dt>
          <dd>{days.length}</dd>
        </div>
        <div>
          <dt>Forward pairs</dt>
          <dd>{fwd}</dd>
        </div>
        <div>
          <dt>Backward pairs</dt>
          <dd>{bwd}</dd>
        </div>
        <div>
          <dt>Difference</dt>
          <dd className="hot">{fwd - bwd}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram: read the clock backwards (schematic) ─────────────────────── */

// One parent and three children, in days. The base is flat, so it is the same in both directions.
const REV_T = 12;
const REV_EVENTS = [{ t: 1.5, kind: "parent" }, { t: 4, kind: "child" }, { t: 6.5, kind: "child" }, { t: 8, kind: "child" }] as const;
const REV_BASE = 0.15;
const REV_K = 0.5; // offspring per event, prescribed
const REV_TAU = 3;

export function ReverseDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [dir, setDir] = useState<"fwd" | "bwd">("fwd");

  const ev = REV_EVENTS.map((e) => ({ ...e, t: dir === "fwd" ? e.t : REV_T - e.t }));
  const rate = (s: number) => REV_BASE + ev.reduce((a, e) => (e.t < s ? a + (REV_K / REV_TAU) * Math.exp(-(s - e.t) / REV_TAU) : a), 0);
  const both = (d: "fwd" | "bwd") => {
    const es = REV_EVENTS.map((e) => (d === "fwd" ? e.t : REV_T - e.t));
    return es.reduce((a, t) => a + Math.log(REV_BASE + es.reduce((b, u) => (u < t ? b + (REV_K / REV_TAU) * Math.exp(-(t - u) / REV_TAU) : b), 0)), 0);
  };
  const fw = both("fwd");
  const bw = both("bwd");

  const narrow = W < 560;
  const H = narrow ? 220 : 240;
  const M = { top: 18, right: 16, bottom: 44, left: narrow ? 40 : 48 };
  const x = lin(0, REV_T, M.left, W - M.right);
  const y = lin(0, 0.42, H - M.bottom, M.top);
  const xs = [...range(0, REV_T, 300), ...ev.map((e) => e.t)].sort((a, b) => a - b);
  const pts: [number, number][] = [];
  for (const s of xs) {
    pts.push([x(s), y(rate(s))]);
    if (ev.some((e) => e.t === s)) pts.push([x(s), y(rate(s + 1e-9))]);
  }
  const d = pathOf(pts);

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Direction of the clock"
          value={dir}
          onChange={setDir}
          options={[
            { v: "fwd", label: "Forwards" },
            { v: "bwd", label: "Backwards" },
          ]}
        />
        <span className="chart-hint">Schematic. The base is flat. The history strength is prescribed.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="A parent event and three children, with the history rate read forwards or backwards in time">
        {[0.1, 0.2, 0.3, 0.4].map((v) => (
          <g key={v} className="axis">
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={C.grid} />
            <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
              {v.toFixed(1)}
            </text>
          </g>
        ))}
        <line x1={M.left} x2={W - M.right} y1={y(REV_BASE)} y2={y(REV_BASE)} stroke={C.b} strokeDasharray="5 5" />
        <motion.path d={d} initial={false} animate={{ d }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} fill="none" stroke={C.a} strokeWidth={2} />
        <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--line)" />
        {REV_EVENTS.map((e, i) => {
          const t = dir === "fwd" ? e.t : REV_T - e.t;
          const v = rate(t);
          return (
            <g key={i}>
              <motion.circle initial={false} animate={{ cx: x(t), cy: y(v) }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} r={5} fill={e.kind === "parent" ? C.violet : C.gold} stroke="#07070b" strokeWidth={1.5} />
              <motion.text
                className="diag-label"
                initial={false}
                animate={{ x: x(t) }}
                transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
                y={H - M.bottom + 18}
                textAnchor="middle"
                style={{ fill: e.kind === "parent" ? C.violet : C.gold, fontSize: 12 }}
              >
                {e.kind === "parent" ? "parent" : "child"}
              </motion.text>
            </g>
          );
        })}
        <text className="axis-title" x={W - M.right} y={H - 4} textAnchor="end">
          {dir === "fwd" ? "time →" : "reversed time →"}
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Σ log Λ, forwards</dt>
          <dd className={dir === "fwd" ? "hot" : undefined}>{fw.toFixed(3)}</dd>
        </div>
        <div>
          <dt>Σ log Λ, backwards</dt>
          <dd className={dir === "bwd" ? "hot" : undefined}>{bw.toFixed(3)}</dd>
        </div>
        <div>
          <dt>Forwards − backwards</dt>
          <dd>{(fw - bw).toFixed(3)}</dd>
        </div>
      </dl>
    </div>
  );
}
