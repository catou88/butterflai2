import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { useJson } from "../data/load";
import { loadYear } from "./sunClock";

// Diagrams for the Week 1 steps. Three are schematic (the clock of each wing, the amplitude of a wing, and
// the negative log-likelihood): their shapes are illustrative, not catalog values. The staircase diagram
// (step 9) uses real catalog data.

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { a: "var(--north)", b: "var(--south)", ink: "var(--ink)", muted: "var(--muted)", grid: "#1d1a26", gold: "var(--gold)" };

// Linear map from [d0, d1] to [r0, r1].
const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

// Deterministic noise, so the picture is the same on every visit.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Draw the lines once, when the diagram comes into view.
function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  return [ref, seen] as const;
}

/* ── Step 2: one clock per wing ─────────────────────────────────────────── */

interface Wing {
  name: string;
  color: string;
  t0: number; // calendar time of the 15° crossing, in years on the schematic axis
  s0: number; // first s of the wing
  s1: number; // last s of the wing
  b: number; // decay time of the mean latitude
}

const WINGS: Wing[] = [
  { name: "cycle n", color: C.a, t0: 4, s0: -4, s1: 8, b: 5 },
  { name: "cycle n + 1", color: C.b, t0: 14.5, s0: -4.5, s1: 9.5, b: 5.6 },
];

const meanLat = (w: Wing, s: number) => 15 * Math.exp(-s / w.b);

export function ClockDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [mode, setMode] = useState<"t" | "s">("t");
  const touched = useRef(false);

  // Show the shift once, without a click, a short time after the diagram comes into view.
  useEffect(() => {
    if (!seen || reduce) return;
    const id = window.setTimeout(() => !touched.current && setMode("s"), 1800);
    return () => window.clearTimeout(id);
  }, [seen, reduce]);

  const narrow = W < 560;
  const H = narrow ? 260 : 300;
  const M = { top: 18, right: 16, bottom: 70, left: narrow ? 40 : 48 };
  const y = lin(0, 36, H - M.bottom, M.top);
  const xt = lin(-1, 25, M.left, W - M.right);
  const xs = lin(-6, 11, M.left, W - M.right);
  const x = (w: Wing, s: number) => (mode === "t" ? xt(s + w.t0) : xs(s));
  const barY = (i: number) => H - M.bottom + 30 + i * 12;

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Time axis for the wings"
          value={mode}
          onChange={(v) => {
            touched.current = true;
            setMode(v);
          }}
          options={[
            { v: "t", label: "Calendar time t" },
            { v: "s", label: "Wing clock s" },
          ]}
        />
        <span className="chart-hint">Schematic. The shapes are illustrative.</span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="Two wings on calendar time, then shifted so that each crosses 15 degrees at s equal to zero">
          {[0, 15, 30].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={v === 15 ? "rgba(255,197,107,.45)" : C.grid} strokeDasharray={v === 15 ? "5 5" : undefined} />
              <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
                {v}°
              </text>
            </g>
          ))}
          <text className="axis-title" x={W - M.right} y={y(15) - 7} textAnchor="end">
            mean latitude = 15°
          </text>

          {WINGS.map((w, i) => {
            const ss = range(w.s0, w.s1, 60);
            const d = pathOf(ss.map((s) => [x(w, s), y(meanLat(w, s))]));
            return (
              <g key={w.name}>
                <motion.path
                  d={d}
                  initial={false}
                  animate={{ d, pathLength: seen || reduce ? 1 : 0 }}
                  transition={{ d: { duration: reduce ? 0 : 1.1, ease: EASE }, pathLength: { duration: 1.2, delay: i * 0.25, ease: EASE } }}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
                <motion.circle animate={{ cx: x(w, 0) }} transition={{ duration: reduce ? 0 : 1.1, ease: EASE }} cy={y(15)} r={5} fill={w.color} stroke="#07070b" strokeWidth={2} />
                {/* The span of the wing. It moves, but it keeps its length. */}
                <motion.line
                  animate={{ x1: x(w, w.s0), x2: x(w, w.s1) }}
                  transition={{ duration: reduce ? 0 : 1.1, ease: EASE }}
                  y1={barY(i)}
                  y2={barY(i)}
                  stroke={w.color}
                  strokeWidth={4}
                  strokeLinecap="round"
                  opacity={0.75}
                />
                <motion.text
                  className="axis-title"
                  animate={{ x: x(w, w.s1) + 8 }}
                  transition={{ duration: reduce ? 0 : 1.1, ease: EASE }}
                  y={barY(i) + 4}
                  style={{ fill: w.color }}
                >
                  {w.name}
                </motion.text>
                <motion.text
                  className="diag-label"
                  animate={{ x: x(w, 0), opacity: mode === "t" ? 1 : 0 }}
                  transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
                  y={y(15) + 22}
                  textAnchor="middle"
                  style={{ fill: w.color }}
                >
                  t₀
                </motion.text>
              </g>
            );
          })}

          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--line)" />
          <motion.g animate={{ opacity: mode === "s" ? 1 : 0 }} transition={{ duration: 0.5 }} className="axis">
            {[-4, 0, 4, 8].map((v) => (
              <g key={v}>
                <line x1={xs(v)} x2={xs(v)} y1={H - M.bottom} y2={H - M.bottom + 5} stroke="var(--line)" />
                <text x={xs(v)} y={H - M.bottom + 17} textAnchor="middle" style={v === 0 ? { fill: "var(--gold)" } : undefined}>
                  {v === 0 ? "s = 0" : v}
                </text>
              </g>
            ))}
          </motion.g>
          <motion.text className="axis-title" animate={{ opacity: mode === "t" ? 1 : 0 }} transition={{ duration: 0.5 }} x={M.left} y={H - M.bottom + 17}>
            calendar time t →
          </motion.text>
        </svg>
      </div>
    </div>
  );
}

