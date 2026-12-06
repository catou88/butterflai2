import { useMemo, useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { atLowerBound, rateOnGrid, type Week2Metrics } from "../data/week2";
import { Toggle, useWidth, WingPicker } from "./chartKit";

type Mode = "rate" | "shape";

const POINTS = 341; // grid nodes for drawing (the notebook fits on 4001)
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−"); // typographic minus
const color = (hemicycle: string) => (hemicycle.endsWith("N") ? "var(--north)" : "var(--south)");

// All 18 fitted gamma rates, redrawn from the fitted parameters in metrics.json.
export function RateChart({ m }: { m: Week2Metrics }) {
  const [lo, hi] = m.observation_window_years;
  const [mode, setMode] = useState<Mode>("rate");
  const [selected, setSelected] = useState("19N");
  const [hover, setHover] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const H = narrow ? 320 : 420;
  const M = narrow ? { top: 16, right: 12, bottom: 46, left: 46 } : { top: 20, right: 24, bottom: 52, left: 64 };

  const grid = useMemo(() => Array.from({ length: POINTS }, (_, i) => lo + (i * (hi - lo)) / (POINTS - 1)), [lo, hi]);
  const rates = useMemo(() => new Map(m.fits.map((f) => [f.hemicycle, rateOnGrid(f, grid)])), [m.fits, grid]);
  const values = (h: string) => {
    const r = rates.get(h)!;
    if (mode === "rate") return r;
    const n = m.fits.find((f) => f.hemicycle === h)!.expected;
    return r.map((y) => y / n);
  };

  const peakY = Math.max(...m.fits.map((f) => Math.max(...values(f.hemicycle))));
  const x = scaleLinear().domain([lo, hi]).range([M.left, W - M.right]);
  const y = scaleLinear().domain([0, peakY * 1.06]).nice().range([H - M.bottom, M.top]);
  const path = line<number>()
    .x((_, i) => x(grid[i]))
    .y((v) => y(v));

  const shown = hover ?? selected;
  const fit = m.fits.find((f) => f.hemicycle === shown)!;
  // Draw the highlighted curve last so it sits on top.
  const order = [...m.fits.filter((f) => f.hemicycle !== shown), fit];

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    const i = Math.round(((x.invert(px) - lo) / (hi - lo)) * (POINTS - 1));
    if (i < 0 || i >= POINTS) return setHover(null);
    let best: string | null = null;
    let bestDist = 22; // pixels
    for (const f of m.fits) {
      const d = Math.abs(y(values(f.hemicycle)[i]) - py);
      if (d < bestDist) [best, bestDist] = [f.hemicycle, d];
    }
    setHover(best);
  };

  const xTicks = narrow ? [-6, -3, 0, 3, 6, 9] : [-6, -4, -2, 0, 2, 4, 6, 8, 10];
  const yTicks = y.ticks(narrow ? 4 : 6);
  const yFmt = (t: number) => (mode === "rate" ? String(t) : t.toFixed(2));
  const peakVal = values(fit.hemicycle)[Math.round(((fit.s_peak - lo) / (hi - lo)) * (POINTS - 1))];
  const onBound = atLowerBound(fit, lo);

  return (
    <div className="chart-shell">
      <div className="chart-controls">
        <Toggle
          label="Rate view"
          value={mode}
          onChange={setMode}
          options={[
            { v: "rate", label: "Events per year" },
            { v: "shape", label: "Divided by count" },
          ]}
        />
        <span className="chart-hint">{narrow ? "Select a wing below." : "Point at a curve, or select a wing below."}</span>
      </div>

      <div className="chart" ref={box} style={{ position: "relative" }}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Fitted gamma emergence rates for ${m.hemicycles} hemispheric cycles, ${shown} highlighted`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onClick={() => hover && setSelected(hover)}
        >
          <g className="grid">
            {yTicks.map((t) => (
              <line key={`y${t}`} x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            ))}
            {xTicks.map((t) => (
              <line key={`x${t}`} y1={M.top} y2={H - M.bottom} x1={x(t)} x2={x(t)} />
            ))}
          </g>

          <line x1={x(0)} x2={x(0)} y1={M.top} y2={H - M.bottom} stroke="#f1e9da" strokeOpacity={0.4} />
          <text x={x(0) + 6} y={M.top + 12} fill="#c4baa9" fontSize={11} fontFamily="IBM Plex Mono, monospace">
            {narrow ? "s = 0" : "s = 0 (15° crossing)"}
          </text>

          {order.map((f, i) => {
            const on = f.hemicycle === shown;
            const d = path(values(f.hemicycle)) ?? "";
            return (
              <motion.path
                key={f.hemicycle}
                fill="none"
                stroke={color(f.hemicycle)}
                strokeLinecap="round"
                initial={reduce ? false : { d, pathLength: 0, opacity: 0 }}
                animate={{ d, pathLength: 1, opacity: on ? 1 : 0.26, strokeWidth: on ? 3 : 1.3 }}
                transition={{
                  d: { duration: reduce ? 0 : 0.7, ease: [0.3, 0.7, 0.2, 1] },
                  pathLength: { duration: 1.2, delay: i * 0.04 },
                  default: { duration: 0.25 },
                }}
              />
            );
          })}

          <motion.g animate={{ x: x(fit.s_peak), y: y(peakVal) }} transition={{ duration: reduce ? 0 : 0.35 }}>
            <circle r={5} fill={color(fit.hemicycle)} stroke="#07070b" strokeWidth={2} />
          </motion.g>
          <line
            x1={x(fit.s_onset)}
            x2={x(fit.s_onset)}
            y1={M.top}
            y2={H - M.bottom}
            stroke={color(fit.hemicycle)}
            strokeOpacity={0.7}
            strokeDasharray="3 4"
          />

          <g className="axis">
            {xTicks.map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{num(t, 0)}</text>
            ))}
            {yTicks.map((t) => (
              <text key={t} x={M.left - 10} y={y(t) + 4} textAnchor="end">{yFmt(t)}</text>
            ))}
          </g>
          <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 10} textAnchor="middle">
            {narrow ? "s (years)" : "s: years since the wing crossed 15°"}
          </text>
          <text className="axis-title" transform={`translate(${narrow ? 11 : 16} ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            {mode === "rate" ? (narrow ? "λ(s), events/yr" : "Rate λ(s), events per year") : narrow ? "λ(s) ÷ count" : "λ(s) ÷ expected count, per year"}
          </text>
        </svg>
      </div>

      <div className="rate-readout" aria-live="polite">
        <div className="rr-name" style={{ color: color(fit.hemicycle) }}>
          {fit.hemicycle}
          <small>{fit.hemicycle.endsWith("N") ? "north" : "south"}, cycle {fit.hemicycle.slice(0, -1)}</small>
        </div>
        <dl>
          <div><dt>Events</dt><dd>{fit.n}</dd></div>
          <div><dt>Peak s₀ + (k−1)θ</dt><dd>{num(fit.s_peak)} yr</dd></div>
          <div><dt>Width √k·θ</dt><dd>{num(fit.width)} yr</dd></div>
          <div><dt>Shape k</dt><dd>{num(fit.k)}</dd></div>
          <div><dt>Scale θ</dt><dd>{num(fit.theta)} yr</dd></div>
          <div>
            <dt>Onset s₀ (dashed)</dt>
            <dd>
              <span className="nowrap">{num(fit.s_onset)} yr</span>{onBound && <span className="flag">at the bound</span>}
            </dd>
          </div>
        </dl>
      </div>

      <WingPicker wings={m.fits.map((f) => f.hemicycle)} selected={selected} onSelect={setSelected} onFocus={() => setHover(null)} />
    </div>
  );
}