/* ── Step 3: amplitude of a wing ────────────────────────────────────────── */

// Envelope of the total area for one wing, peak 1 at s = 1.
const envelope = (s: number) => {
  const u = s + 4;
  if (u <= 0) return 0;
  const k = 1.75;
  return Math.pow(u / (k * 2), 2) * Math.exp(2 - u / k);
};

export function AmplitudeDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [rows, setRows] = useState<"group" | "daily">("group");

  const narrow = W < 560;
  const H = narrow ? 270 : 310;
  const M = { top: 22, right: narrow ? 110 : 150, bottom: 40, left: narrow ? 40 : 52 };
  const xs = lin(-4, 11, M.left, W - M.right);
  const scale = rows === "daily" ? 5 : 1;

  // Two wings: a weak one (A ≈ 0.08) and a strong one (A ≈ 0.32). Heights are relative to the strong
  // wing counted correctly; the daily-row view is five times taller and is clipped at the top.
  const series = useMemo(() => {
    const ss = range(-4, 11, 181);
    return [
      { key: "weak", a: 0.08, color: C.b, h: 0.25, seed: 7 },
      { key: "strong", a: 0.32, color: C.a, h: 1, seed: 29 },
    ].map((w) => {
      const r = rng(w.seed);
      const raw = ss.map((s) => Math.max(0, w.h * envelope(s) * (1 + (r() - 0.5) * 0.7) + (r() - 0.5) * 0.04 * w.h));
      const half = 12;
      const smooth = raw.map((_, i) => {
        const win = raw.slice(Math.max(0, i - half), i + half + 1);
        return win.reduce((a, b) => a + b, 0) / win.length;
      });
      let k = 0;
      smooth.forEach((v, i) => {
        if (v > smooth[k]) k = i;
      });
      return { ...w, ss, raw, smooth, peak: k };
    });
  }, []);

  const strong = series[1];
  const peakUnit = strong.smooth[strong.peak];
  // The vertical scale grows with the daily-row view, so the larger curves still fit. The correct curves
  // stay as faint dashed lines for comparison.
  const top = 1.35 * scale;
  const y = (v: number) => lin(0, top, H - M.bottom, M.top)(v * scale);
  const yTrue = (v: number) => lin(0, top, H - M.bottom, M.top)(v);

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Rows used for the area"
          value={rows}
          onChange={setRows}
          options={[
            { v: "group", label: "Each group once" },
            { v: "daily", label: "Every daily row" },
          ]}
        />
        <span className="chart-hint">Schematic. The shapes are illustrative.</span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="Total sunspot area of a weak and a strong wing, smoothed, with the peak of each marked">
          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--line)" />
          <text className="axis-title" x={M.left} y={H - M.bottom + 22}>
            time in the wing →
          </text>
          <text className="axis-title" x={M.left - 40} y={M.top - 8}>
            A = smoothed area / A_REF
          </text>
          {/* Grid in units of A. One unit of the drawing is the peak of the strong wing, A ≈ 0.32. */}
          {(rows === "daily" ? [0.5, 1, 1.5] : [0.1, 0.2, 0.3]).map((a) => {
            const yy = yTrue((a / 0.32) * peakUnit);
            return (
              <g key={`${rows}${a}`} className="axis">
                <line x1={M.left} x2={W - M.right} y1={yy} y2={yy} stroke={C.grid} />
                <text x={M.left - 8} y={yy + 4} textAnchor="end">
                  {a.toFixed(1)}
                </text>
              </g>
            );
          })}
          {series.map((w, i) => {
            const raw = pathOf(w.ss.map((s, j) => [xs(s), y(w.raw[j])]));
            const sm = pathOf(w.ss.map((s, j) => [xs(s), y(w.smooth[j])]));
            const px = xs(w.ss[w.peak]);
            const py = y(w.smooth[w.peak]);
            const truth = pathOf(w.ss.map((s, j) => [xs(s), yTrue(w.smooth[j])]));
            return (
              <g key={w.key}>
                <motion.path
                  d={truth}
                  initial={false}
                  animate={{ d: truth, opacity: rows === "daily" ? 0.85 : 0 }}
                  transition={{ duration: reduce ? 0 : 0.8, ease: EASE }}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                />
                <motion.path
                  d={raw}
                  initial={false}
                  animate={{ d: raw, pathLength: seen || reduce ? 1 : 0 }}
                  transition={{ d: { duration: reduce ? 0 : 0.8, ease: EASE }, pathLength: { duration: 1.4, delay: i * 0.2 } }}
                  fill="none"
                  stroke={w.color}
                  strokeOpacity={0.3}
                  strokeWidth={1}
                />
                <motion.path
                  d={sm}
                  initial={false}
                  animate={{ d: sm, pathLength: seen || reduce ? 1 : 0 }}
                  transition={{ d: { duration: reduce ? 0 : 0.8, ease: EASE }, pathLength: { duration: 1.2, delay: 0.6 + i * 0.2 } }}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={2.6}
                />
                <motion.g initial={false} animate={{ opacity: seen || reduce ? 1 : 0 }} transition={{ delay: reduce ? 0 : 1.6 + i * 0.2, duration: 0.5 }}>
                  <motion.line animate={{ y1: py, y2: py }} transition={{ duration: reduce ? 0 : 0.8, ease: EASE }} x1={px} x2={W - M.right + 6} stroke={w.color} strokeDasharray="3 4" />
                  <motion.circle animate={{ cy: py }} transition={{ duration: reduce ? 0 : 0.8, ease: EASE }} cx={px} r={5} fill={w.color} stroke="#07070b" strokeWidth={2} />
                  <motion.text className="diag-label" animate={{ y: py + 4 }} transition={{ duration: reduce ? 0 : 0.8, ease: EASE }} x={W - M.right + 12} style={{ fill: w.color }}>
                    {rows === "daily" ? `A ≈ ${(w.a * 5).toFixed(1)}, 5 × too large` : `A ≈ ${w.a.toFixed(2)}`}
                  </motion.text>
                </motion.g>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/* ── Step 5: negative log-likelihood ────────────────────────────────────── */

// A schematic 1.0 model, in the same form as step 4: mean path μ(s), width σ(μ), and a hard gate at the
// cap μ₀. The numbers are illustrative.
const CAP = 28;
const muOf = (s: number) => 15 * Math.exp(-s / 5);
const sigmaOf = (mu: number) => 3 + 0.12 * mu;
const S_GATE = -5 * Math.log(CAP / 15); // the time at which μ(s) falls below the cap
const gateOpen = (s: number) => muOf(s) <= CAP;
const density = (lat: number, s: number) => {
  if (!gateOpen(s)) return 0;
  const mu = muOf(s);
  const sg = sigmaOf(mu);
  return Math.exp(-((lat - mu) ** 2) / (2 * sg * sg)) / (sg * Math.sqrt(2 * Math.PI));
};
const S_MIN = -5;
const S_MAX = 9;
const LAT_MAX = 40;
const P_MAX = 0.14;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
// Fixed times at which the model is cut. The first one is in the closed-gate strip.
const SLICES = [-4, -1.5, 1, 3.5, 6];

// Schematic groups around the model, including a few early ones where the gate is closed.
const GROUPS: [number, number][] = (() => {
  const r = rng(11);
  const out: [number, number][] = [];
  for (let i = 0; i < 170; i++) {
    const s = S_MIN + 0.3 + r() * (S_MAX - S_MIN - 0.6);
    const mu = Math.min(muOf(s), 33);
    const g = (r() + r() + r() - 1.5) * 1.6;
    out.push([s, clamp(mu + g * sigmaOf(mu), 1, LAT_MAX - 2)]);
  }
  return out;
})();

export function NllDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [k, setK] = useState(2);
  const s = SLICES[k];
  const [lat, setLat] = useState(17);
  const drag = useRef<"s" | "lat" | null>(null);

  // Both panels are in one picture, so a line can join the two views of the same event.
  const narrow = W < 680;
  const gap = narrow ? 36 : 56;
  const H = 290;
  const wA = narrow ? W : Math.round((W - gap) * 0.48);
  const wB = narrow ? W : W - wA - gap;
  const bx = narrow ? 0 : wA + gap; // offset of the right panel
  const by = narrow ? H + gap : 0;
  const totalH = narrow ? 2 * H + gap : H;
  const M = { top: 40, right: 14, bottom: 46, left: 40 };

  const xT = lin(S_MIN, S_MAX, M.left, wA - M.right);
  const yL = lin(0, LAT_MAX, H - M.bottom, M.top);
  const xL = lin(0, LAT_MAX, bx + M.left, bx + wB - M.right);
  const yP = lin(0, P_MAX, by + H - M.bottom, by + M.top);

  const open = gateOpen(s);
  const mu = muOf(s);
  const sg = sigmaOf(mu);
  const p = density(lat, s);
  const cost = p > 0 ? -Math.log(p) : Infinity;
  const hot = open ? "var(--gold)" : "var(--halpha)";

  const sRange = range(S_MIN, S_MAX, 90);
  const meanPath = pathOf(sRange.map((v) => [xT(v), yL(Math.min(muOf(v), LAT_MAX + 4))]));
  const band = (() => {
    const up = sRange.map((v): [number, number] => [xT(v), yL(clamp(muOf(v) + sigmaOf(muOf(v)), 0, LAT_MAX + 4))]);
    const lo = sRange.map((v): [number, number] => [xT(v), yL(clamp(muOf(v) - sigmaOf(muOf(v)), 0, LAT_MAX + 4))]).reverse();
    return `${pathOf(up)}L${pathOf(lo).slice(1)}Z`;
  })();

  // The density at time s: sideways on the slice (left), upright (right). Same curve, same colour.
  const latRange = range(0, LAT_MAX, 121);
  const spacing = xT(SLICES[1]) - xT(SLICES[0]);
  const bulge = spacing * 0.7;
  const sideAt = (t: number) => (v: number) => xT(t) + (density(v, t) / P_MAX) * bulge;
  const sideX = sideAt(s);
  const curve = pathOf(latRange.map((v) => [xL(v), yP(density(v, s))]));

  // The event: one point on each view of the curve.
  const ax = sideX(lat);
  const ay = yL(lat);
  const bxp = xL(lat);
  const byp = yP(p);
  const link = narrow
    ? `M${ax},${ay} C${ax + 60},${ay + 140} ${bxp},${byp - 160} ${bxp},${byp - 12}`
    : `M${ax + 8},${ay} C${(ax + bxp) / 2},${ay} ${(ax + bxp) / 2},${byp} ${bxp - 12},${byp}`;

  // Pointer drag: the left panel moves the slice in time; the right panel moves the latitude.
  const local = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const apply = (which: "s" | "lat", px: number) => {
    if (which === "s") {
      // Select the slice nearest to the pointer.
      const t = lin(M.left, wA - M.right, S_MIN, S_MAX)(px);
      let best = 0;
      SLICES.forEach((v, i) => {
        if (Math.abs(v - t) < Math.abs(SLICES[best] - t)) best = i;
      });
      setK(best);
    }
    else setLat(clamp(lin(bx + M.left, bx + wB - M.right, 0, LAT_MAX)(px), 0, LAT_MAX));
  };
  const keys = (which: "s" | "lat") => (e: React.KeyboardEvent) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    if (which === "s") setK((v) => clamp(v + dir, 0, SLICES.length - 1));
    else setLat((v) => clamp(v + dir * 0.5, 0, LAT_MAX));
  };

  const fmtP = (v: number) => (v === 0 ? "0" : v < 0.001 ? v.toExponential(1) : v.toFixed(3));

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <span className="chart-hint">Schematic. The model has the same form as step 4, with illustrative values.</span>
      </div>
      <div ref={ref}>
        <svg
          width={W}
          height={totalH}
          className="diag-drag"
          role="img"
          aria-label="Left: the 1.0 model with a slice at one time. Right: the same slice as a density. A line joins the event in the two views."
          onPointerDown={(e) => {
            const [px, py] = local(e);
            const which = (narrow ? py < H : px < wA) ? "s" : "lat";
            drag.current = which;
            e.currentTarget.setPointerCapture(e.pointerId);
            apply(which, px);
          }}
          onPointerMove={(e) => drag.current === "lat" && apply("lat", local(e)[0])}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <defs>
            <clipPath id="nll-plot">
              <rect x={M.left} y={M.top} width={wA - M.left - M.right} height={H - M.bottom - M.top} />
            </clipPath>
          </defs>

          {/* Left: the 1.0 model of step 4. */}
          <text className="axis-title" x={M.left} y={14}>
            {narrow ? "1 · The 1.0 model. Click a slice." : "1 · The 1.0 model of step 4, cut at five times s. Click a slice."}
          </text>
          <rect x={xT(S_MIN)} y={M.top} width={xT(S_GATE) - xT(S_MIN)} height={H - M.bottom - M.top} fill="rgba(102,198,228,.09)" />
          <text className="axis-title" x={xT(S_MIN) + 5} y={M.top + 15} style={{ fill: "var(--south)" }}>
            gate closed
          </text>
          {[0, 15, 30].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={wA - M.right} y1={yL(v)} y2={yL(v)} stroke={C.grid} />
              <text x={M.left - 8} y={yL(v) + 4} textAnchor="end">
                {v}°
              </text>
            </g>
          ))}
          {GROUPS.map(([gs, gl], i) => (
            <circle key={i} cx={xT(gs)} cy={yL(gl)} r={1.6} fill={gateOpen(gs) ? "rgba(241,233,218,.3)" : "var(--halpha)"} />
          ))}
          <g clipPath="url(#nll-plot)">
            <path d={band} fill="rgba(255,154,60,.12)" />
            <motion.path d={meanPath} fill="none" stroke={C.a} strokeWidth={2} initial={false} animate={{ pathLength: seen || reduce ? 1 : 0 }} transition={{ duration: 1.1, ease: EASE }} />
          </g>
          {SLICES.map((t, i) => {
            const on = i === k;
            const isOpen = gateOpen(t);
            const sx = sideAt(t);
            const d = pathOf(latRange.map((v) => [sx(v), yL(v)]));
            return (
              <g key={t} className="diag-slice" opacity={on ? 1 : 0.55}>
                <line x1={xT(t)} x2={xT(t)} y1={M.top} y2={H - M.bottom} stroke={isOpen ? "var(--gold)" : C.b} strokeWidth={on ? 1.8 : 1} strokeOpacity={on ? 1 : 0.6} />
                {isOpen ? (
                  <>
                    <path d={`${d}L${xT(t)},${yL(LAT_MAX)}L${xT(t)},${yL(0)}Z`} fill={on ? "rgba(255,197,107,.24)" : "rgba(255,197,107,.06)"} />
                    <path d={d} fill="none" stroke="var(--gold)" strokeWidth={on ? 2.6 : 1.3} />
                    {/* The peak of the curve is at the mean μ(s) of this slice: a dot where the slice meets
                        the mean line, and a dashed line across to the peak. The curve bulges sideways by
                        density, not by time, so the peak is not on the mean line to its right. */}
                    <line x1={xT(t)} x2={sx(muOf(t))} y1={yL(muOf(t))} y2={yL(muOf(t))} stroke={C.a} strokeWidth={1.2} strokeDasharray="3 3" />
                    <circle cx={xT(t)} cy={yL(muOf(t))} r={on ? 4.5 : 3.5} fill={C.a} stroke="#07070b" strokeWidth={1.5} />
                  </>
                ) : (
                  <text className="axis-title" x={xT(t) + 5} y={yL(4)} style={{ fill: "var(--south)" }}>
                    p = 0
                  </text>
                )}
                <text className="axis-title" x={xT(t)} y={M.top - 6} textAnchor="middle" style={{ fill: on ? "var(--gold)" : "var(--muted)" }}>
                  s = {t}
                </text>
              </g>
            );
          })}
          <line x1={xT(s)} x2={ax} y1={ay} y2={ay} stroke={hot} strokeWidth={2} />
          <circle cx={ax} cy={ay} r={7} fill={hot} stroke="#07070b" strokeWidth={2} />
          <g
            className="diag-handle"
            role="slider"
            tabIndex={0}
            aria-label="Selected slice"
            aria-valuemin={SLICES[0]}
            aria-valuemax={SLICES[SLICES.length - 1]}
            aria-valuenow={s}
            aria-valuetext={`s = ${s}`}
            onKeyDown={keys("s")}
          >
            <rect x={xT(s) - 9} y={H - M.bottom - 9} width={18} height={18} rx={9} fill={hot} stroke="#07070b" strokeWidth={2} />
          </g>
          <g className="axis">
            {[-4, 0, 4, 8].map((v) => (
              <text key={v} x={xT(v)} y={H - M.bottom + 26} textAnchor="middle">
                {v}
              </text>
            ))}
          </g>
          <text className="axis-title" x={wA - M.right} y={H - 4} textAnchor="end">
            s, years →
          </text>

          {/* The join: the same event in both views. */}
          <path d={link} fill="none" stroke={hot} strokeWidth={1.5} strokeDasharray="4 5" opacity={0.85} />

          {/* Right: the same slice, upright. */}
          <text className="axis-title" x={bx + M.left} y={by + 14}>
            {open
              ? narrow
                ? "2 · Same slice, upright. Drag the dot."
                : "2 · The same slice, upright: p(|λ| | A, s). Drag along the curve."
              : narrow
                ? "2 · Gate closed: p = 0."
                : "2 · The same slice: gate closed, p = 0 at every latitude."}
          </text>
          {!open && <rect x={bx + M.left} y={by + M.top} width={wB - M.left - M.right} height={H - M.bottom - M.top} fill="rgba(102,198,228,.09)" />}
          {open && <path d={`${curve}L${xL(LAT_MAX)},${yP(0)}L${xL(0)},${yP(0)}Z`} fill="rgba(255,197,107,.16)" />}
          <path d={curve} fill="none" stroke={open ? "var(--gold)" : C.b} strokeWidth={2.4} />
          <line x1={bx + M.left} x2={bx + wB - M.right} y1={yP(0)} y2={yP(0)} stroke="var(--line)" />
          {open && <line x1={bxp} x2={bxp} y1={yP(0)} y2={byp} stroke={hot} strokeWidth={2} />}
          <g
            className="diag-handle"
            role="slider"
            tabIndex={0}
            aria-label="Latitude of the event"
            aria-valuemin={0}
            aria-valuemax={LAT_MAX}
            aria-valuenow={Number(lat.toFixed(1))}
            onKeyDown={keys("lat")}
          >
            <circle cx={bxp} cy={byp} r={9} fill={hot} stroke="#07070b" strokeWidth={2} />
          </g>
          <text className="diag-label" x={bxp} y={byp - 16} textAnchor="middle" style={{ fill: hot }}>
            {open ? `|λ| = ${lat.toFixed(0)}°` : "−log 0 = ∞"}
          </text>
          <g className="axis">
            {[0, 15, 30].map((v) => (
              <text key={v} x={xL(v)} y={yP(0) + 18} textAnchor="middle">
                {v}°
              </text>
            ))}
          </g>
          <text className="axis-title" x={bx + wB - M.right} y={by + H - 4} textAnchor="end">
            |λ| →
          </text>
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Time s</dt>
          <dd>{s.toFixed(2)} yr</dd>
        </div>
        <div>
          <dt>Mean μ(s)</dt>
          <dd>{mu.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Width σ</dt>
          <dd>{sg.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Gate</dt>
          <dd className={open ? undefined : "inf"}>{open ? "open" : "closed"}</dd>
        </div>
        <div>
          <dt>Latitude |λ|</dt>
          <dd>{lat.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Density p</dt>
          <dd>{fmtP(p)}</dd>
        </div>
        <div>
          <dt>Cost −log p</dt>
          <dd className={Number.isFinite(cost) ? "hot" : "inf"}>{Number.isFinite(cost) ? `${cost.toFixed(2)} nats` : "∞"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Step 9: groups appear, the staircase steps up ──────────────────────── */

// Real data: the north wing of cycle 23, from the event table (butterfly.json), and the position of each
// group on its first day, from the daily rows (sun/YYYY.json). The window is 60 days near the peak of
// the wing, so that each step is visible. The disk is drawn with the Sun's axis upright (B₀ = 0).

const WING_CYCLE = 23;
const WIN_START = 2001.69; // decimal year
const WIN_DAYS = 60;
const MS_PER_WIN_DAY = 190; // playback speed
const DAY_YR = 1 / 365.25;

interface Butterfly {
  t: number[];
  lat: number[];
  cycle: number[];
}

// Decimal year of a replay day (days since 1 Jan 1878, UTC), the same convention as the event table.
function decYear(day: number) {
  const ms = Date.UTC(1878, 0, 1) + day * 86_400_000;
  const y = new Date(ms).getUTCFullYear();
  return y + (ms - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
}
function dateOfYear(t: number) {
  const y = Math.floor(t);
  return new Date(Date.UTC(y, 0, 1) + (t - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)));
}
const fmtDay = (t: number) => dateOfYear(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtShort = (t: number) => dateOfYear(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

interface Ev {
  t: number; // decimal year
  d: number; // days since the start of the window
  lat: number;
  cmd: number | null; // central-meridian distance on the first day; null if no daily row matches
}

export function StaircaseDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const bf = useJson<Butterfly>(1, "butterfly.json");
  const [rows, setRows] = useState<[string, [number, number, number, number][]][] | null>(null);
  const [day, setDay] = useState(reduce ? WIN_DAYS : 0);
  const [playing, setPlaying] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    let live = true;
    loadYear(Math.floor(WIN_START)).then(
      (r) => live && setRows(r),
      () => live && setRows([]),
    );
    return () => {
      live = false;
    };
  }, []);

  // The whole wing, the events in the window, and the count before the window.
  const data = useMemo(() => {
    if (bf.status !== "ready") return null;
    const { t, lat, cycle } = bf.metrics;
    const wing: { t: number; lat: number }[] = [];
    for (let i = 0; i < t.length; i++) if (cycle[i] === WING_CYCLE && lat[i] > 0) wing.push({ t: t[i], lat: lat[i] });
    wing.sort((a, b) => a.t - b.t);
    const end = WIN_START + WIN_DAYS * DAY_YR;
    const first = (rows ?? []).map(([, r]) => r[0]).map(([d, la, cmd]) => ({ t: decYear(d), la, cmd }));
    const win: Ev[] = wing
      .filter((e) => e.t >= WIN_START && e.t < end)
      .map((e) => {
        const m = first.find((f) => Math.abs(f.t - e.t) < 2e-4 && Math.abs(f.la - e.lat) < 0.06);
        return { t: e.t, d: (e.t - WIN_START) / DAY_YR, lat: e.lat, cmd: m ? m.cmd : null };
      });
    const before = wing.filter((e) => e.t < WIN_START).length;
    return { wing, win, before };
  }, [bf, rows]);

  // Play once when the diagram comes into view.
  useEffect(() => {
    if (!seen || reduce || started.current || !data || !rows) return;
    started.current = true;
    setDay(0);
    setPlaying(true);
  }, [seen, reduce, data, rows]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / MS_PER_WIN_DAY;
      last = now;
      let stop = false;
      setDay((d) => {
        const n = d + dt;
        if (n >= WIN_DAYS) stop = true;
        return Math.min(WIN_DAYS, n);
      });
      if (stop) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const wide = W >= 720;
  const D = wide ? 250 : Math.min(W, 260); // disk box
  const RW = wide ? W - D - 40 : W; // width of the staircase panels
  const R = D / 2 - 14;

  if (!data) {
    return (
      <div className="diagram" ref={box}>
        <p className="chart-hint">{bf.status === "error" ? "The event table did not load." : "Loading the event table…"}</p>
      </div>
    );
  }

  const { wing, win, before } = data;
  const shown = win.filter((e) => e.d <= day);
  const n = shown.length;
  const lastE = shown[n - 1];
  const prevE = shown[n - 2];
  const gapDays = lastE && prevE ? lastE.d - prevE.d : null;
  const fresh = (e: Ev) => day - e.d < 2.5; // drawn bright for two and a half days after it appears

  // Panel 1: the window.
  const H1 = 230;
  const M1 = { top: 30, right: 14, bottom: 40, left: 46 };
  const xw = lin(0, WIN_DAYS, M1.left, RW - M1.right);
  const yw = lin(before, before + win.length, H1 - M1.bottom, M1.top);
  let d1 = `M${xw(0)},${yw(before)}`;
  shown.forEach((e, i) => {
    d1 += `H${xw(e.d).toFixed(1)}V${yw(before + i + 1).toFixed(1)}`;
  });
  d1 += `H${xw(day).toFixed(1)}`;
  const tickDays = RW < 480 ? [0, 30, 60] : [0, 15, 30, 45, 60];

  // Panel 2: the whole wing, with the window marked.
  const H2 = 120;
  const M2 = { top: 26, right: 14, bottom: 28, left: 46 };
  const t0 = wing[0].t;
  const t1 = wing[wing.length - 1].t;
  const xa = lin(t0, t1, M2.left, RW - M2.right);
  const ya = lin(0, wing.length, H2 - M2.bottom, M2.top);
  const d2 = pathOf(wing.flatMap((e, i) => [[xa(e.t), ya(i)], [xa(e.t), ya(i + 1)]] as [number, number][]));
  const nowT = WIN_START + day * DAY_YR;
  const years = range(Math.ceil(t0), Math.floor(t1), Math.floor(t1) - Math.ceil(t0) + 1).filter((y) => y % 2 === 0);

  const toggle = () => {
    if (playing) setPlaying(false);
    else {
      if (day >= WIN_DAYS) setDay(0);
      setPlaying(true);
    }
  };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <button type="button" className="diag-btn" onClick={toggle} aria-label={playing ? "Pause" : day >= WIN_DAYS ? "Play again" : "Play"}>
          {playing ? "❚❚ Pause" : day >= WIN_DAYS ? "↺ Play again" : "▶ Play"}
        </button>
        <input
          className="diag-range"
          type="range"
          min={0}
          max={WIN_DAYS}
          step={0.25}
          value={day}
          aria-label="Day in the window"
          aria-valuetext={fmtDay(nowT)}
          onChange={(e) => {
            setPlaying(false);
            setDay(Number(e.target.value));
          }}
        />
        <span className="chart-hint">Real data: the north wing of cycle {WING_CYCLE}.</span>
      </div>

      <div ref={ref} className="stair-grid" style={{ gridTemplateColumns: wide ? `${D}px minmax(0, 1fr)` : "1fr" }}>
        <svg width={D} height={D + 24} role="img" aria-label="The Sun, with each group of the north wing drawn where it was first seen" style={{ justifySelf: "center" }}>
          <defs>
            <radialGradient id="stair-sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#3a2414" />
              <stop offset="85%" stopColor="#231509" />
              <stop offset="100%" stopColor="#140b05" />
            </radialGradient>
          </defs>
          <g transform={`translate(${D / 2},${D / 2 + 6})`}>
            <circle r={R} fill="url(#stair-sun)" stroke="rgba(255,197,107,.35)" />
            {[-30, -15, 0, 15, 30].map((la) => (
              <line
                key={la}
                x1={-R * Math.cos(la * (Math.PI / 180))}
                x2={R * Math.cos(la * (Math.PI / 180))}
                y1={-R * Math.sin(la * (Math.PI / 180))}
                y2={-R * Math.sin(la * (Math.PI / 180))}
                stroke={la === 0 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.1)"}
                strokeDasharray={la === 0 ? undefined : "3 4"}
              />
            ))}
            <text className="axis-title" x={R * Math.cos(Math.PI / 6) + 4} y={-R * 0.5 - 4} style={{ fontSize: 10 }}>
              30°
            </text>
            <text className="axis-title" x={-R - 6} y={4} textAnchor="end">
              E
            </text>
            <text className="axis-title" x={R + 6} y={4}>
              W
            </text>
            <text className="axis-title" x={0} y={-R - 6} textAnchor="middle">
              N
            </text>
            {win.map((e, i) => {
              if (e.cmd === null || e.d > day) return null;
              const r = Math.PI / 180;
              const cx = R * Math.cos(e.lat * r) * Math.sin(e.cmd * r);
              const cy = -R * Math.sin(e.lat * r);
              const hot = fresh(e);
              return (
                <g key={i}>
                  {hot && !reduce && (
                    <motion.circle cx={cx} cy={cy} fill="none" stroke={C.gold} initial={{ r: 3, opacity: 0.9 }} animate={{ r: 16, opacity: 0 }} transition={{ duration: 0.9, ease: EASE }} />
                  )}
                  <circle cx={cx} cy={cy} r={hot ? 4 : 2.6} fill={hot ? C.gold : C.a} opacity={hot ? 1 : 0.45} />
                </g>
              );
            })}
          </g>
          <text className="axis-title" x={D / 2} y={D + 20} textAnchor="middle">
            {fmtDay(nowT)}
          </text>
        </svg>

        <div className="stair-panels">
          <svg width={RW} height={H1} role="img" aria-label="Counting staircase for the window: it steps up by one at each new group">
            <text className="axis-title" x={M1.left} y={14}>
              1 · Close view: {WIN_DAYS} days, one step for each group
            </text>
            {[before, before + Math.round(win.length / 2), before + win.length].map((v) => (
              <g key={v} className="axis">
                <line x1={M1.left} x2={RW - M1.right} y1={yw(v)} y2={yw(v)} stroke={C.grid} />
                <text x={M1.left - 8} y={yw(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {tickDays.map((v) => (
              <g key={v} className="axis">
                <line x1={xw(v)} x2={xw(v)} y1={H1 - M1.bottom} y2={H1 - M1.bottom + 4} stroke="var(--line)" />
                <text x={xw(v)} y={H1 - M1.bottom + 16} textAnchor={v === 0 ? "start" : v === WIN_DAYS ? "end" : "middle"}>
                  {fmtShort(WIN_START + v * DAY_YR)}
                </text>
              </g>
            ))}
            <line x1={M1.left} x2={RW - M1.right} y1={H1 - M1.bottom} y2={H1 - M1.bottom} stroke="var(--line)" />
            {/* One tick under the axis for each event: the same events, as points in time. */}
            {shown.map((e, i) => (
              <line key={i} x1={xw(e.d)} x2={xw(e.d)} y1={H1 - M1.bottom - 7} y2={H1 - M1.bottom} stroke={fresh(e) ? C.gold : C.a} opacity={fresh(e) ? 1 : 0.6} />
            ))}
            <path d={d1} fill="none" stroke={C.a} strokeWidth={2} strokeLinejoin="round" />
            {/* The last gap, on the flat part before the newest step. */}
            {lastE && prevE && gapDays !== null && (
              <g>
                {gapDays > 0.01 ? (
                  <>
                    <line x1={xw(prevE.d)} x2={xw(lastE.d)} y1={yw(before + n - 1) + 9} y2={yw(before + n - 1) + 9} stroke={C.gold} strokeWidth={1.5} />
                    <line x1={xw(prevE.d)} x2={xw(prevE.d)} y1={yw(before + n - 1) + 5} y2={yw(before + n - 1) + 13} stroke={C.gold} />
                    <line x1={xw(lastE.d)} x2={xw(lastE.d)} y1={yw(before + n - 1) + 5} y2={yw(before + n - 1) + 13} stroke={C.gold} />
                  </>
                ) : null}
                <text className="diag-label" x={xw(lastE.d) + 8} y={yw(before + n - 1) + 22} style={{ fill: C.gold, fontSize: 12 }}>
                  {gapDays > 0.01 ? `g = ${gapDays.toFixed(1)} d` : "g = 0: same recorded time"}
                </text>
              </g>
            )}
            {lastE && (
              <line x1={xw(lastE.d)} x2={xw(lastE.d)} y1={yw(before + n - 1)} y2={yw(before + n)} stroke={fresh(lastE) ? C.gold : C.a} strokeWidth={3} strokeLinecap="round" />
            )}
            <line x1={xw(day)} x2={xw(day)} y1={M1.top - 4} y2={H1 - M1.bottom} stroke="rgba(255,255,255,.35)" strokeDasharray="2 3" />
            <text className="axis-title" x={RW - M1.right} y={H1 - 4} textAnchor="end">
              calendar time t →
            </text>
          </svg>

          <svg width={RW} height={H2} role="img" aria-label="Counting staircase for the whole wing, with the window marked">
            <text className="axis-title" x={M2.left} y={14}>
              2 · Whole wing: the steps merge into a curve
            </text>
            <rect
              x={xa(WIN_START)}
              width={Math.max(2, xa(WIN_START + WIN_DAYS * DAY_YR) - xa(WIN_START))}
              y={M2.top}
              height={H2 - M2.top - M2.bottom}
              fill="rgba(255,197,107,.12)"
              stroke="rgba(255,197,107,.5)"
            />
            {[0, wing.length].map((v) => (
              <g key={v} className="axis">
                <text x={M2.left - 8} y={ya(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            <path d={d2} fill="none" stroke={C.a} strokeWidth={1.4} opacity={0.85} />
            <circle cx={xa(nowT)} cy={ya(before + n)} r={4} fill={C.gold} stroke="#07070b" strokeWidth={1.5} />
            <line x1={M2.left} x2={RW - M2.right} y1={H2 - M2.bottom} y2={H2 - M2.bottom} stroke="var(--line)" />
            {years.map((y) => (
              <g key={y} className="axis">
                <text x={xa(y)} y={H2 - M2.bottom + 15} textAnchor="middle">
                  {y}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      <dl className="diag-read">
        <div>
          <dt>Date t</dt>
          <dd>{fmtDay(nowT)}</dd>
        </div>
        <div>
          <dt>Count N(t)</dt>
          <dd className="hot">{before + n}</dd>
        </div>
        <div>
          <dt>New in this window</dt>
          <dd>
            {n} of {win.length}
          </dd>
        </div>
        <div>
          <dt>Last gap gᵢ</dt>
          <dd>{gapDays === null ? "–" : `${gapDays.toFixed(1)} days`}</dd>
        </div>
      </dl>
    </div>
  );
}
